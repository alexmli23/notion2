import type { ComponentProps } from 'react'

type Props = Omit<ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
  oneLine?: boolean // long text still wraps, but Enter doesn't start a new line
  onEnter?: () => void
}

// A text box that grows to fit what's in it
export default function GrowText({ value, onChange, oneLine, onEnter, className = '', ...rest }: Props) {
  return (
    <span className={`grow ${className}`} data-value={`${value || (rest.placeholder ?? '')} `}>
      <textarea
        rows={1}
        value={value}
        onChange={(e) =>
          onChange(oneLine ? e.target.value.replace(/\s*\n\s*/g, ' ') : e.target.value)
        }
        onKeyDown={(e) => {
          if (!oneLine || e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          if (onEnter) onEnter()
          else e.currentTarget.blur()
        }}
        {...rest}
      />
    </span>
  )
}
