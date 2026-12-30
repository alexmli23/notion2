import { toSaturday, toSunday } from './onboarding'

// Weeks are identified by their Sunday, as a YYYY-MM-DD string

const parse = (date: string) => new Date(`${date}T00:00:00Z`)

/** "Feb 1" by default, or pass other options. */
export const formatDate = (
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) => parse(date).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })

/** "Feb 1 – 7, 2026", or "Dec 27 – Jan 2, 2027" across months. */
export function weekRange(sunday: string) {
  const saturday = toSaturday(sunday)
  const sameMonth = sunday.slice(0, 7) === saturday.slice(0, 7)
  const end = sameMonth ? Number(saturday.slice(8)) : formatDate(saturday)
  return `${formatDate(sunday)} – ${end}, ${saturday.slice(0, 4)}`
}

/** "Wk06": the year's first Sunday starts Wk01. */
export function weekLabel(sunday: string) {
  const newYear = parse(`${sunday.slice(0, 4)}-01-01`)
  const dayOfYear = (parse(sunday).getTime() - newYear.getTime()) / 86_400_000 + 1
  return `Wk${String(Math.ceil(dayOfYear / 7)).padStart(2, '0')}`
}

/** Whole weeks from one Sunday to another. */
export const weeksBetween = (from: string, to: string) =>
  Math.floor((parse(to).getTime() - parse(from).getTime()) / (7 * 86_400_000))

export type ChapterProgress = { name: string; week: number; weeks: number }

/** How many weeks into a chapter a date is. */
export const chapterProgress = (
  chapter: { name: string; start_date: string; end_date: string },
  today: string,
): ChapterProgress => ({
  name: chapter.name,
  week: weeksBetween(chapter.start_date, toSunday(today)) + 1,
  weeks: weeksBetween(chapter.start_date, toSunday(chapter.end_date)) + 1,
})
