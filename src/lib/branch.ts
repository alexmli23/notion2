export const BRANCH_HEIGHT = 44

/** The header branch's height in pixels, t of the way along it. */
export const branchY = (t: number) =>
  BRANCH_HEIGHT / 2 + 3 * Math.sin(t * Math.PI * 5) + 1.5 * Math.sin(t * 23)
