import './ChapterExamples.css'

// How other people might split up a year. Each adds up to 52 weeks.
const EXAMPLES = [
  {
    name: 'School',
    chapters: [['Fall semester', 16], ['Winter break', 6], ['Spring semester', 16], ['Summer', 14]],
  },
  { name: 'Work', chapters: [['Q1', 13], ['Q2', 13], ['Q3', 13], ['Q4', 13]] },
  { name: 'Life', chapters: [['New city', 9], ['Marathon training', 18], ['Wedding planning', 25]] },
] as const

const Timeline = ({ chapters }: { chapters: (typeof EXAMPLES)[number]['chapters'] }) => (
  <ul className="timeline">
    {chapters.map(([chapter, length]) => (
      <li key={chapter} style={{ width: `${(length / 52) * 100}%` }}>
        {chapter}
        <small>{length} weeks</small>
      </li>
    ))}
  </ul>
)

/** One school year, for the About page. */
export const SchoolYear = () => <Timeline chapters={EXAMPLES[0].chapters} />

export default function ChapterExamples() {
  return EXAMPLES.map((example) => (
    <section key={example.name}>
      <h2>{example.name}</h2>
      <Timeline chapters={example.chapters} />
    </section>
  ))
}
