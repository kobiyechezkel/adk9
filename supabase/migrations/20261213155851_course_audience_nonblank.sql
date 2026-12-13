-- Follow-up to course_audience_rules (CodeRabbit, PR #8): btrim() strips only spaces, so an audience of
-- tabs, line breaks or Unicode spaces passed courses_published_needs_audience while the app's .trim()
-- rejects it. "Not blank" now means: contains a character that JavaScript's String.prototype.trim()
-- would keep (not \s and not the Unicode spaces, line separators or U+FEFF that trim() also strips).

-- pre-check -----------------------------------------------------------------
-- Verified 2026-12-13: no course is published.

do $$
begin
  if exists (
    select 1 from public.courses
    where status = 'published'
      and audience !~ '[^\s   -     　﻿]'
  ) then
    raise exception 'precheck: a published course has a blank audience; it would fail courses_published_needs_audience';
  end if;
end
$$;

alter table public.courses
  drop constraint courses_published_needs_audience,
  add constraint courses_published_needs_audience check (
    status <> 'published'
    or audience ~ '[^\s   -     　﻿]'
  );
