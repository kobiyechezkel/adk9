-- Follow-up to catalog_articles_files: admin policies on storage.objects for the two content buckets.
-- Kept in its own file because storage.objects is owned by supabase_storage_admin, and the hosted
-- project's postgres role may not be allowed to create policies on it. If this push fails, the first
-- migration stays applied: run this file in the dashboard SQL editor, then mark it applied with
-- `pnpm exec supabase migration repair --status applied 20261210182900 --linked` (docs/admin-setup.md).
--
-- Admin writes through the user session: createSignedUploadUrl needs insert, info() needs select,
-- remove() needs select and delete. Public reads of article-images don't go through these policies.
create policy content_buckets_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id in ('lesson-files', 'article-images') and (select private.is_admin()));
create policy content_buckets_select_admin on storage.objects
  for select to authenticated
  using (bucket_id in ('lesson-files', 'article-images') and (select private.is_admin()));
create policy content_buckets_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id in ('lesson-files', 'article-images') and (select private.is_admin()));
