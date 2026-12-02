-- Follow-up to courses_lessons_videos, from the code review of checkpoints (a) and (b):
-- 1. Admin had UPDATE on every lessons column, including current_video_id. A manual pointer change
--    (e.g. clearing it to pull a bad video) was silently undone by the next apply_video_status.
--    Only the promotion rule moves the pointer now: admin updates content columns only.
--    courses gets the same column list so id and created_at can't be changed through the API either.
-- 2. apply_video_status locked the lesson row FOR UPDATE, which conflicts with the FOR KEY SHARE lock
--    a videos insert takes for its foreign-key check, so a status change briefly blocked new uploads.
--    FOR NO KEY UPDATE still serializes status changes per lesson without blocking that check.
-- 3. Promotion compared created_at alone. Two rows with the same created_at were ordered at random.
--    It now compares (created_at, id) everywhere, the same order used to pick the candidate.

revoke update on public.courses, public.lessons from authenticated;
grant update (slug, title, status, sort_order) on public.courses to authenticated;
grant update (course_id, slug, title, status, sort_order) on public.lessons to authenticated;

create or replace function public.apply_video_status(
  p_video_id uuid,
  p_status public.video_status,
  p_asset_id text default null,
  p_playback_id text default null,
  p_duration_s numeric default null,
  p_error text default null
) returns public.video_status
  language plpgsql security invoker set search_path = ''
as $$
declare
  v_lesson uuid;
  v_status public.video_status;
  v_cand_id uuid;
  v_cand_created timestamptz;
  v_current_id uuid;
  v_current_created timestamptz;
begin
  if p_status not in ('ready', 'failed') then
    raise exception 'invalid_status' using errcode = 'invalid_parameter_value';
  end if;

  select lesson_id into v_lesson from public.videos where id = p_video_id;
  if not found then
    return null;
  end if;

  -- Serialize status changes per lesson. NO KEY UPDATE doesn't block foreign-key checks from inserts.
  perform 1 from public.lessons where id = v_lesson for no key update;

  select status into v_status from public.videos where id = p_video_id for update;
  if v_status <> 'pending' then
    return v_status;
  end if;

  update public.videos
  set status = p_status,
      asset_id = coalesce(p_asset_id, asset_id),
      playback_id = p_playback_id,
      duration_s = p_duration_s,
      error = p_error
  where id = p_video_id;

  select id, created_at into v_cand_id, v_cand_created
  from public.videos
  where lesson_id = v_lesson and status = 'ready'
  order by created_at desc, id desc
  limit 1;

  if v_cand_id is null then
    return p_status;
  end if;
  if exists (
    select 1 from public.videos
    where lesson_id = v_lesson and status = 'pending' and (created_at, id) > (v_cand_created, v_cand_id)
  ) then
    return p_status;
  end if;

  select c.id, c.created_at into v_current_id, v_current_created
  from public.lessons l
  left join public.videos c on c.id = l.current_video_id
  where l.id = v_lesson;

  if v_current_id is null or (v_cand_created, v_cand_id) > (v_current_created, v_current_id) then
    update public.lessons set current_video_id = v_cand_id where id = v_lesson;
  end if;

  return p_status;
end
$$;
-- create or replace keeps the existing grants; restate them so this file reads on its own.
revoke execute on function public.apply_video_status(uuid, public.video_status, text, text, numeric, text)
  from public, anon, authenticated;
grant execute on function public.apply_video_status(uuid, public.video_status, text, text, numeric, text)
  to service_role;
