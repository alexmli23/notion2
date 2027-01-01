/** What pages under the top bar can use, through useOutletContext. */
export type LayoutContext = {
  /** Call after changing your profile or a chapter, so the top bar shows it. */
  refreshMenu: () => void
}
