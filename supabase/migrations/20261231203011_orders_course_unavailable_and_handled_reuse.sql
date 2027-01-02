-- Sprint 7, two findings from the /code-review of PR #11 (on top of 20261231192239).
--
-- 1. A course archived or unpublished while the buyer is on Cardcom's page. The payment used to settle as
--    a clean 'paid' with an entitlement that opens nothing (can_read_lesson needs a published course).
--    It still settles as paid, since the buyer has paid and the entitlement opens the course again if it
--    is republished, but it is now flagged 'course_unavailable' so Kobi sees it and can refund.
-- 2. A pending order Kobi marked handled (review reasons kept, needs_review cleared) is never reused by
--    create_order, so a buyer is not sent back to that order's Cardcom page.

-- review reasons -------------------------------------------------------------------

alter table public.orders drop constraint orders_review_reasons_check;
alter table public.orders add constraint orders_review_reasons_check
  check (review_reasons <@ array['mismatch', 'transaction_reused', 'duplicate_purchase', 'no_document',
                                 'malformed_result', 'course_unavailable']::text[]);

-- 1. confirm_order_payment ----------------------------------------------------------

-- Same signature and body as in 20261229074105, plus the course_unavailable flag. Grants stay.
create or replace function public.confirm_order_payment(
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

  -- Flags that record an anomaly but still settle the order: the buyer has paid.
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
  if not exists (
    select 1 from public.courses c where c.id = v_order.course_id and c.status = 'published'
  ) then
    v_reasons := v_reasons || 'course_unavailable'::text;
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

-- 2. create_order --------------------------------------------------------------------

-- Same as in 20261231192239, plus: an order with review reasons (open or handled) is never reused.
create or replace function public.create_order(p_course_id uuid, p_terminal integer)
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

  -- Held until this call's transaction commits, so a concurrent call sees the order inserted here.
  perform pg_advisory_xact_lock(
    hashtextextended('create_order:' || v_user::text || ':' || p_course_id::text || ':' || p_terminal::text, 0)
  );

  return query
    select o.id, o.cardcom_page_url
    from public.orders o
    where o.user_id = v_user
      and o.course_id = p_course_id
      and o.cardcom_terminal = p_terminal
      and o.status = 'pending'
      and not o.needs_review
      and cardinality(o.review_reasons) = 0
      and (
        (o.cardcom_page_url is not null and o.page_created_at > now() - interval '15 minutes')
        or (o.cardcom_page_url is null and o.created_at > now() - interval '15 minutes')
      )
    order by o.cardcom_page_url is null, coalesce(o.page_created_at, o.created_at) desc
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
