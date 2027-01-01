import { useLayoutEffect, useRef, type ComponentProps } from 'react'
import type { Focus } from '../lib/outline'

type Props = Omit<ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
  oneLine?: boolean // long text still wraps, but Enter doesn't start a new line
  onEnter?: () => void
  focus?: Focus // puts the cursor here, once for each new one
}

const used = new WeakSet<Focus>() // so showing a row again later doesn't take the cursor

// A text box that grows to fit what's in it
export default function GrowText({
  value, onChange, oneLine, onEnter, focus, onKeyDown, className = '', ...rest
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const box = ref.current
    if (!box || !focus || used.has(focus)) return
    used.add(focus)
    const caret = focus.caret ?? box.value.length
    box.focus()
    box.setSelectionRange(caret, caret)
  }, [focus])

  return (
    <span className={`grow ${className}`} data-value={`${value || (rest.placeholder ?? '')} `}>
      <textarea
        rows={1}
        {...rest}
        ref={ref}
        value={value}
        onChange={(e) => {
          // Some phone keyboards only say Enter was pressed by adding the line
          const typed = e.nativeEvent as InputEvent
          if (oneLine && onEnter && typed.inputType === 'insertLineBreak') return onEnter()
          onChange(oneLine ? e.target.value.replace(/\s*\n\s*/g, ' ') : e.target.value)
        }}
        onKeyDown={(e) => {
          // While an accent or character is being put together, its keys aren't ours
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (!oneLine || e.key !== 'Enter') return onKeyDown?.(e)
          e.preventDefault()
          if (onEnter) onEnter()
          else e.currentTarget.blur()
        }}
      />
    </span>
  )
}
