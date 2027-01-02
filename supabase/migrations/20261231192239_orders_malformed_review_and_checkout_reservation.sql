-- Sprint 7, two findings from CodeRabbit's review of PR #11 (on top of 20261229074105_orders_payments.sql).
--
-- 1. A malformed paid result. Cardcom says a page was paid, but the answer lacks the transaction id or the
--    amount, or echoes another order. Access stays closed, as before, but the order is now flagged
--    'malformed_result' for Kobi instead of staying pending with no reason.
-- 2. Two tabs. Both could call create_order before either saved its Cardcom page, so each inserted its own
--    order and opened its own payable page. Now create_order holds a lock per buyer, course and terminal,
--    and reuses a recent pending order that has no page yet (the other tab's reservation). Only one tab can
--    save a page (set_order_low_profile already allows one); checkout sends the other tab to that saved page.

-- 1. review reason ---------------------------------------------------------------

alter table public.orders drop constraint orders_review_reasons_check;
alter table public.orders add constraint orders_review_reasons_check
  check (review_reasons <@ array['mismatch', 'transaction_reused', 'duplicate_purchase', 'no_document', 'malformed_result']::text[]);

-- Service role only. Flags a pending order for review without settling it; no transaction id is needed.
-- Returns false when the order is not pending (already settled, or gone).
create function public.flag_order_malformed(p_order_id uuid) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  update public.orders
  set needs_review = true,
      review_reasons = array(select distinct unnest(review_reasons || 'malformed_result'::text))
  where id = p_order_id
    and status = 'pending';
  return found;
end
$$;

revoke execute on function public.flag_order_malformed(uuid) from public, anon, authenticated;
grant execute on function public.flag_order_malformed(uuid) to service_role;

-- 2. checkout reservation --------------------------------------------------------

-- Same signature as before, so its grants stay. Reuses, in this order:
-- a pending order whose page is under 15 minutes old (Cardcom's page timer is 20), then
-- a pending order with no page yet, created under 15 minutes ago (another tab is opening its page,
-- or an earlier attempt failed before saving one); page_url is then null and checkout opens the page.
-- Otherwise inserts a new pending order.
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
