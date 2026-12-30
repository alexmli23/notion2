import { supabase } from './supabase'

/** Marks one of your goals or steps, or clears the mark with null. */
export async function saveResult(goalId: string, completed: boolean | null) {
  const results = supabase.from('goal_results')
  const { error } = await (completed === null
    ? results.delete().eq('goal_id', goalId)
    : results.upsert({ goal_id: goalId, completed }))
  return error
}

/** For styling a goal by how it went. */
export const markClass = (completed: boolean | null) =>
  completed === null ? '' : completed ? 'done' : 'missed'
