-- Sprint 4: courses, lessons and lesson videos (design: docs/designs/lesson-video-pipeline.md).
--
-- Rules the database enforces for every writer, including the service role:
-- 1. Pointer rule: lessons.current_video_id may only reference a READY video of the same lesson.
--    So "a published lesson has no video or a ready one" holds without a separate publish check.
-- 2. Forward-only rule: a video row is inserted as 'pending'. A pending row may stay pending or
--    become 'ready' / 'failed'. Ready and failed rows are final and cannot be updated at all.
--    lesson_id, upload_id, provider and created_at never change. A ready row must have a playback_id.
-- 3. Promotion rule (apply_video_status): after a status change, the lesson's newest READY video
--    becomes current, unless a newer upload is still PENDING, and only if it is newer than the
--    current video. FAILED rows never block promotion.
--
-- Grants are explicit (new tables are not exposed by default). Clients: admin only, through RLS.
-- Guests and students get no access here; the catalog design and Sprint 6 add read access later.
-- Nothing is hard-deleted in normal use: courses and lessons are archived. service_role has
-- delete only so the integration tests can clean up.

create type public.content_status as enum ('draft', 'published', 'archived');
create type public.video_status as enum ('pending', 'ready', 'failed');

-- tables --------------------------------------------------------------------

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  status public.content_status not null default 'draft',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- current_video_id is added after videos exists (the two tables reference each other).
-- The unique (course_id, slug) index also serves lookups by course_id, so no separate index.
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null constraint lessons_course_id_fkey references public.courses (id) on delete restrict,
  slug text not null,
  title text not null,
  status public.content_status not null default 'draft',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_course_id_slug_key unique (course_id, slug)
);

-- id has no default: the app makes it before calling Mux and sends it as passthrough.
create table public.videos (
  id uuid primary key,
  lesson_id uuid not null constraint videos_lesson_id_fkey references public.lessons (id) on delete restrict,
  provider text not null default 'mux' check (provider = 'mux'),
  upload_id text not null constraint videos_upload_id_key unique,
  asset_id text constraint videos_asset_id_key unique,
  playback_id text,
  status public.video_status not null default 'pending',
  error text,
  duration_s numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint videos_ready_has_playback check (status <> 'ready' or playback_id is not null)
);

create index videos_lesson_id_created_at_idx on public.videos (lesson_id, created_at desc);

alter table public.lessons
  add column current_video_id uuid
  constraint lessons_current_video_id_fkey references public.videos (id) on delete restrict;

-- entitlements.course_id was left without a foreign key in Sprint 3, waiting for this table.
alter table public.entitlements
  add constraint entitlements_course_id_fkey foreign key (course_id) references public.courses (id) on delete restrict;

-- updated_at (existing trigger function from the Sprint 3 migration) ---------

create trigger courses_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();
create trigger lessons_updated_at
  before update on public.lessons
  for each row execute function public.set_updated_at();
create trigger videos_updated_at
  before update on public.videos
  for each row execute function public.set_updated_at();

-- rule 1: pointer -----------------------------------------------------------

create function public.check_lesson_current_video() returns trigger
  language plpgsql set search_path = ''
as $$
declare
  v_status public.video_status;
  v_lesson uuid;
begin
  if new.current_video_id is null then
    return new;
  end if;
  select status, lesson_id into v_status, v_lesson from public.videos where id = new.current_video_id;
  if v_status is distinct from 'ready' then
    raise exception 'video_not_ready' using errcode = 'check_violation';
  end if;
  if v_lesson <> new.id then
    raise exception 'video_wrong_lesson' using errcode = 'check_violation';
  end if;
  return new;
end
$$;
revoke execute on function public.check_lesson_current_video() from public, anon, authenticated;

create trigger lessons_current_video_check
  before insert or update of current_video_id on public.lessons
  for each row execute function public.check_lesson_current_video();

-- rule 2: forward-only status ----------------------------------------------

create function public.check_video_status_forward_only() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then
      raise exception 'video_status_final' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if old.status <> 'pending' then
    raise exception 'video_status_final' using errcode = 'check_violation';
  end if;
  if new.lesson_id is distinct from old.lesson_id
    or new.upload_id is distinct from old.upload_id
    or new.provider is distinct from old.provider
    or new.created_at is distinct from old.created_at then
    raise exception 'video_immutable' using errcode = 'check_violation';
  end if;
  return new;
end
$$;
revoke execute on function public.check_video_status_forward_only() from public, anon, authenticated;

-- Named so it fires before videos_updated_at (triggers fire in name order).
create trigger videos_status_forward_only
  before insert or update on public.videos
  for each row execute function public.check_video_status_forward_only();

-- rule 3: status change + promotion, in one transaction ----------------------

create function public.apply_video_status(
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
  v_current_created timestamptz;
begin
  if p_status not in ('ready', 'failed') then
    raise exception 'invalid_status' using errcode = 'invalid_parameter_value';
  end if;

  select lesson_id into v_lesson from public.videos where id = p_video_id;
  if not found then
    return null;
  end if;

  -- Serialize status changes per lesson. Without this, two videos of one lesson finishing at the
  -- same moment could each see the other as still pending, and neither would be promoted.
  perform 1 from public.lessons where id = v_lesson for update;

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
    where lesson_id = v_lesson and status = 'pending' and created_at > v_cand_created
  ) then
    return p_status;
  end if;

  select c.created_at into v_current_created
  from public.lessons l
  left join public.videos c on c.id = l.current_video_id
  where l.id = v_lesson;

  if v_current_created is null or v_cand_created > v_current_created then
    update public.lessons set current_video_id = v_cand_id where id = v_lesson;
  end if;

  return p_status;
end
$$;
revoke execute on function public.apply_video_status(uuid, public.video_status, text, text, numeric, text)
  from public, anon, authenticated;
grant execute on function public.apply_video_status(uuid, public.video_status, text, text, numeric, text)
  to service_role;

-- grants and RLS -------------------------------------------------------------

alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.videos enable row level security;

revoke all on public.courses, public.lessons, public.videos from anon, authenticated;
grant select, insert, update on public.courses, public.lessons to authenticated;
grant select on public.videos to authenticated;
-- Admin may only start a video row; status changes go through apply_video_status (service role).
grant insert (id, lesson_id, upload_id) on public.videos to authenticated;
grant select, insert, update, delete on public.courses, public.lessons, public.videos to service_role;

create policy courses_select_admin on public.courses
  for select to authenticated using ((select private.is_admin()));
create policy courses_insert_admin on public.courses
  for insert to authenticated with check ((select private.is_admin()));
create policy courses_update_admin on public.courses
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy lessons_select_admin on public.lessons
  for select to authenticated using ((select private.is_admin()));
create policy lessons_insert_admin on public.lessons
  for insert to authenticated with check ((select private.is_admin()));
create policy lessons_update_admin on public.lessons
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy videos_select_admin on public.videos
  for select to authenticated using ((select private.is_admin()));
create policy videos_insert_admin on public.videos
  for insert to authenticated with check ((select private.is_admin()));
