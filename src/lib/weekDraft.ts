// The weekly entry's draft stays in this browser until it's posted, its week passes or you log out
export const weekDraftKey = (userId: string, sunday: string) => `week-draft:${userId}:${sunday}`

export function loadWeekDraft(key: string) {
  try {
    // Drafts used to be kept in sessionStorage, so one may still be there
    return JSON.parse(localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function saveWeekDraft(key: string, draft: object) {
  try {
    localStorage.setItem(key, JSON.stringify(draft))
  } catch {
    // Without storage the draft still works, it just won't survive a refresh
  }
}

/** Drops someone's saved drafts, or all but one. */
export function clearWeekDrafts(userId: string, except?: string) {
  try {
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) {
        if (key.startsWith(weekDraftKey(userId, '')) && key !== except) storage.removeItem(key)
      }
    }
  } catch {
    // Nothing was stored
  }
}

/** Keeps an unfinished review in step with a goal ticked on the home page. */
export function markInDraft(key: string, goalId: string, completed: boolean | null) {
  const draft = loadWeekDraft(key)
  if (!draft) return
  draft.marks = { ...draft.marks, [goalId]: { note: '', ...draft.marks?.[goalId], completed } }
  saveWeekDraft(key, draft)
}
