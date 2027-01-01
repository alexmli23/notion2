import { useCallback, useEffect, useRef, useState } from 'react'
import { SECTIONS, goalsIn, stepsOf, type Entry, type Goal } from './entries'
import { pressRowKey, type Focus, type RowKey } from './outline'
import { trackSave } from './saves'
import { supabase } from './supabase'

// New goals and steps get their id here, so saving again updates them instead of adding copies
export type StepDraft = { id: string; text: string; completed: boolean }
export type GoalDraft = {
  id: string
  section: string
  text: string
  completed: boolean | null // null means not marked yet
  note: string
  steps: StepDraft[]
}
type Draft = {
  title: string
  reflection: string
  answer: string // to the weekly prompt
  goals: GoalDraft[]
  removed: string[]
}

export type EntryDraft = ReturnType<typeof useEntryDraft>

const SAVE_DELAY = 800

const newStep = (from?: GoalDraft): StepDraft => ({
  id: crypto.randomUUID(),
  text: from?.text ?? '',
  completed: from?.completed === true,
})
const newGoal = (section: string, from?: StepDraft): GoalDraft => ({
  id: crypto.randomUUID(),
  section,
  text: from?.text ?? '',
  completed: from?.completed ? true : null,
  note: '',
  steps: [],
})

const startingDraft = (entry: Entry, reflection: string): Draft => ({
  title: entry.title,
  reflection,
  answer: entry.prompt_answer ?? '',
  goals: SECTIONS.flatMap((section) => goalsIn(entry, section.id)).map((goal) => ({
    id: goal.id,
    section: goal.section,
    text: goal.text,
    completed: goal.result?.completed ?? null,
    note: goal.note?.text ?? '',
    steps: stepsOf(entry, goal.id).map((step) => ({
      id: step.id,
      text: step.text,
      completed: step.result?.completed ?? false,
    })),
  })),
  removed: [],
})

/** The entry as it looks on screen, leaving out rows that are still empty. */
function withDraft(entry: Entry, draft: Draft): Entry {
  const goals = draft.goals.filter((g) => g.text.trim()).flatMap((goal, i): Goal[] => [
    {
      id: goal.id,
      parent_id: null,
      section: goal.section,
      text: goal.text,
      position: i,
      result: goal.completed === null ? null : { completed: goal.completed },
      note: goal.note.trim() ? { text: goal.note } : null,
    },
    ...goal.steps.filter((s) => s.text.trim()).map((step, n) => ({
      id: step.id,
      parent_id: goal.id,
      section: goal.section,
      text: step.text,
      position: n,
      result: { completed: step.completed },
      note: null,
    })),
  ])
  return { ...entry, title: draft.title, prompt_answer: draft.answer.trim() || null, goals }
}

/** Edits to one of your entries, saved as you go. */
export function useEntryDraft(
  entry: Entry,
  reflection: string,
  onSaved?: (entry: Entry) => void,
) {
  const [draft, setDraft] = useState(() => startingDraft(entry, reflection))
  const [focus, setFocus] = useState<Focus>({ id: '' }) // the row to put the cursor in
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'saved' | 'waiting' | 'saving'>('saved')

  const latest = useRef(draft)
  const saved = useRef(draft) // the last draft the database accepted
  const running = useRef<Promise<boolean> | null>(null)
  const stored = useRef(new Map(entry.goals.map((g) => [g.id, g.text]))) // what the database has
  const whenSaved = useRef(onSaved)
  useEffect(() => {
    whenSaved.current = onSaved
  })

  // Takes in a newer copy, such as edits from another tab, unless something here is unsaved
  const shownEntry = useRef(entry)
  useEffect(() => {
    if (entry === shownEntry.current) return
    shownEntry.current = entry
    if (latest.current !== saved.current || running.current) return
    const fresh = startingDraft(entry, reflection)
    latest.current = fresh
    saved.current = fresh
    stored.current = new Map(entry.goals.map((g) => [g.id, g.text]))
    setDraft(fresh)
  }, [entry, reflection])

  const edit = (changes: Partial<Draft>) => {
    setStatus('waiting')
    latest.current = { ...latest.current, ...changes } // always what's on screen
    setDraft(latest.current)
  }

  const editGoal = (id: string, changes: Partial<GoalDraft>) =>
    edit({ goals: latest.current.goals.map((g) => (g.id === id ? { ...g, ...changes } : g)) })

  const editStep = (goal: GoalDraft, id: string, changes: Partial<StepDraft>) =>
    editGoal(goal.id, { steps: goal.steps.map((s) => (s.id === id ? { ...s, ...changes } : s)) })

  const addStep = (goal: GoalDraft) => {
    const step = newStep()
    setFocus({ id: step.id })
    editGoal(goal.id, { steps: [...goal.steps, step] })
  }

  const addGoal = (section: string) => {
    const goal = newGoal(section)
    setFocus({ id: goal.id })
    edit({ goals: [...latest.current.goals, goal] })
  }

  const removeGoal = (id: string) =>
    edit({
      goals: latest.current.goals.filter((g) => g.id !== id),
      removed: [...latest.current.removed, id],
    })

  /** Changes the goals the way a key does in an outline. Returns a goal to unfold, if any. */
  const pressKey = (
    goal: GoalDraft,
    stepId: string | undefined,
    key: RowKey,
    isFolded: (goalId: string) => boolean,
  ) => {
    const { goals, removed } = latest.current
    const change = pressRowKey(
      goals.filter((g) => g.section === goal.section),
      goal.id,
      stepId,
      key,
      { goal: (from?: StepDraft) => newGoal(goal.section, from), step: newStep },
      isFolded,
    )
    if (!change) return
    const box = document.activeElement
    const caret =
      change.moved && box instanceof HTMLTextAreaElement ? box.selectionStart : undefined
    setFocus({ id: change.focus, caret })
    edit({
      goals: SECTIONS.flatMap(({ id }) =>
        id === goal.section ? change.goals : goals.filter((g) => g.section === id),
      ),
      removed: change.removed ? [...removed, change.removed] : removed,
    })
    return change.unfold
  }

  const saveOnce = useCallback(async (sent: Draft): Promise<string> => {
    // Empty rows wait until something is typed. Ones you've cleared keep their last text until then.
    const fill = <T extends { id: string; text: string }>(rows: T[]) =>
      rows
        .map((row) => (row.text.trim() ? row : { ...row, text: stored.current.get(row.id) ?? '' }))
        .filter((row) => row.text)
    // In the order they're on screen, which is how the database keeps them
    const goals = fill(sent.goals).map((goal) => ({ ...goal, steps: fill(goal.steps) }))
    const { error: failed } = await supabase.rpc('save_entry', {
      target_entry: entry.id,
      new_title: sent.title,
      new_reflection: sent.reflection,
      items: [
        ...sent.removed.map((id) => ({ id, deleted: true })),
        ...goals.map(({ id, section, text, completed, steps }) => ({
          id, section, text, completed, steps,
        })),
      ],
    })
    if (failed) return failed.message
    for (const goal of goals) {
      stored.current.set(goal.id, goal.text)
      for (const step of goal.steps) stored.current.set(step.id, step.text)
    }

    if (sent.answer !== saved.current.answer) {
      const { error: answerFailed } = await supabase
        .from('entries')
        .update({ prompt_answer: sent.answer.trim() || null })
        .eq('id', entry.id)
      if (answerFailed) return answerFailed.message
    }

    const before = new Map(saved.current.goals.map((g) => [g.id, g.note]))
    for (const goal of goals) {
      const note = goal.note.trim()
      if (goal.note === (before.get(goal.id) ?? '')) continue
      const notes = supabase.from('goal_notes')
      const { error: noteFailed } = await (note
        ? notes.upsert({ goal_id: goal.id, text: note })
        : notes.delete().eq('goal_id', goal.id))
      if (noteFailed) return noteFailed.message
    }

    saved.current = sent
    return ''
  }, [entry.id])

  /** Saves until nothing is left to save. Resolves to whether it worked. */
  const save = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    if (latest.current === saved.current) return Promise.resolve(true)
    const run = async () => {
      while (latest.current !== saved.current) {
        const sent = latest.current
        const blank =
          !sent.title.trim() ||
          sent.goals.some(
            (g) => !g.text.trim() && !stored.current.has(g.id) && g.steps.some((s) => s.text.trim()),
          )
        if (blank) {
          setError('Not saved yet: the week name needs some text, and so does any goal with sub-goals.')
          return false
        }
        setStatus('saving')
        const message = await saveOnce(sent)
        setError(message)
        if (message) {
          setStatus('waiting')
          return false
        }
      }
      setError('')
      setStatus('saved')
      if (whenSaved.current) {
        shownEntry.current = withDraft(entry, saved.current)
        whenSaved.current(shownEntry.current)
      }
      return true
    }
    const save = run()
      .catch((err) => {
        console.error(err)
        setError("We couldn't save that. Check your connection.")
        setStatus('waiting')
        return false
      })
      .finally(() => {
        running.current = null
      })
    running.current = save
    trackSave(save)
    return save
  }, [saveOnce, entry])

  // Saves once typing pauses
  useEffect(() => {
    if (draft === saved.current) return
    const timer = setTimeout(save, SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [draft, save])

  // Saves what's left when leaving the page or tab, and warns before closing it
  const flush = useRef(save)
  useEffect(() => {
    flush.current = save
  })
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) e.preventDefault()
    }
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush.current()
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', onHidden)
      flush.current()
    }
  }, [])

  return {
    draft,
    shown: withDraft(entry, draft),
    focus,
    setFocus,
    isStored: (goalId: string) => stored.current.has(goalId),
    pressKey,
    error,
    status,
    edit,
    editGoal,
    editStep,
    addStep,
    addGoal,
    removeGoal,
  }
}
