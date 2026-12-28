export const SECTIONS = [
  { id: 'pursuits', name: 'Pursuits', tip: 'The big things you want to make progress on.' },
  {
    id: 'foundation',
    name: 'Foundation',
    tip: 'The habits that keep you steady, like sleep and exercise.',
  },
  { id: 'side_quests', name: 'Side Quests', tip: 'Small, fun things you do just because.' },
]

export type Person = { username: string; display_name: string | null; avatar_url: string | null }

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
  author:profiles!entries_user_id_fkey(username, display_name, avatar_url),
  goals(
    id, parent_id, section, text, position,
    result:goal_results(completed),
    note:goal_notes(text)
  )`

export const nameOf = (person: Person) => person.display_name || person.username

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

export const rateLevel = (rate: number) => (rate >= 70 ? 'high' : rate >= 40 ? 'mid' : 'low')