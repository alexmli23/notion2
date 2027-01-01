import { useRef, useState } from 'react'
import { SECTIONS } from '../lib/entries'
import { useFoldedSteps } from '../lib/foldedSteps'
import { markClass } from '../lib/results'
import { onRowKeyDown, type RowKey } from '../lib/outline'
import { reactionsOn } from '../lib/reactions'
import type { EntryDraft, GoalDraft } from '../lib/useEntryDraft'
import ConfirmGoalDelete from './ConfirmGoalDelete'
import GrowText from './GrowText'
import InfoTip from './InfoTip'
import MarkButtons from './MarkButtons'
import StepsToggle from './StepsToggle'
import { TrashIcon } from './icons'

type Props = {
  week: EntryDraft
  className: string // how the sections are laid out
  notes?: boolean // show the notes written while reviewing the week
  compact?: boolean // the home page: marks come first, and the goals scroll
}

// A week's goals, always ready to edit. Used on the home page and on the entry's own page.
export default function EntryEditor({ week, className, notes = false, compact = false }: Props) {
  const { draft, focus, setFocus, editGoal, editStep, addStep, addGoal, removeGoal } = week
  const [removing, setRemoving] = useState('') // the goal being confirmed
  const [nesting, setNesting] = useState(false) // it's about to be a sub-goal, not gone
  const looking = useRef(false) // for what friends left on a goal
  const [noting, setNoting] = useState('') // keeps a note open while you clear it

  const { isFolded: stepsFolded, fold } = useFoldedSteps()

  function change(goal: GoalDraft, stepId: string | undefined, key: RowKey) {
    setRemoving('')
    const unfold = week.pressKey(goal, stepId, key, stepsFolded)
    if (unfold && stepsFolded(unfold)) fold(unfold, false)
  }

  // Moving or removing a goal deletes the old one, so this asks first if anything would go with it
  async function press(goal: GoalDraft, stepId: string | undefined, key: RowKey) {
    const inSection = draft.goals.filter((g) => g.section === goal.section)
    const replaces =
      stepId === undefined &&
      goal.steps.length === 0 &&
      (key === 'remove' || (key === 'indent' && inSection[0]?.id !== goal.id))
    if (!replaces || !week.isStored(goal.id)) return change(goal, stepId, key)
    if (looking.current) return
    looking.current = true
    const safe =
      !goal.note.trim() &&
      (await reactionsOn(goal.id).then((found) => found.length === 0, () => false))
    looking.current = false
    if (safe) return change(goal, stepId, key)
    setNesting(key === 'indent')
    setRemoving(goal.id)
  }

  function goalRow(goal: GoalDraft, example: string) {
    const about = goal.text || 'new goal'
    const showSteps = goal.steps.length > 0 && !stepsFolded(goal.id)
    const marks = (
      <MarkButtons
        about={about}
        completed={goal.completed}
        onChange={(completed) => editGoal(goal.id, { completed })}
      />
    )
    return (
      <li key={goal.id} id={`goal-${goal.id}`} className="edit-goal">
        <div className={`goal-edit ${markClass(goal.completed)}`}>
          {compact && marks}
          <button
            type="button"
            className="add-step"
            title="Add a sub-goal"
            aria-label={`Add a sub-goal to ${about}`}
            onClick={() => {
              if (stepsFolded(goal.id)) fold(goal.id, false) // so you can see the new one
              addStep(goal)
            }}
          >
            +
          </button>
          <GrowText
            oneLine
            aria-label="Goal"
            data-row
            maxLength={200}
            focus={goal.id === focus.id ? focus : undefined}
            onEnter={() => press(goal, undefined, 'enter')}
            onKeyDown={(e) => onRowKeyDown(e, false, (key) => press(goal, undefined, key))}
            placeholder={example}
            value={goal.text}
            onChange={(text) => editGoal(goal.id, { text })}
          />
          {goal.steps.length > 0 && (
            <StepsToggle
              about={about}
              done={goal.steps.filter((s) => s.completed).length}
              total={goal.steps.length}
              open={showSteps}
              onToggle={() => fold(goal.id, showSteps)}
            />
          )}
          <div className="goal-tools">
            {!compact && marks}
            {removing !== goal.id && (
              <button
                type="button"
                className="trash"
                title="Delete goal"
                aria-label={`Delete goal: ${about}`}
                // Nothing to lose if it's still empty
                onClick={() => {
                  if (!goal.text.trim() && !week.isStored(goal.id)) return removeGoal(goal.id)
                  setNesting(false)
                  setRemoving(goal.id)
                }}
              >
                <TrashIcon />
              </button>
            )}
          </div>
        </div>
        {removing === goal.id && (
          <ConfirmGoalDelete
            goalId={goal.id}
            hasNote={Boolean(goal.note.trim())}
            nesting={nesting}
            onKeep={() => {
              setRemoving('')
              setFocus({ id: goal.id })
            }}
            onDelete={() => (nesting ? change(goal, undefined, 'indent') : removeGoal(goal.id))}
          />
        )}

        {showSteps && <div className="steps">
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
                data-row
                focus={step.id === focus.id ? focus : undefined}
                maxLength={200}
                placeholder="Sub-goal"
                value={step.text}
                onChange={(text) => editStep(goal, step.id, { text })}
                onEnter={() => press(goal, step.id, 'enter')}
                onKeyDown={(e) => onRowKeyDown(e, true, (key) => press(goal, step.id, key))}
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
              <h3 className="section-label">
                {section.name} <InfoTip about={section.name} text={section.tip} />
              </h3>
              <ul>{goals.map((goal) => goalRow(goal, section.example))}</ul>
              {addButton}
            </div>
          )
        }

        return (
          <div key={section.id} className="goal-group">
            <div className="goal-group-title">
              <h3 className="section-label">
                {section.name} <InfoTip about={section.name} text={section.tip} />
              </h3>
              {addButton}
            </div>
            <div className="goal-scroll">
              <ul>{goals.map((goal) => goalRow(goal, section.example))}</ul>
            </div>
          </div>
        )
      })}
    </div>
  )
}
