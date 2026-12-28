-- Sprint 6 (first slice): students read the private content of a course they have access to.
-- Writes stay as they are: entitlements are written only by server code with the service role
-- (admin grant now, the payment webhook in Sprint 7).
--
-- Access rule, in one place (private.can_read_lesson):
--   the signed-in user has a PURCHASE entitlement for the lesson's course with starts_at <= now() < ends_at
--   (a null ends_at never expires), and the lesson and its course are both published.
-- Only purchases open a whole course. A trial opens its five picked lessons (Sprint 6, /free) and a
-- subscription its chosen courses (Sprint 9); each adds its own rule then. A null course_id opens nothing.
-- Archived courses close for everyone, buyers included: the rows stay, so history is kept.
--
-- The helpers are security definer in the private schema (not exposed by the API), like is_admin(),
-- so policies don't depend on the RLS of the tables they read.

create function private.has_course_access(p_course_id uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.entitlements e
    where e.user_id = (select auth.uid())
      and e.kind = 'purchase'
      and e.course_id = p_course_id
      and e.starts_at <= now()
      and (e.ends_at is null or e.ends_at > now())
  )
$$;

create function private.can_read_lesson(p_lesson_id uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and l.status = 'published'
      and c.status = 'published'
      and private.has_course_access(c.id)
  )
$$;

-- Only the lesson's current video, never older attempts.
create function private.can_read_video(p_video_id uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lessons l
    where l.current_video_id = p_video_id and private.can_read_lesson(l.id)
  )
$$;

create function private.can_read_lesson_file(p_storage_path text) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lesson_files f
    where f.storage_path = p_storage_path and private.can_read_lesson(f.lesson_id)
  )
$$;

revoke execute on function private.has_course_access(uuid), private.can_read_lesson(uuid),
  private.can_read_video(uuid), private.can_read_lesson_file(text) from public, anon;
grant execute on function private.has_course_access(uuid), private.can_read_lesson(uuid),
  private.can_read_video(uuid), private.can_read_lesson_file(text) to authenticated;

-- Read policies. The select grants to authenticated already exist; admin policies are unchanged.
create policy lesson_bodies_select_entitled on public.lesson_bodies
  for select to authenticated using (private.can_read_lesson(lesson_id));
create policy lesson_files_select_entitled on public.lesson_files
  for select to authenticated using (private.can_read_lesson(lesson_id));
create policy videos_select_entitled on public.videos
  for select to authenticated using (status = 'ready' and private.can_read_video(id));

-- The storage.objects policy is in the next file (20261221163249), for the same reason as 20261210182900.
