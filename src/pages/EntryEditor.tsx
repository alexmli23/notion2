import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { weekRange } from '../lib/weeks'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { TrashIcon } from './icons'
import MarkButtons from './MarkButtons'

// New goals and steps get their id here, so saving again updates them instead of adding copies
type StepDraft = { id: string; text: string; completed: boolean }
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

type Draft = { title: string; reflection: string; goals: GoalDraft[]; removed: string[] }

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
        id: step.id,
        text: step.text,
        completed: step.result?.completed ?? false,
      })),
    })),
    removed: [],
  }))
  const { title, reflection, goals } = draft
  const [added, setAdded] = useState('') // the row to put the cursor in
  const [removing, setRemoving] = useState('') // the goal being confirmed
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'saved' | 'waiting' | 'saving'>('saved')

  const latest = useRef(draft)
  const saved = useRef(draft) // the last draft the database accepted
  const running = useRef<Promise<boolean> | null>(null)
  const stored = useRef(new Set(entry.goals.map((g) => g.id))) // goals and steps the database has

  const edit = (changes: Partial<Draft>) => {
    setStatus('waiting')
    latest.current = { ...latest.current, ...changes } // always what's on screen
    setDraft(latest.current)
  }

  const editGoal = (id: string, changes: Partial<GoalDraft>) =>
    edit({
      goals: latest.current.goals.map((g) => (g.id === id ? { ...g, ...changes } : g)),
    })

  const editStep = (goal: GoalDraft, id: string, changes: Partial<StepDraft>) =>
    editGoal(goal.id, { steps: goal.steps.map((s) => (s.id === id ? { ...s, ...changes } : s)) })

  const saveOnce = useCallback(async (sent: Draft): Promise<string> => {
    // Rows that are new and still empty wait until something is typed
    const filled = (row: { id: string; text: string }) =>
      stored.current.has(row.id) || Boolean(row.text.trim())
    const goals = sent.goals
      .filter(filled)
      .map((goal) => ({ ...goal, steps: goal.steps.filter(filled) }))
    const { error: failed } = await supabase.rpc('save_entry', {
      target_entry: entry.id,
      new_title: sent.title,
      new_reflection: sent.reflection,
      items: [...sent.removed.map((id) => ({ id, deleted: true })), ...goals],
    })
    if (failed) return failed.message
    for (const goal of goals) {
      stored.current.add(goal.id)
      for (const step of goal.steps) stored.current.add(step.id)
    }
    saved.current = sent
    return ''
  }, [entry.id])

  /** Saves until nothing is left to save. Resolves to whether it worked. */
  const save = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    const run = async () => {
      while (latest.current !== saved.current) {
        const sent = latest.current
        const blank =
          !sent.title.trim() ||
          sent.goals.some(
            (g) =>
              (!g.text.trim() && (stored.current.has(g.id) || g.steps.some((s) => s.text.trim()))) ||
              g.steps.some((s) => stored.current.has(s.id) && !s.text.trim()),
          )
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

  const addStep = (goal: GoalDraft) => {
    const step = { id: crypto.randomUUID(), text: '', completed: false }
    setAdded(step.id)
    editGoal(goal.id, { steps: [...goal.steps, step] })
  }

  const addGoal = (section: string) => {
    const goal = { id: crypto.randomUUID(), section, text: '', completed: null, steps: [] }
    setAdded(goal.id)
    edit({ goals: [...latest.current.goals, goal] })
  }

  const removeGoal = (id: string) => {
    setRemoving('')
    edit({
      goals: latest.current.goals.filter((g) => g.id !== id),
      removed: [...latest.current.removed, id],
    })
  }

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
            return (
              <div key={section.id} className="goal-group">
                <h3 className="section-label">{section.name}</h3>
                {inSection.map((goal) => (
                  <div key={goal.id}>
                    <div className="goal-edit">
                      <input
                        aria-label={`${section.name} goal`}
                        maxLength={200}
                        autoFocus={goal.id === added}
                        placeholder={section.example}
                        value={goal.text}
                        onChange={(e) => editGoal(goal.id, { text: e.target.value })}
                      />
                      <MarkButtons
                        about={goal.text}
                        completed={goal.completed}
                        onChange={(completed) => editGoal(goal.id, { completed })}
                      />
                      {removing === goal.id ? (
                        <>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setRemoving('')}
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            className="link-button danger"
                            onClick={() => removeGoal(goal.id)}
                          >
                            Delete
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="trash"
                          title="Delete goal"
                          aria-label={`Delete goal: ${goal.text || 'new goal'}`}
                          onClick={() =>
                            // Nothing to lose if it's still empty
                            stored.current.has(goal.id) || goal.text.trim()
                              ? setRemoving(goal.id)
                              : removeGoal(goal.id)
                          }
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>

                    <div className="steps">
                      {goal.steps.map((step) => (
                        <div key={step.id} className="step-edit">
                          <input
                            type="checkbox"
                            aria-label={`Done: ${step.text || 'new step'}`}
                            checked={step.completed}
                            onChange={(e) =>
                              editStep(goal, step.id, { completed: e.target.checked })
                            }
                          />
                          <input
                            aria-label="Step"
                            autoFocus={step.id === added}
                            maxLength={200}
                            value={step.text}
                            onChange={(e) => editStep(goal, step.id, { text: e.target.value })}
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
                                steps: goal.steps.filter((s) => s.id !== step.id),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="link-button add-step"
                      aria-label={`Add a sub-goal to ${goal.text || 'this goal'}`}
                      onClick={() => addStep(goal)}
                    >
                      + Sub-goal
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="link-button add-goal"
                  onClick={() => addGoal(section.id)}
                >
                  + Add goal
                </button>
              </div>
            )
          })}
        </section>

        <section className="card entry-side">
          <div className="card-head">
            <h2><label htmlFor="reflection">Reflection</label></h2>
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