// The weekly entry's draft survives a refresh, but not closing the tab, since it's private
export const weekDraftKey = (userId: string, sunday: string) => `week-draft:${userId}:${sunday}`

/** Keeps an unfinished review in step with a goal ticked on the home page. */
export function markInDraft(key: string, goalId: string, completed: boolean | null) {
  try {
    const saved = sessionStorage.getItem(key)
    if (!saved) return
    const draft = JSON.parse(saved)
    draft.marks = { ...draft.marks, [goalId]: { note: '', ...draft.marks?.[goalId], completed } }
    sessionStorage.setItem(key, JSON.stringify(draft))
  } catch {
    // No draft to update
  }
}
