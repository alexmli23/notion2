import { weekOver } from './onboarding'

// Focus is stored as 'pursuits', the name it had first.
// short is for people who are new: the walkthrough and the first week's plan. tip is behind the ⓘ.
export const SECTIONS = [
  {
    id: 'pursuits',
    name: 'Focus',
    example: 'e.g. Finish problem set 5',
    short: 'Your main thing right now, like school, work or a sport.',
    tip: "What's your main thing in this chapter of your life, and how are you attacking it? For most students, that's school. It could also be work, a sport, music or teaching.",
  },
  {
    id: 'foundation',
    name: 'Foundation',
    example: 'e.g. Sleep 8+ hours',
    short: 'The basics everything else is built on. Sleep, anyone?',
    tip: "You can't perform without a healthy body, mind and spirit. These are the basics everything else is built on. Sleep, anyone?",
  },
  {
    id: 'side_quests',
    name: 'Side Quests',
    example: 'e.g. Call grandma',
    short: 'Something just because. No long-term goal required.',
    tip: "What are you doing this week just because? No long-term goal required. A day trip, a call home, a batch of cookies. Spontaneity isn't a distraction; it's a necessary intervention.",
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