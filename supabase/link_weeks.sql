-- Keeps weeks connected to the chapter whose dates they fall in, whichever was made first.
-- If chapters overlap, a week goes to the one that starts later, the same as when it's posted.
begin;

create or replace function private.link_weeks() returns trigger
language plpgsql set search_path to '' as $$
begin
  update public.entries e
  set chapter_id = m.chapter_id
  from (
    select w.id, (
      select c.id from public.chapters c
      where c.user_id = w.user_id
        and c.start_date <= w.week_start + 6
        and c.end_date >= w.week_start
      order by c.start_date desc
      limit 1
    ) as chapter_id
    from public.entries w
    where w.user_id = new.user_id
  ) m
  where m.id = e.id and e.chapter_id is distinct from m.chapter_id;
  return null;
end;
$$;

drop trigger if exists link_weeks on public.chapters;
create trigger link_weeks
  after insert or update of start_date, end_date on public.chapters
  for each row execute function private.link_weeks();

-- Weeks already posted without a chapter
update public.entries e
set chapter_id = (
  select c.id from public.chapters c
  where c.user_id = e.user_id
    and c.start_date <= e.week_start + 6
    and c.end_date >= e.week_start
  order by c.start_date desc
  limit 1
)
where e.chapter_id is null;

commit;
