-- Saves edits to an entry: its name, reflection, goals and steps.
-- New goals and steps can bring their own id, so saving twice never adds them twice.
-- Runs as the person calling it, so row level security still decides what they can touch.
-- Safe to run again.

create or replace function public.save_entry(
  target_entry uuid, new_title text, new_reflection text, items jsonb
) returns void
language plpgsql set search_path to '' as $function$
declare
  v_item jsonb;
  v_step record;
  v_goal uuid;
  v_section text;
  v_step_id uuid;
begin
  update public.entries set title = coalesce(nullif(trim(new_title), ''), title)
  where id = target_entry and user_id = auth.uid();
  if not found then raise exception 'Entry not found.'; end if;

  if coalesce(trim(new_reflection), '') = '' then
    delete from public.entry_reflections where entry_id = target_entry;
  else
    insert into public.entry_reflections (entry_id, text)
    values (target_entry, trim(new_reflection))
    on conflict (entry_id) do update set text = excluded.text;
  end if;

  for v_item in select value from jsonb_array_elements(items) loop
    if coalesce((v_item ->> 'deleted')::boolean, false) then
      delete from public.goals
      where id = (v_item ->> 'id')::uuid and entry_id = target_entry and parent_id is null;
      continue;
    end if;

    update public.goals set text = coalesce(nullif(trim(v_item ->> 'text'), ''), text)
    where id = (v_item ->> 'id')::uuid and entry_id = target_entry and parent_id is null
    returning id, section into v_goal, v_section;

    if not found then
      if coalesce(trim(v_item ->> 'text'), '') = '' or v_item ->> 'section' is null then
        raise exception 'Goal not found.';
      end if;
      insert into public.goals (id, entry_id, section, text, position)
      values (
        coalesce((v_item ->> 'id')::uuid, gen_random_uuid()),
        target_entry,
        v_item ->> 'section',
        trim(v_item ->> 'text'),
        (select coalesce(max(g.position), -1) + 1 from public.goals g
         where g.entry_id = target_entry and g.parent_id is null)
      )
      returning id, section into v_goal, v_section;
    end if;

    if v_item ->> 'completed' is null then
      delete from public.goal_results where goal_id = v_goal;
    else
      insert into public.goal_results (goal_id, completed)
      values (v_goal, (v_item ->> 'completed')::boolean)
      on conflict (goal_id) do update set completed = excluded.completed;
    end if;

    -- Remove steps that were cleared
    delete from public.goals g
    where g.parent_id = v_goal and not exists (
      select 1 from jsonb_array_elements(v_item -> 'steps') as s(step)
      where (s.step ->> 'id')::uuid = g.id and trim(s.step ->> 'text') <> ''
    );

    for v_step in
      select s.step, s.n from jsonb_array_elements(v_item -> 'steps') with ordinality as s(step, n)
      where trim(s.step ->> 'text') <> ''
    loop
      update public.goals set text = trim(v_step.step ->> 'text'), position = v_step.n::int
      where id = (v_step.step ->> 'id')::uuid and parent_id = v_goal
      returning id into v_step_id;

      if not found then
        insert into public.goals (id, entry_id, parent_id, section, text, position)
        values (
          coalesce((v_step.step ->> 'id')::uuid, gen_random_uuid()),
          target_entry, v_goal, v_section, trim(v_step.step ->> 'text'), v_step.n::int
        )
        returning id into v_step_id;
      end if;

      insert into public.goal_results (goal_id, completed)
      values (v_step_id, coalesce((v_step.step ->> 'completed')::boolean, false))
      on conflict (goal_id) do update set completed = excluded.completed;
    end loop;
  end loop;
end;
$function$;
