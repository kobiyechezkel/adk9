-- Free trial (Sprint 6, /free): each account opens up to 5 lessons of its choice, from any mix of
-- published courses (Orel, 2027-01-01, decisions.md #11). A pick is permanent.
-- Apply before deploying the code that reads trial_picks: /learn and /free fail without the table.

create table public.trial_picks (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null constraint trial_picks_lesson_id_fkey references public.lessons (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index trial_picks_lesson_id_idx on public.trial_picks (lesson_id);

alter table public.trial_picks enable row level security;
revoke all on public.trial_picks from anon, authenticated;
-- Read only for clients: the only way in is pick_trial_lesson.
grant select on public.trial_picks to authenticated;
grant select, insert, update, delete on public.trial_picks to service_role;

create policy trial_picks_select_own on public.trial_picks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy trial_picks_select_admin on public.trial_picks
  for select to authenticated using ((select private.is_admin()));

-- Opens one lesson for the signed-in user and returns how many picks are used.
-- Picking an open lesson again changes nothing, and a lesson of a bought course never uses a pick.
create function public.pick_trial_lesson(p_lesson_id uuid) returns integer
  language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_course uuid;
  v_used integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;

  -- One pick at a time per user, so two picks for the last place cannot both pass the count below.
  perform pg_advisory_xact_lock(hashtextextended('trial_pick:' || v_user::text, 0));

  select count(*) into v_used from public.trial_picks where user_id = v_user;
  if exists (select 1 from public.trial_picks where user_id = v_user and lesson_id = p_lesson_id) then
    return v_used;
  end if;

  select c.id into v_course
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.id = p_lesson_id and l.status = 'published' and c.status = 'published';
  if not found then
    raise exception 'trial_lesson_unavailable';
  end if;
  if private.has_course_access(v_course) then
    raise exception 'trial_already_open';
  end if;
  if v_used >= 5 then
    raise exception 'trial_limit_reached';
  end if;

  insert into public.trial_picks (user_id, lesson_id) values (v_user, p_lesson_id);
  return v_used + 1;
end
$$;
revoke execute on function public.pick_trial_lesson(uuid) from public, anon;
grant execute on function public.pick_trial_lesson(uuid) to authenticated;

-- Same as in 20261221163248, plus: a picked lesson is readable on its own. The text, files, video and
-- storage policies all go through this function. Grants stay.
create or replace function private.can_read_lesson(p_lesson_id uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and l.status = 'published'
      and c.status = 'published'
      and (
        private.has_course_access(c.id)
        or exists (
          select 1 from public.trial_picks p
          where p.user_id = (select auth.uid()) and p.lesson_id = l.id
        )
      )
  )
$$;
