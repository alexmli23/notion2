import { useId } from 'react'
import type { SECTIONS } from '../lib/entries'

// An ⓘ that shows its text on hover or keyboard focus
export default function InfoTip({ about, text }: { about: string; text: string }) {
  const id = useId()
  return (
    <span className="info">
      <button type="button" aria-label={`About ${about}`} aria-describedby={id}>i</button>
      <span role="tooltip" id={id}>{text}</span>
    </span>
  )
}

/** What Focus, Foundation or Side Quests is for. */
export const SectionTip = ({ section }: { section: (typeof SECTIONS)[number] }) => (
  <InfoTip about={section.name} text={`${section.question} ${section.text}`} />
)
