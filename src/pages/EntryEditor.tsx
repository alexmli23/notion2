import { useState } from 'react'
import { supabase } from '../lib/supabase'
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
  onCancel: () => void
  onSaved: () => void
}

export default function EntryEditor({ entry, reflection: savedReflection, onCancel, onSaved }: Props) {
  const [title, setTitle] = useState(entry.title)
  const [reflection, setReflection] = useState(savedReflection)
  const [goals, setGoals] = useState<GoalDraft[]>(() =>
    SECTIONS.flatMap((section) => goalsIn(entry, section.id)).map((goal) => ({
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
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const editGoal = (id: string, change: Partial<GoalDraft>) =>
    setGoals((all) => all.map((g) => (g.id === id ? { ...g, ...change } : g)))

  const editStep = (goal: GoalDraft, key: string, change: Partial<StepDraft>) =>
    editGoal(goal.id, { steps: goal.steps.map((s) => (s.key === key ? { ...s, ...change } : s)) })

  const addStep = (goal: GoalDraft) =>
    editGoal(goal.id, {
      steps: [...goal.steps, { key: crypto.randomUUID(), id: null, text: '', completed: false }],
    })

  async function save() {
    setSaving(true)
    setError('')
    const { error: failed } = await supabase.rpc('save_entry', {
      target_entry: entry.id,
      new_title: title,
      new_reflection: reflection,
      items: goals.map(({ id, text, completed, steps }) => ({
        id,
        text,
        completed,
        steps: steps.map((s) => ({ id: s.id, text: s.text, completed: s.completed })),
      })),
    })
    setSaving(false)
    if (failed) setError(failed.message)
    else onSaved()
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!saving) save()
      }}
    >
      <div className="entry-top">
        <div className="entry-name">
          <label htmlFor="entry-name">Week name</label>
          <input
            id="entry-name"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="entry-buttons">
          <button type="button" className="outline" onClick={onCancel}>Cancel</button>
          <button type="submit" className="accept" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {error && <p className="entry-error" role="alert">{error}</p>}

      <div className="entry-grid">
        <section className="card">
          <div className="card-head">
            <h2>This week's goals</h2>
            <span>Mark each goal ✓ or ✕</span>
          </div>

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
            onChange={(e) => setReflection(e.target.value)}
          />
        </section>
      </div>
    </form>
  )
}