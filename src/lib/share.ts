import { SECTIONS, goalsIn, stepsOf, type Entry, type Goal } from './entries'
import { weekRange } from './weeks'

// Copies hold goals, plus results if asked. Notes and reflections stay private.

const markOf = (goal: Goal) => (!goal.result ? '○' : goal.result.completed ? '✓' : '✕')

type Options = { results: boolean }

export function weekText(entry: Entry, { results }: Options) {
  const lines = [entry.title, weekRange(entry.week_start)]
  for (const section of SECTIONS) {
    const goals = goalsIn(entry, section.id)
    if (goals.length === 0) continue
    lines.push('', section.name)
    for (const goal of goals) {
      lines.push(`${results ? markOf(goal) : '-'} ${goal.text}`)
      for (const step of stepsOf(entry, goal.id)) {
        lines.push(`    ${results && step.result?.completed ? '✓' : '-'} ${step.text}`)
      }
    }
  }
  return lines.join('\n')
}

const WIDTH = 640
const PADDING = 40
const SCALE = 2
const BODY = "'Inter Variable', sans-serif"
const DISPLAY = BODY

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word
    if (ctx.measureText(longer).width <= width) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    line = ''
    // Break up words that are wider than the picture, like links
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > width) {
        lines.push(line)
        line = ''
      }
      line += char
    }
  }
  return line ? [...lines, line] : lines
}

export async function weekImage(entry: Entry, { results }: Options): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 30px ${DISPLAY}`),
    document.fonts.load(`400 17px ${BODY}`),
    document.fonts.load(`700 13px ${BODY}`),
  ])
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')

  // Runs twice: once to measure the height, then once to draw
  const layout = (draw: boolean) => {
    let y = PADDING
    const write = (text: string, font: string, color: string, height: number, indent = 0) => {
      ctx.font = font
      ctx.fillStyle = color
      for (const line of wrap(ctx, text, WIDTH - 2 * PADDING - indent)) {
        if (draw) ctx.fillText(line, PADDING + indent, y)
        y += height
      }
    }

    write(entry.title, `700 30px ${DISPLAY}`, '#1b1b18', 38)
    write(
      weekRange(entry.week_start),
      `400 15px ${BODY}`, '#65655f', 24,
    )
    for (const section of SECTIONS) {
      const goals = goalsIn(entry, section.id)
      if (goals.length === 0) continue
      y += 22
      write(section.name.toUpperCase(), `700 13px ${BODY}`, '#3c3c37', 26)
      for (const goal of goals) {
        if (draw) {
          const mark = results ? markOf(goal) : '•'
          ctx.font = `700 17px ${BODY}`
          ctx.fillStyle = mark === '✓' ? '#28703f' : mark === '✕' ? '#b03f33' : '#65655f'
          ctx.fillText(mark, PADDING, y)
        }
        write(goal.text, `400 17px ${BODY}`, '#1b1b18', 25, 28)
        for (const step of stepsOf(entry, goal.id)) {
          const done = results && step.result?.completed
          write(`${done ? '✓' : '–'} ${step.text}`, `400 15px ${BODY}`, '#65655f', 22, 44)
        }
        y += 5
      }
    }
    return y + PADDING - 5
  }

  const height = layout(false)
  canvas.width = WIDTH * SCALE
  canvas.height = height * SCALE // resizing resets the context
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#fffef9'
  ctx.fillRect(0, 0, WIDTH, height)
  layout(true)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png'),
  )
}
