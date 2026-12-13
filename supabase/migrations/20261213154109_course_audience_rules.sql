-- Sprint 4 (c): the course's audience line is the hook on its public notice (decisions.md #27, #29).
-- Like the price, it is required to publish, and it is capped at 60 characters so the hook stays a line.
--   courses_published_needs_audience: a published course has a non-blank audience line.
--   courses_audience_length: at most 60 characters (char_length counts characters, as the form does).
-- The app checks both first; these keep a race or a direct API call from getting around them.

-- pre-check -----------------------------------------------------------------
-- Verified 2026-12-13: two draft courses (puppy-training, test-video-checks), both with an empty audience.

do $$
begin
  if exists (select 1 from public.courses where status = 'published' and btrim(audience) = '') then
    raise exception 'precheck: a published course has no audience; it would fail courses_published_needs_audience';
  end if;
  if exists (select 1 from public.courses where char_length(audience) > 60) then
    raise exception 'precheck: a course audience is over 60 characters; it would fail courses_audience_length';
  end if;
end
$$;

alter table public.courses
  add constraint courses_published_needs_audience check (status <> 'published' or btrim(audience) <> ''),
  add constraint courses_audience_length check (char_length(audience) <= 60);
