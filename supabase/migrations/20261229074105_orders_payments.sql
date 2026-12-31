-- Sprint 7: orders and Cardcom payments (design: docs/designs/sprint-7-payments-draft.md).
--
-- Rules the database enforces for every caller, so a forged or buggy caller cannot skip them:
-- 1. The price comes from the course, read inside create_order. The browser never sends an amount.
-- 2. An order is paid only when Cardcom's LowProfileId, amount and currency match the order.
-- 3. One Cardcom transaction id settles one order per terminal (unique index).
-- 4. One entitlement per order (entitlements.order_id is unique).
-- 5. A refund ends only that order's entitlement, never a manual grant for the same course.
-- Cardcom's response codes and ReturnValue are checked in src/lib/payments.ts before the database is called.
--
-- Grants are explicit. Clients only read orders (their own, or all for admin); every write goes
-- through the functions below. Four of them are service_role only. Supabase grants authenticated
-- EXECUTE on new public functions by default, so those four revoke it from authenticated too.
-- service_role has delete on the tables only so the integration tests can clean up.

create type public.order_status as enum ('pending', 'paid', 'refunded');

-- tables --------------------------------------------------------------------

-- on delete restrict: orders are tax records. Tests and the test-order cleanup delete, in order:
-- entitlements of the orders, the orders, then the users and courses.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  course_id uuid not null references public.courses (id) on delete restrict,
  course_title text not null,
  amount_agorot integer not null check (amount_agorot > 0),
  currency text not null default 'ILS' check (currency = 'ILS'),
  status public.order_status not null default 'pending',
  cardcom_terminal integer not null,
  cardcom_low_profile_id text,
  cardcom_page_url text,
  page_created_at timestamptz,
  cardcom_transaction_id text,
  document_number text,
  last_checked_at timestamptz,
  needs_review boolean not null default false,
  review_reasons text[] not null default '{}'
    check (review_reasons <@ array['mismatch', 'transaction_reused', 'duplicate_purchase', 'no_document']::text[]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz,
  check (status = 'pending' or (cardcom_transaction_id is not null and paid_at is not null)),
  check (status <> 'refunded' or refunded_at is not null)
);

create unique index orders_terminal_low_profile_key on public.orders (cardcom_terminal, cardcom_low_profile_id);
create unique index orders_terminal_transaction_key on public.orders (cardcom_terminal, cardcom_transaction_id);
create index orders_review_created_idx on public.orders (needs_review desc, created_at desc);
create index orders_user_course_idx on public.orders (user_id, course_id, status);

create trigger orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

alter table public.entitlements
  add column order_id uuid constraint entitlements_order_id_key unique
  constraint entitlements_order_id_fkey references public.orders (id) on delete restrict;

-- Not a column on courses: every column of a published course is public.
create table public.course_groups (
  course_id uuid primary key references public.courses (id) on delete cascade,
  whatsapp_url text not null check (whatsapp_url like 'https://chat.whatsapp.com/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger course_groups_updated_at
  before update on public.course_groups
  for each row execute function public.set_updated_at();

-- grants and RLS -------------------------------------------------------------

alter table public.orders enable row level security;
alter table public.course_groups enable row level security;

revoke all on public.orders, public.course_groups from anon, authenticated;
grant select on public.orders, public.course_groups to authenticated;
grant select, insert, update, delete on public.orders, public.course_groups to service_role;

create policy orders_select_own on public.orders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy orders_select_admin on public.orders
  for select to authenticated using ((select private.is_admin()));

create policy course_groups_select_entitled on public.course_groups
  for select to authenticated using (private.has_course_access(course_id));
create policy course_groups_select_admin on public.course_groups
  for select to authenticated using ((select private.is_admin()));

-- functions: called by the buyer (authenticated) --------------------------------

-- Returns the buyer's own pending order for this course and terminal while its Cardcom page is
-- under 15 minutes old (Cardcom's page timer is 20), so a second click returns to the same page.
-- Otherwise inserts a new pending order; page_url is then null.
create function public.create_order(p_course_id uuid, p_terminal integer)
  returns table (id uuid, page_url text)
  language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_title text;
  v_price integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;

  select c.title, c.price_agorot into v_title, v_price
  from public.courses c
  where c.id = p_course_id and c.status = 'published';
  if not found or v_price is null or v_price <= 0 then
    raise exception 'order_course_unavailable';
  end if;

  if private.has_course_access(p_course_id) then
    raise exception 'order_already_has_access';
  end if;

  return query
    select o.id, o.cardcom_page_url
    from public.orders o
    where o.user_id = v_user
      and o.course_id = p_course_id
      and o.cardcom_terminal = p_terminal
      and o.status = 'pending'
      and not o.needs_review
      and o.cardcom_page_url is not null
      and o.page_created_at > now() - interval '15 minutes'
    order by o.page_created_at desc
    limit 1;
  if found then
    return;
  end if;

  return query
    insert into public.orders (user_id, course_id, course_title, amount_agorot, cardcom_terminal)
    values (v_user, p_course_id, v_title, v_price, p_terminal)
    returning orders.id, null::text;
end
$$;

-- Only the order's owner, only while pending, only once. Checkout redirects to the URL afterwards,
-- so it must be Cardcom's own host.
create function public.set_order_low_profile(p_order_id uuid, p_low_profile_id text, p_page_url text)
  returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if p_page_url is null or p_page_url not like 'https://secure.cardcom.solutions/%' then
    raise exception 'order_bad_page_url';
  end if;
  if nullif(btrim(p_low_profile_id), '') is null then
    raise exception 'order_bad_low_profile';
  end if;

  update public.orders
  set cardcom_low_profile_id = p_low_profile_id,
      cardcom_page_url = p_page_url,
      page_created_at = now()
  where id = p_order_id
    and user_id = (select auth.uid())
    and status = 'pending'
    and cardcom_low_profile_id is null;
  if not found then
    raise exception 'order_not_settable';
  end if;
end
$$;

-- functions: service_role only ----------------------------------------------------

-- One Cardcom call per order per 10 seconds, and none for a settled order or one under review.
create function public.claim_order_check(p_order_id uuid) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  update public.orders
  set last_checked_at = now()
  where id = p_order_id
    and status = 'pending'
    and not needs_review
    and cardcom_low_profile_id is not null
    and (last_checked_at is null or last_checked_at <= now() - interval '10 seconds');
  return found;
end
$$;

-- Called only after Cardcom's GetLpResult reported success. Returns one of:
-- 'paid', 'already_paid', 'refunded', 'mismatch', 'conflict', or null for an unknown order.
create function public.confirm_order_payment(
  p_order_id uuid,
  p_low_profile_id text,
  p_transaction_id text,
  p_amount_agorot integer,
  p_currency text,
  p_document_number text,
  p_access_months integer
) returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_reasons text[] := '{}';
begin
  if nullif(btrim(p_transaction_id), '') is null then
    raise exception 'missing_transaction_id' using errcode = 'invalid_parameter_value';
  end if;
  if p_access_months is null or p_access_months <= 0 then
    raise exception 'invalid_access_months' using errcode = 'invalid_parameter_value';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return null;
  end if;

  -- Any non-pending order keeps its stored status and changes nothing.
  if v_order.status = 'paid' then
    return 'already_paid';
  elsif v_order.status = 'refunded' then
    return 'refunded';
  end if;

  if p_low_profile_id is distinct from v_order.cardcom_low_profile_id
     or p_amount_agorot is distinct from v_order.amount_agorot
     or p_currency is distinct from v_order.currency then
    update public.orders
    set needs_review = true,
        review_reasons = array(select distinct unnest(review_reasons || 'mismatch'::text))
    where id = p_order_id;
    return 'mismatch';
  end if;

  -- Flags that record an anomaly but still open the course: the buyer has paid.
  if exists (
    select 1 from public.entitlements e
    where e.user_id = v_order.user_id
      and e.course_id = v_order.course_id
      and e.kind = 'purchase'
      and e.starts_at <= now()
      and (e.ends_at is null or e.ends_at > now())
  ) then
    v_reasons := v_reasons || 'duplicate_purchase'::text;
  end if;
  if nullif(btrim(p_document_number), '') is null then
    v_reasons := v_reasons || 'no_document'::text;
  end if;

  begin
    update public.orders
    set status = 'paid',
        cardcom_transaction_id = p_transaction_id,
        document_number = nullif(btrim(p_document_number), ''),
        paid_at = now(),
        needs_review = cardinality(v_reasons) > 0,
        review_reasons = array(select distinct unnest(review_reasons || v_reasons))
    where id = p_order_id;

    insert into public.entitlements (user_id, kind, course_id, starts_at, ends_at, source, order_id)
    values (v_order.user_id, 'purchase', v_order.course_id, now(),
            now() + make_interval(months => p_access_months), 'order', p_order_id);
  exception when unique_violation then
    -- The block's changes are rolled back. The only unique key left to break is the transaction id
    -- (the order is locked and pending, so it has no entitlement yet).
    update public.orders
    set needs_review = true,
        review_reasons = array(select distinct unnest(review_reasons || 'transaction_reused'::text))
    where id = p_order_id;
    return 'conflict';
  end;

  return 'paid';
end
$$;

-- Called from an admin-checked server action after Kobi refunds in Cardcom's dashboard.
-- Returns 'refunded', or 'not_paid' (and changes nothing) for any other state.
create function public.mark_order_refunded(p_order_id uuid) returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  v_status public.order_status;
begin
  select status into v_status from public.orders where id = p_order_id for update;
  if not found or v_status <> 'paid' then
    return 'not_paid';
  end if;

  update public.orders set status = 'refunded', refunded_at = now() where id = p_order_id;
  update public.entitlements
  set ends_at = now()
  where order_id = p_order_id and (ends_at is null or ends_at > now());
  return 'refunded';
end
$$;

-- Admin action: Kobi has dealt with the order. The reasons stay as history.
create function public.clear_order_review(p_order_id uuid) returns void
  language sql security definer set search_path = ''
as $$
  update public.orders set needs_review = false where id = p_order_id
$$;

-- function grants -------------------------------------------------------------

revoke execute on function public.create_order(uuid, integer),
  public.set_order_low_profile(uuid, text, text) from public, anon;
grant execute on function public.create_order(uuid, integer),
  public.set_order_low_profile(uuid, text, text) to authenticated;

revoke execute on function public.claim_order_check(uuid),
  public.confirm_order_payment(uuid, text, text, integer, text, text, integer),
  public.mark_order_refunded(uuid),
  public.clear_order_review(uuid) from public, anon, authenticated;
grant execute on function public.claim_order_check(uuid),
  public.confirm_order_payment(uuid, text, text, integer, text, text, integer),
  public.mark_order_refunded(uuid),
  public.clear_order_review(uuid) to service_role;
