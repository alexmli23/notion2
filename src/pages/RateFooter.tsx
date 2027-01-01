import { rateLevel } from '../lib/entries'

type Props = {
  results: (boolean | null)[] // one per main goal; null is unmarked
  over: boolean // the week has to be over to get a rate
}

export default function RateFooter({ results, over }: Props) {
  const total = results.length
  if (total === 0) return null
  const done = results.filter((r) => r === true).length
  const missed = results.filter((r) => r === false).length
  const left = total - done - missed
  const rate = Math.round((done / total) * 100)
  const low = over && left === 0 && rateLevel(rate) === 'low'

  return (
    <div className="rate-footer">
      <div>
        <span className={low ? 'rate-big low-rate' : 'rate-big'}>
          <strong>{done}/{total}</strong> <b>completed{over && ` · ${rate}%`}</b>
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