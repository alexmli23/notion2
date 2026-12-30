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

commit;
