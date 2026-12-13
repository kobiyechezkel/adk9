-- Sprint 4: public catalog, articles and private lesson material
-- (design: docs/designs/sprint-4-content.md §1-§3).
--
-- RULE FOR EVERY LATER MIGRATION: each table is either CATALOG or PRIVATE, never both.
--   CATALOG (courses, lessons, articles): anon and authenticated read every column of a published row.
--     A new column on these tables is public as soon as its row is published.
--   PRIVATE (lesson_bodies, lesson_files, videos): admin only. Sprint 6 adds entitlement policies.
--   Anything a guest must not see goes into a private table. Column grants can't hide it, because
--   students and admin share the authenticated role.
--
-- Rules the database enforces:
-- 1. A course needs a price to be published (courses_published_needs_price).
-- 2. A published lesson is public only while its course is published (lessons_select_published).
-- 3. Slugs are lowercase Latin, digits and hyphens (<table>_slug_format).
-- 4. articles.published_at is set once, the first time an article is published, and never changes.
-- 5. Nothing here is deleted by clients except lesson_files rows (lesson material, not history).
--    service_role has delete on the new tables only so the integration tests can clean up.

-- pre-check -----------------------------------------------------------------
-- Verified 2026-12-10: one draft course (test-video-checks) and lessons test-upload, test-replace.

do $$
begin
  if exists (select 1 from public.courses where status = 'published') then
    raise exception 'precheck: a published course exists; it would fail courses_published_needs_price';
  end if;
  if exists (select 1 from public.courses where slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$')
    or exists (select 1 from public.lessons where slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$') then
    raise exception 'precheck: an existing course or lesson slug fails the slug format';
  end if;
end
$$;

-- courses and lessons: columns and constraints --------------------------------

alter table public.courses
  add column description text not null default '',
  add column audience text not null default '',
  -- Agorot, the unit Sprint 7 charges in. ILS only, so no currency column. Null while unknown.
  add column price_agorot integer constraint courses_price_agorot_check check (price_agorot >= 0),
  add constraint courses_published_needs_price check (status <> 'published' or price_agorot is not null),
  add constraint courses_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

alter table public.lessons
  add constraint lessons_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Create now sets sort_order to max + 1; renumber existing rows once so they start from a clean 1..n.
update public.courses c set sort_order = r.n
from (select id, row_number() over (order by created_at, id) as n from public.courses) r
where c.id = r.id;

update public.lessons l set sort_order = r.n
from (select id, row_number() over (partition by course_id order by created_at, id) as n from public.lessons) r
where l.id = r.id;

-- private tables ------------------------------------------------------------

-- One row per lesson, created on the first save of the lesson text.
create table public.lesson_bodies (
  lesson_id uuid primary key constraint lesson_bodies_lesson_id_fkey references public.lessons (id) on delete restrict,
  body text not null default '',
  updated_at timestamptz not null default now()
);

-- Removing a file deletes the storage object, then this row. The two-file cap is an app rule.
create table public.lesson_files (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null constraint lesson_files_lesson_id_fkey references public.lessons (id) on delete restrict,
  storage_path text not null constraint lesson_files_storage_path_key unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index lesson_files_lesson_id_idx on public.lesson_files (lesson_id);

-- catalog table: articles ---------------------------------------------------

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null constraint articles_slug_key unique,
  title text not null,
  summary text not null default '',
  body text not null default '',
  cover_path text, -- object path in the article-images bucket
  cover_alt text not null default '',
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint articles_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

-- triggers --------------------------------------------------------------------

create trigger lesson_bodies_updated_at
  before update on public.lesson_bodies
  for each row execute function public.set_updated_at();
create trigger articles_updated_at
  before update on public.articles
  for each row execute function public.set_updated_at();

-- Rule 4. Overrides any value a writer sends, so published_at can't be set or moved by hand.
create function public.articles_set_published_at() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case when new.status = 'published' then now() end;
  else
    new.published_at := coalesce(old.published_at, case when new.status = 'published' then now() end);
  end if;
  return new;
end
$$;
revoke execute on function public.articles_set_published_at() from public, anon, authenticated;

-- Named so it fires before articles_updated_at (triggers fire in name order).
create trigger articles_published_at
  before insert or update on public.articles
  for each row execute function public.articles_set_published_at();

-- RLS and grants ------------------------------------------------------------

alter table public.lesson_bodies enable row level security;
alter table public.lesson_files enable row level security;
alter table public.articles enable row level security;

revoke all on public.lesson_bodies, public.lesson_files, public.articles from anon, authenticated;

-- courses: guests and students read published rows; admin also edits the new columns.
grant select on public.courses to anon;
grant update (description, audience, price_agorot) on public.courses to authenticated;
create policy courses_select_published on public.courses
  for select to anon, authenticated using (status = 'published');

-- lessons: published lessons of published courses. The courses read inside the policy runs under
-- courses RLS too, which shows guests and students published courses only.
grant select on public.lessons to anon;
create policy lessons_select_published on public.lessons
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.courses c where c.id = lessons.course_id and c.status = 'published')
  );

-- lesson_bodies: admin only. The editor upserts, so update covers both columns of the row.
grant select, insert (lesson_id, body), update (lesson_id, body) on public.lesson_bodies to authenticated;
create policy lesson_bodies_select_admin on public.lesson_bodies
  for select to authenticated using ((select private.is_admin()));
create policy lesson_bodies_insert_admin on public.lesson_bodies
  for insert to authenticated with check ((select private.is_admin()));
create policy lesson_bodies_update_admin on public.lesson_bodies
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- lesson_files: admin only; rows are added and removed, never edited.
grant select, delete on public.lesson_files to authenticated;
grant insert (lesson_id, storage_path, file_name, mime_type, size_bytes, sort_order)
  on public.lesson_files to authenticated;
create policy lesson_files_select_admin on public.lesson_files
  for select to authenticated using ((select private.is_admin()));
create policy lesson_files_insert_admin on public.lesson_files
  for insert to authenticated with check ((select private.is_admin()));
create policy lesson_files_delete_admin on public.lesson_files
  for delete to authenticated using ((select private.is_admin()));

-- articles: guests and students read published rows; admin reads and writes all.
-- published_at, created_at and updated_at are never in a client grant.
grant select on public.articles to anon, authenticated;
grant insert (slug, title, summary, body, cover_path, cover_alt, status) on public.articles to authenticated;
grant update (slug, title, summary, body, cover_path, cover_alt, status) on public.articles to authenticated;
create policy articles_select_published on public.articles
  for select to anon, authenticated using (status = 'published');
create policy articles_select_admin on public.articles
  for select to authenticated using ((select private.is_admin()));
create policy articles_insert_admin on public.articles
  for insert to authenticated with check ((select private.is_admin()));
create policy articles_update_admin on public.articles
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, insert, update, delete on public.lesson_bodies, public.lesson_files, public.articles to service_role;

-- storage ---------------------------------------------------------------------
-- lesson-files is private: objects are reached only through signed URLs.
-- article-images is public: anyone with an object's path can fetch it, drafts included (accepted risk).
-- Browsers on phones may send application/octet-stream; the upload must pass the server-checked
-- type as contentType, or the bucket's allowed_mime_types rejects it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('lesson-files', 'lesson-files', false, 20971520, array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]),
  ('article-images', 'article-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
