import { rateLevel } from '../lib/entries'

type Props = { results: (boolean | null)[] } // one per main goal; null is unmarked

export default function RateFooter({ results }: Props) {
  const total = results.length
  if (total === 0) return null
  const done = results.filter((r) => r === true).length
  const missed = results.filter((r) => r === false).length
  const left = total - done - missed
  const rate = Math.round((done / total) * 100)
  const low = left === 0 && rateLevel(rate) === 'low'

  return (
    <div className="rate-footer">
      <div>
        <span className={low ? 'rate-big low-rate' : 'rate-big'}>
          <strong>{done}/{total}</strong> <b>completed · {rate}%</b>
        </span>
        <span>{left === 0 ? 'All marked' : `${left} left to mark`}</span>
      </div>
      <div className="rate-bar" aria-hidden="true">
        <span className="bar-done" style={{ width: `${(done / total) * 100}%` }} />
        <span className="bar-missed" style={{ width: `${(missed / total) * 100}%` }} />
      </div>
    </div>
  )
}