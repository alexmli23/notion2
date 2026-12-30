import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { weekRange } from '../lib/weeks'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'

type StepDraft = { key: string; id: string | null; text: string; completed: boolean }
type GoalDraft = {
  id: string
  section: string
  text: string
  completed: boolean | null // null means not marked yet
  steps: StepDraft[]
}

type Props = {
  entry: Entry
  reflection: string
  onDone: () => void
}

type Draft = { title: string; reflection: string; goals: GoalDraft[] }

const SAVE_DELAY = 800

export default function EntryEditor({ entry, reflection: savedReflection, onDone }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: entry.title,
    reflection: savedReflection,
    goals: SECTIONS.flatMap((section) => goalsIn(entry, section.id)).map((goal) => ({
      id: goal.id,
      section: goal.section,
      text: goal.text,
      completed: goal.result?.completed ?? null,
      steps: stepsOf(entry, goal.id).map((step) => ({
        key: step.id,
        id: step.id,
        text: step.text,
        completed: step.result?.completed ?? false,
      })),
    })),
  }))
  const { title, reflection, goals } = draft
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'saved' | 'waiting' | 'saving'>('saved')

  const latest = useRef(draft)
  const saved = useRef(draft) // the last draft the database accepted
  const running = useRef<Promise<boolean> | null>(null)
  const broken = useRef(false) // saving again could add steps twice

  // Every change goes through here, so latest is always what's on screen
  const change = useCallback((next: (d: Draft) => Draft) => {
    latest.current = next(latest.current)
    setDraft(latest.current)
  }, [])

  const edit = (changes: Partial<Draft>) => {
    setStatus('waiting')
    change((d) => ({ ...d, ...changes }))
  }

  const editGoal = (id: string, changes: Partial<GoalDraft>) =>
    edit({
      goals: latest.current.goals.map((g) => (g.id === id ? { ...g, ...changes } : g)),
    })

  const editStep = (goal: GoalDraft, key: string, changes: Partial<StepDraft>) =>
    editGoal(goal.id, { steps: goal.steps.map((s) => (s.key === key ? { ...s, ...changes } : s)) })

  // Saves one draft. New steps then get their ids, so the next save updates them.
  const saveOnce = useCallback(async (sent: Draft): Promise<string> => {
    const items = sent.goals.map(({ id, text, completed, steps }) => ({
      id,
      text,
      completed,
      steps: steps.filter((s) => s.id || s.text.trim()),
    }))
    const { error: failed } = await supabase.rpc('save_entry', {
      target_entry: entry.id,
      new_title: sent.title,
      new_reflection: sent.reflection,
      items: items.map((goal) => ({
        ...goal,
        steps: goal.steps.map((s) => ({ id: s.id, text: s.text, completed: s.completed })),
      })),
    })
    if (failed) return failed.message

    if (items.some((goal) => goal.steps.some((s) => !s.id))) {
      const { data, error: loadError } = await supabase
        .from('goals')
        .select('id, parent_id, text, position')
        .in('parent_id', items.map((goal) => goal.id))
        .order('position')
      const ids = new Map<string, string>()
      for (const goal of items) {
        const stored = (data ?? []).filter((s) => s.parent_id === goal.id)
        const known = new Set(goal.steps.map((s) => s.id))
        const added = stored.filter((s) => !known.has(s.id))
        for (const step of goal.steps.filter((s) => !s.id)) {
          const i = added.findIndex((s) => s.text.trim() === step.text.trim())
          if (i >= 0) ids.set(step.key, added.splice(i, 1)[0].id)
        }
      }
      const missing = items.some((goal) => goal.steps.some((s) => !s.id && !ids.has(s.key)))
      if (loadError || missing) {
        broken.current = true
        return 'Your changes were saved, but refresh the page before editing more.'
      }
      const withIds = (d: Draft): Draft => ({
        ...d,
        goals: d.goals.map((goal) => ({
          ...goal,
          steps: goal.steps.map((s) => ({ ...s, id: s.id ?? ids.get(s.key) ?? null })),
        })),
      })
      const current = latest.current === sent
      change(withIds)
      saved.current = current ? latest.current : withIds(sent)
    } else {
      saved.current = sent
    }
    return ''
  }, [entry.id, change])

  /** Saves until nothing is left to save. Resolves to whether it worked. */
  const save = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    const run = async () => {
      while (latest.current !== saved.current) {
        if (broken.current) return false
        const sent = latest.current
        const blank =
          !sent.title.trim() ||
          sent.goals.some((g) => !g.text.trim() || g.steps.some((s) => s.id && !s.text.trim()))
        if (blank) {
          setError('Not saved yet: the week name, goals and steps need some text.')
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
      return true
    }
    running.current = run()
      .catch((err) => {
        console.error(err)
        setError("We couldn't save that. Check your connection.")
        setStatus('waiting')
        return false
      })
      .finally(() => {
        running.current = null
      })
    return running.current
  }, [saveOnce])

  // Saves once typing pauses
  useEffect(() => {
    if (draft === saved.current) return
    const timer = setTimeout(save, SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [draft, save])

  // Saves what's left when leaving the page, and warns before closing the tab
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      save()
    }
  }, [save])

  const addStep = (goal: GoalDraft) =>
    editGoal(goal.id, {
      steps: [...goal.steps, { key: crypto.randomUUID(), id: null, text: '', completed: false }],
    })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div className="entry-top">
        <div>
          <h1>Edit entry</h1>
          <p className="entry-meta">{weekRange(entry.week_start)}</p>
        </div>
        <div className="entry-buttons">
          <span className="save-status" role="status">
            {status === 'saved'
              ? 'Changes save automatically'
              : status === 'saving'
                ? 'Saving…'
                : 'Not saved yet'}
          </span>
          <button
            type="button"
            className="outline"
            onClick={async () => {
              if (await save()) onDone()
            }}
          >
            ← Back to entry
          </button>
        </div>
      </div>

      {error && <p className="entry-error" role="alert">{error}</p>}

      <div className="entry-grid">
        <section className="card">
          <div className="card-head">
            <h2><label htmlFor="entry-name">Week name</label></h2>
          </div>
          <input
            id="entry-name"
            maxLength={80}
            value={title}
            onChange={(e) => edit({ title: e.target.value })}
          />

          {SECTIONS.map((section) => {
            const inSection = goals.filter((g) => g.section === section.id)
            if (inSection.length === 0) return null
            return (
              <div key={section.id} className="goal-group">
                <h3 className="section-label">{section.name}</h3>
                {inSection.map((goal) => (
                  <div key={goal.id}>
                    <div className="goal-edit">
                      <button
                        type="button"
                        className="mark yes"
                        aria-pressed={goal.completed === true}
                        aria-label={`Done: ${goal.text}`}
                        onClick={() =>
                          editGoal(goal.id, { completed: goal.completed === true ? null : true })
                        }
                      >
                        ✓
                      </button>
                      <button
                        type="button"
                        className="mark no"
                        aria-pressed={goal.completed === false}
                        aria-label={`Not done: ${goal.text}`}
                        onClick={() =>
                          editGoal(goal.id, { completed: goal.completed === false ? null : false })
                        }
                      >
                        ✕
                      </button>
                      <input
                        aria-label={`${section.name} goal`}
                        maxLength={200}
                        value={goal.text}
                        onChange={(e) => editGoal(goal.id, { text: e.target.value })}
                      />
                    </div>

                    <div className="steps">
                      {goal.steps.map((step) => (
                        <div key={step.key} className="step-edit">
                          <input
                            type="checkbox"
                            aria-label={`Done: ${step.text || 'new step'}`}
                            checked={step.completed}
                            onChange={(e) =>
                              editStep(goal, step.key, { completed: e.target.checked })
                            }
                          />
                          <input
                            aria-label="Step"
                            autoFocus={step.id === null}
                            maxLength={200}
                            value={step.text}
                            onChange={(e) => editStep(goal, step.key, { text: e.target.value })}
                            onKeyDown={(e) => {
                              // Enter adds another step instead of saving early
                              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                              e.preventDefault()
                              if (step.text.trim()) addStep(goal)
                            }}
                          />
                          <button
                            type="button"
                            className="link-button"
                            aria-label={`Remove step ${step.text}`}
                            onClick={() =>
                              editGoal(goal.id, {
                                steps: goal.steps.filter((s) => s.key !== step.key),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button type="button" className="link-button" onClick={() => addStep(goal)}>
                        + Add step
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
          <p className="card-note">Friends will see changes to your goals.</p>
        </section>

        <section className="card entry-side">
          <div className="card-head">
            <h2><label htmlFor="reflection">Reflection</label></h2>
            <span>Only you see this</span>
          </div>
          <textarea
            id="reflection"
            rows={9}
            maxLength={5000}
            placeholder="How did the week go?"
            value={reflection}
            onChange={(e) => edit({ reflection: e.target.value })}
          />
        </section>
      </div>
    </form>
  )
}