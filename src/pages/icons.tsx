import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
}

export const CopyIcon = () => (
  <Icon><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H3V3h12v2" /></Icon>
)
export const OpenIcon = () => (
  <Icon><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></Icon>
)
export const CheckIcon = () => <Icon><path d="M4 12l5 5L20 6" /></Icon>
export const SunIcon = () => (
  <Icon><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5" /></Icon>
)
export const MoonIcon = () => <Icon><path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z" /></Icon>
export const ScreenIcon = () => (
  <Icon><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></Icon>
)
export const ChevronIcon = () => <Icon><path d="M9 6l6 6-6 6" /></Icon>
export const CrossIcon = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>
export const HalfIcon = () => (
  <Icon><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" /></Icon>
)
export const ArrowIcon = () => <Icon><path d="M4 12h16M13 5l7 7-7 7" /></Icon>
export const HeartIcon = () => <Icon><path d="M12 20S3 14.500 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2C21 14.500 12 20 12 20z" /></Icon>
export const TrashIcon = () => <Icon><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></Icon>
export const BellIcon = () => (
  <Icon><path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" /></Icon>
)
