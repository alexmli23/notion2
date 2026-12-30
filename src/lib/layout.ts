/** What pages under the top bar can use, through useOutletContext. */
export type LayoutContext = {
  /** Call after changing your profile, so the menu shows it. */
  refreshMenu: () => void
}
