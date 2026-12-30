-- Lets you reply to the comments friends leave on your weeks.
-- Everyone can still delete only what they wrote (the existing "delete own comments" rule).
begin;

alter table public.comments
  add column if not exists reply_to uuid references public.comments (id) on delete cascade;
create index if not exists comments_reply_to_idx on public.comments (reply_to);

-- These read past the row rules, so the rules on comments don't have to check themselves
create or replace function private.wrote_comment(comment uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.comments where id = comment and user_id = auth.uid()
  );
$$;

-- A reply goes on a friend's own comment, about the same thing
create or replace function private.can_reply(comment uuid, entry uuid, about text, goal uuid)
returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (
    select 1
    from public.comments c
    join public.entries e on e.id = c.entry_id
    where c.id = comment
      and c.entry_id = entry
      and c.target = about
      and c.goal_id is not distinct from goal
      and c.reply_to is null
      and c.user_id <> auth.uid()
      and e.user_id = auth.uid()
  );
$$;

drop policy if exists "read replies to you" on public.comments;
create policy "read replies to you" on public.comments for select to authenticated
  using (reply_to is not null and private.wrote_comment(reply_to));

drop policy if exists "reply on your weeks" on public.comments;
create policy "reply on your weeks" on public.comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and reply_to is not null
    and private.can_reply(reply_to, entry_id, target, goal_id)
  );

-- Only the week's owner writes replies
drop policy if exists "only owners reply" on public.comments;
create policy "only owners reply" on public.comments as restrictive for insert to authenticated
  with check (reply_to is null or private.can_reply(reply_to, entry_id, target, goal_id));

commit;
