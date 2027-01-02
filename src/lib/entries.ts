import { weekOver } from './onboarding'

// Focus is stored as 'pursuits', the name it had first.
// question and text are on the About page and behind the ⓘ. short is for the walkthrough and the
// first week's plan.
export const SECTIONS = [
  {
    id: 'pursuits',
    name: 'Focus',
    example: 'e.g. Finish problem set 5',
    question: 'What are you working toward?',
    text: 'The main thing(s) you’re putting your energy into this chapter: school, work, a job search, a sport, music, a creative project, a business you’re starting.',
    short: 'The main thing(s) you’re working toward, like school or work.',
  },
  {
    id: 'foundation',
    name: 'Foundation',
    example: 'e.g. Sleep 8+ hours',
    question: 'What keeps you steady?',
    text: 'Your non-negotiables, like sleep, food, movement, and faith. When these slip, everything else gets harder.',
    short: 'Your non-negotiables, like sleep, food, movement, and faith.',
  },
  {
    id: 'side_quests',
    name: 'Side Quests',
    example: 'e.g. Call grandma',
    question: 'What’s off the main path?',
    text: 'Anything worth doing that isn’t tied to your bigger goals. Fix your bike, get a new high score on Krillion, finally call that old friend.',
    short: 'Anything worth doing that isn’t tied to your bigger goals.',
  },
] as const

export type Person = { username: string; avatar_url: string | null }

export type Goal = {
  id: string
  parent_id: string | null // set on steps, which belong to another goal
  section: string
  text: string
  position: number
  // Only ever loaded for your own goals
  result: { completed: boolean } | null
  note: { text: string } | null
}

export type Entry = {
  id: string
  title: string
  week_start: string
  posted_at: string
  prompt_answer: string | null
  prompt: { question: string } | null
  chapter: { id: string; name: string; start_date: string } | null
  author: Person
  goals: Goal[]
}

/** What a kudos or comment is about. goal_id is only set when target is 'goal'. */
export type Target = 'entry' | 'prompt' | 'goal'

export const ENTRY_COLUMNS = `
  id, title, week_start, posted_at, prompt_answer,
  prompt:prompts(question),
  chapter:chapters(id, name, start_date),
  author:profiles!entries_user_id_fkey(username, avatar_url),
  goals(
    id, parent_id, section, text, position,
    result:goal_results(completed),
    note:goal_notes(text)
  )`

const byPosition = (a: Goal, b: Goal) => a.position - b.position

export const goalsIn = (entry: Entry, section: string) =>
  entry.goals.filter((g) => !g.parent_id && g.section === section).sort(byPosition)

export const stepsOf = (entry: Entry, goalId: string) =>
  entry.goals.filter((g) => g.parent_id === goalId).sort(byPosition)

/** Share of goals completed (steps don't count), or null if not reviewed yet. */
export function rateOf(entry: Entry) {
  const goals = entry.goals.filter((g) => !g.parent_id)
  if (!goals.some((g) => g.result)) return null
  return Math.round((goals.filter((g) => g.result?.completed).length / goals.length) * 100)
}

/**
 * The rate to show for a week. There's none until the week is over, and your latest week
 * has none until every goal is marked, since ticking goals off as you go isn't a review.
 */
export const listedRate = (entry: Entry, latestId: string | undefined, today: string) =>
  !weekOver(entry.week_start, today) ||
  (entry.id === latestId && entry.goals.some((g) => !g.parent_id && !g.result))
    ? null
    : rateOf(entry)

export const rateLevel = (rate: number) => (rate >= 70 ? 'high' : rate >= 40 ? 'mid' : 'low')