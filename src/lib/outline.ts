import type { KeyboardEvent } from 'react'

// Typing goals like an outline: Enter adds a row, Tab and Shift+Tab move it in and out.
// Goals hold sub-goals, and that's as deep as it goes.

type Step = { id: string; text: string }
type Goal<S extends Step> = Step & { steps: S[] }

export type RowKey = 'enter' | 'indent' | 'outdent' | 'remove'
/** Where the cursor should go. Without a caret, it goes to the end. */
export type Focus = { id: string; caret?: number }

type Make<G, S> = { goal: (from?: S) => G; step: (from?: G) => S }
type Change<G> = {
  goals: G[]
  focus: string // the row to put the cursor in, or ''
  moved?: boolean // it's the same text in a new place, so the cursor stays where it was in it
  removed?: string // a goal that's gone
  unfold?: string // a goal whose sub-goals need to show
}

/** What a key does to a section's goals, or null for nothing. */
export function pressRowKey<S extends Step, G extends Goal<S>>(
  goals: G[],
  goalId: string,
  stepId: string | undefined,
  key: RowKey,
  make: Make<G, S>,
  isFolded: (goalId: string) => boolean = () => false,
): Change<G> | null {
  const at = goals.findIndex((g) => g.id === goalId)
  const goal = goals[at]
  if (!goal) return null
  const withSteps = (target: G, steps: S[]): G => ({ ...target, steps })

  if (stepId !== undefined) {
    const n = goal.steps.findIndex((s) => s.id === stepId)
    const step = goal.steps[n]
    if (!step) return null

    if (key === 'enter' && step.text.trim()) {
      const added = make.step()
      const steps = goal.steps.toSpliced(n + 1, 0, added)
      return { goals: goals.with(at, withSteps(goal, steps)), focus: added.id }
    }
    const parent = withSteps(goal, goal.steps.toSpliced(n, 1))
    if (key === 'enter' || key === 'outdent') {
      // It gets a new id, since the database can't turn a sub-goal into a goal
      const added = make.goal(step)
      return { goals: goals.toSpliced(at, 1, parent, added), focus: added.id, moved: true }
    }
    if (key === 'remove') {
      return { goals: goals.with(at, parent), focus: goal.steps[n - 1]?.id ?? goal.id }
    }
    return null
  }

  if (key === 'enter') {
    if (!goal.text.trim()) return null
    const added = make.goal()
    return { goals: goals.toSpliced(at + 1, 0, added), focus: added.id }
  }
  if (goal.steps.length > 0) return null
  const above = goals[at - 1] as G | undefined
  if (key === 'indent' && above) {
    const added = make.step(goal)
    return {
      goals: goals.toSpliced(at - 1, 2, withSteps(above, [...above.steps, added])),
      focus: added.id,
      moved: true,
      removed: goal.id,
      unfold: above.id,
    }
  }
  if (key === 'remove') {
    const lastStep = above && !isFolded(above.id) ? above.steps.at(-1) : undefined
    return {
      goals: goals.toSpliced(at, 1),
      focus: (lastStep ?? above ?? goals[at + 1])?.id ?? '',
      removed: goal.id,
    }
  }
  return null
}

/** Which lines of a wrapped text box the cursor is on. */
function cursorLine(box: HTMLTextAreaElement) {
  const style = getComputedStyle(box)
  const copy = document.createElement('div')
  copy.style.cssText = `position:fixed;visibility:hidden;white-space:pre-wrap;overflow-wrap:${style.overflowWrap};word-break:${style.wordBreak};box-sizing:border-box;width:${box.clientWidth}px;padding:0 ${style.paddingRight} 0 ${style.paddingLeft};font:${style.font};letter-spacing:${style.letterSpacing}`
  const marker = document.createElement('span')
  marker.textContent = '\u200b'
  const end = marker.cloneNode(true) as HTMLElement
  copy.append(box.value.slice(0, box.selectionStart), marker, box.value.slice(box.selectionStart), end)
  document.body.append(copy)
  const half = marker.offsetHeight / 2
  const first = marker.offsetTop < half
  const last = end.offsetTop - marker.offsetTop < half
  copy.remove()
  return { first, last }
}

/** Handles the keys in a goal or sub-goal, apart from Enter. */
export function onRowKeyDown(
  e: KeyboardEvent<HTMLTextAreaElement>,
  isStep: boolean,
  press: (key: RowKey) => void,
) {
  const box = e.currentTarget
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Tab') {
    if (e.shiftKey && !isStep) return // on to whatever is before it
    e.preventDefault()
    if (e.shiftKey) press('outdent')
    else if (!isStep) press('indent')
  } else if (e.key === 'Escape') {
    box.blur() // from here, Tab moves around the page as usual
  } else if (e.key === 'Backspace' && !box.value && !e.repeat) {
    e.preventDefault()
    press('remove')
  } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
    if (box.selectionStart !== box.selectionEnd) return
    const up = e.key === 'ArrowUp'
    const line = cursorLine(box)
    if (up ? !line.first : !line.last) return
    const rows = [...(box.closest('.goal-group')?.querySelectorAll<HTMLTextAreaElement>('textarea[data-row]') ?? [])]
    const next = rows[rows.indexOf(box) + (up ? -1 : 1)]
    if (!next) return
    e.preventDefault()
    const caret = Math.min(box.selectionStart, next.value.length)
    next.focus()
    next.setSelectionRange(caret, caret)
  }
}
