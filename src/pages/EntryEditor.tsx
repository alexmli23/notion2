import { useEffect, useRef, useState } from 'react'
import { SECTIONS } from '../lib/entries'
import { markClass } from '../lib/results'
import type { EntryDraft, GoalDraft } from '../lib/useEntryDraft'
import GrowText from './GrowText'
import MarkButtons from './MarkButtons'
import { ChevronIcon, TrashIcon } from './icons'

type Props = {
  week: EntryDraft
  className: string // how the sections are laid out
  notes?: boolean // show the notes written while reviewing the week
  compact?: boolean // the home page: marks come first, and marked goals fold away
}

const FOLD_DELAY = 1500 // long enough to see the mark, and to undo a wrong click

// A week's goals, always ready to edit. Used on the home page and on the entry's own page.
export default function EntryEditor({ week, className, notes = false, compact = false }: Props) {
  const { draft, added, editGoal, editStep, addStep, addGoal, removeGoal } = week
  const [removing, setRemoving] = useState('') // the goal being confirmed
  const [noting, setNoting] = useState('') // keeps a note open while you clear it

  const [justMarked, setJustMarked] = useState<string[]>([]) // these stay put for a moment
  const [unfolded, setUnfolded] = useState<string[]>([]) // sections showing their marked goals
  const folding = useRef(new Map<string, number>())

  useEffect(() => {
    const timers = folding.current
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [])

  function foldSoon(id: string) {
    clearTimeout(folding.current.get(id))
    const timer = window.setTimeout(() => {
      const row = document.getElementById(`goal-${id}`)
      const focused = row?.contains(document.activeElement) ? document.activeElement : null
      if (focused instanceof HTMLTextAreaElement) return foldSoon(id) // still typing in it
      folding.current.delete(id)
      setJustMarked((ids) => ids.filter((other) => other !== id))
      if (focused) {
        // Its button is about to go, so don't leave the keyboard nowhere
        const group = row?.closest('.goal-group')
        requestAnimationFrame(() =>
          group?.querySelector<HTMLElement>('.marked-toggle')?.focus({ preventScroll: true }),
        )
      }
    }, FOLD_DELAY)
    folding.current.set(id, timer)
  }

  function mark(goal: GoalDraft, completed: boolean | null) {
    if (compact && goal.completed === null) {
      setJustMarked((ids) => [...ids, goal.id])
      foldSoon(goal.id)
    }
    editGoal(goal.id, { completed })
  }

  function goalRow(goal: GoalDraft, example: string) {
    const about = goal.text || 'new goal'
    const marks = (
      <MarkButtons
        about={about}
        completed={goal.completed}
        onChange={(completed) => mark(goal, completed)}
      />
    )
    return (
      <li key={goal.id} id={`goal-${goal.id}`} className="edit-goal">
        <div className={`goal-edit ${markClass(goal.completed)}`}>
          {compact && marks}
          <GrowText
            oneLine
            aria-label="Goal"
            maxLength={200}
            autoFocus={goal.id === added}
            placeholder={example}
            value={goal.text}
            onChange={(text) => editGoal(goal.id, { text })}
          />
          <div className="goal-tools">
            <button
              type="button"
              className="add-step"
              title="Add a sub-goal"
              aria-label={`Add a sub-goal to ${about}`}
              onClick={() => addStep(goal)}
            >
              +
            </button>
            {!compact && marks}
            {removing !== goal.id && (
              <button
                type="button"
                className="trash"
                title="Delete goal"
                aria-label={`Delete goal: ${about}`}
                // Nothing to lose if it's still empty
                onClick={() => (goal.text.trim() ? setRemoving(goal.id) : removeGoal(goal.id))}
              >
                <TrashIcon />
              </button>
            )}
          </div>
        </div>
        {removing === goal.id && (
          <p className="confirm-delete">
            Delete this goal?
            <button type="button" className="link-button" onClick={() => setRemoving('')}>
              Keep
            </button>
            <button type="button" className="link-button danger" onClick={() => removeGoal(goal.id)}>
              Delete
            </button>
          </p>
        )}

        {goal.steps.length > 0 && <div className="steps">
          {goal.steps.map((step) => (
            <div key={step.id} className="step-edit">
              <input
                type="checkbox"
                aria-label={`Done: ${step.text || 'new sub-goal'}`}
                checked={step.completed}
                onChange={(e) => editStep(goal, step.id, { completed: e.target.checked })}
              />
              <GrowText
                oneLine
                aria-label="Sub-goal"
                autoFocus={step.id === added}
                maxLength={200}
                placeholder="Sub-goal"
                value={step.text}
                onChange={(text) => editStep(goal, step.id, { text })}
                onEnter={() => step.text.trim() && addStep(goal)}
              />
              <button
                type="button"
                className="trash"
                title="Delete sub-goal"
                aria-label={`Delete sub-goal: ${step.text || 'new sub-goal'}`}
                onClick={() =>
                  editGoal(goal.id, { steps: goal.steps.filter((s) => s.id !== step.id) })
                }
              >
                <TrashIcon />
              </button>
            </div>
          ))}
        </div>}

        {notes && (goal.note || noting === goal.id) && (
          <GrowText
            className="note-edit"
            aria-label={`Note on ${about}`}
            maxLength={500}
            onFocus={() => setNoting(goal.id)}
            onBlur={() => setNoting('')}
            value={goal.note}
            onChange={(note) => editGoal(goal.id, { note })}
          />
        )}
      </li>
    )
  }

  return (
    <div className={className}>
      {SECTIONS.map((section) => {
        const goals = draft.goals.filter((g) => g.section === section.id)
        const addButton = (
          <button
            type="button"
            className="add-goal"
            title="Add a goal"
            aria-label={`Add a ${section.name} goal`}
            onClick={() => addGoal(section.id)}
          >
            <span>+</span>
          </button>
        )
        if (!compact) {
          return (
            <div key={section.id} className="goal-group">
              <h3 className="section-label">{section.name}</h3>
              <ul>{goals.map((goal) => goalRow(goal, section.example))}</ul>
              {addButton}
            </div>
          )
        }

        const isFolded = (g: GoalDraft) => g.completed !== null && !justMarked.includes(g.id)
        const marked = goals.filter(isFolded)
        const open = unfolded.includes(section.id)
        return (
          <div key={section.id} className="goal-group">
            <div className="goal-group-title">
              <h3 className="section-label">{section.name}</h3>
              {addButton}
            </div>
            <div className="goal-scroll fade-scroll">
              <ul>{goals.filter((g) => !isFolded(g)).map((g) => goalRow(g, section.example))}</ul>
              {marked.length > 0 && (
                <button
                  type="button"
                  className="marked-toggle"
                  aria-expanded={open}
                  aria-label={`${marked.length} marked in ${section.name}`}
                  onClick={() =>
                    setUnfolded((ids) =>
                      open ? ids.filter((id) => id !== section.id) : [...ids, section.id],
                    )
                  }
                >
                  <ChevronIcon /> {marked.length} marked
                </button>
              )}
              {open && <ul>{marked.map((g) => goalRow(g, section.example))}</ul>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
