-- Follow-up to learn_entitlement_access: an entitled student may sign a download URL for a lesson file.
-- Kept in its own file because storage.objects is owned by supabase_storage_admin (see 20261210182900).
-- If this push fails, run this file in the dashboard SQL editor, then mark it applied with
-- `pnpm exec supabase migration repair --status applied 20261221163249 --linked`.

-- Signing a download URL needs select on the object.
create policy lesson_files_object_select_entitled on storage.objects
  for select to authenticated
  using (bucket_id = 'lesson-files' and private.can_read_lesson_file(name));
