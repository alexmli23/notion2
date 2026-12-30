import { formatDate } from '../lib/weeks'

export type Point = { week: string; rate: number; chapter: string }

const WIDTH = 480
const LEFT = 44
const RIGHT = 468
const TOP = 20
const BOTTOM = 160
const BAND_TOP = 10
const INSET = 20

// Expects at least one point, oldest first
export default function StatsChart({ points }: { points: Point[] }) {
  const x = (i: number) =>
    points.length === 1
      ? (LEFT + RIGHT) / 2
      : LEFT + INSET + (i * (RIGHT - LEFT - 2 * INSET)) / (points.length - 1)
  const y = (rate: number) => BOTTOM - (rate / 100) * (BOTTOM - TOP)

  // One shaded band per run of weeks in the same chapter
  const bands: { chapter: string; first: number; last: number }[] = []
  points.forEach((point, i) => {
    const current = bands[bands.length - 1]
    if (current?.chapter === point.chapter) current.last = i
    else bands.push({ chapter: point.chapter, first: i, last: i })
  })

  const last = points.length - 1
  const labelEvery = Math.ceil(points.length / 7) // keeps the dates from overlapping
  const summary = points.map((p) => `${formatDate(p.week)}: ${p.rate}%`).join(', ')

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${WIDTH} 206`} role="img" aria-label={`Goal completion rate. ${summary}`}>
        {bands.map((band, i) => {
          const start = band.first === 0 ? LEFT : (x(band.first - 1) + x(band.first)) / 2
          const end = band.last === last ? RIGHT : (x(band.last) + x(band.last + 1)) / 2
          return (
            <g key={band.first}>
              <rect
                className={i % 2 === 0 ? 'band-a' : 'band-b'}
                x={start}
                y={BAND_TOP}
                width={end - start}
                height={BOTTOM - BAND_TOP}
                rx={3}
              />
              <text className="chart-chapter" x={(start + end) / 2} y={199} textAnchor="middle">
                {band.chapter}
              </text>
            </g>
          )
        })}

        {[0, 50, 100].map((rate) => (
          <g key={rate}>
            <line className={rate ? 'grid' : 'axis'} x1={LEFT} x2={RIGHT} y1={y(rate)} y2={y(rate)} />
            <text x={LEFT - 8} y={y(rate) + 4} textAnchor="end">{rate}%</text>
          </g>
        ))}

        <line className="latest" x1={x(last)} x2={x(last)} y1={y(points[last].rate)} y2={BOTTOM} />
        <polyline className="line" points={points.map((p, i) => `${x(i)},${y(p.rate)}`).join(' ')} />

        {points.map((point, i) => (
          <g key={point.week}>
            <circle cx={x(i)} cy={y(point.rate)} r={i === last ? 5 : 3.5}>
              <title>{`${formatDate(point.week)}: ${point.rate}%`}</title>
            </circle>
            {(last - i) % labelEvery === 0 && (
              <text x={x(i)} y={180} textAnchor="middle">{formatDate(point.week)}</text>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}