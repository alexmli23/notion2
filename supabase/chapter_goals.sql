-- Chapter goals. Run once in the Supabase SQL editor.
-- Assumes chapters.id is a uuid and chapters.user_id is the owner.

begin;

create table public.chapter_goals (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  section text not null check (section in ('pursuits', 'foundation', 'side_quests')),
  text text not null check (char_length(btrim(text)) between 1 and 200),
  -- null until you say how it's going
  status text check (status in ('achieved', 'in_progress', 'missed')),
  created_at timestamptz not null default now()
);

create index chapter_goals_chapter_id_idx on public.chapter_goals (chapter_id);

alter table public.chapter_goals enable row level security;

-- Only the chapter's owner can see or change its goals
create policy "Own chapter goals" on public.chapter_goals
  for all to authenticated
  using (exists (
    select 1 from public.chapters c
    where c.id = chapter_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.chapters c
    where c.id = chapter_id and c.user_id = (select auth.uid())
  ));

revoke all on public.chapter_goals from anon, authenticated;
grant select, delete on public.chapter_goals to authenticated;
grant insert (chapter_id, section, text) on public.chapter_goals to authenticated;
grant update (text, status) on public.chapter_goals to authenticated;

-- Up to 3 per section. Locking the chapter stops two inserts slipping past at once.
create function public.limit_chapter_goals() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.chapters where id = new.chapter_id for update;
  if (
    select count(*) from public.chapter_goals
    where chapter_id = new.chapter_id and section = new.section
  ) >= 3 then
    raise exception 'You can have up to 3 goals per section.';
  end if;
  return new;
end;
$$;

create trigger limit_chapter_goals
  before insert on public.chapter_goals
  for each row execute function public.limit_chapter_goals();

commit;
