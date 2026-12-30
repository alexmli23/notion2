// Pages wait for edits that are still being saved, so they never load an older copy

const pending = new Set<Promise<unknown>>()

export function trackSave(save: Promise<unknown>) {
  pending.add(save)
  save.finally(() => pending.delete(save))
}

export const savesSettled = () => Promise.allSettled([...pending])
