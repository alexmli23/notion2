import { useEffect, useState } from 'react'
import type { Entry } from '../lib/entries'
import { weekImage, weekText } from '../lib/share'

type Props = { entry: Entry; textLabel: string; results: boolean; image?: boolean }

// Copies a week as text or a picture. If the browser won't, shows it to copy by hand.
export default function CopyWeek({ entry, textLabel, results, image = true }: Props) {
  const [copied, setCopied] = useState<'' | 'text' | 'image'>('')
  const [text, setText] = useState('')
  const [picture, setPicture] = useState('')
  const [error, setError] = useState('')

  useEffect(() => () => URL.revokeObjectURL(picture), [picture])

  function reset() {
    setCopied('')
    setText('')
    setPicture('')
    setError('')
  }

  async function copyText() {
    reset()
    const plain = weekText(entry, { results })
    try {
      await navigator.clipboard.writeText(plain)
      setCopied('text')
    } catch {
      setText(plain)
    }
  }

  async function copyImage() {
    reset()
    const blob = weekImage(entry, { results })
    try {
      // Safari needs the promise itself, inside the click
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setCopied('image')
    } catch {
      try {
        setPicture(URL.createObjectURL(await blob))
      } catch (err) {
        console.error(err)
        setError("We couldn't make the picture. Try copying the text instead.")
      }
    }
  }

  return (
    <div className="copy-week">
      <button type="button" className="outline" onClick={copyText}>
        {copied === 'text' ? 'Copied' : textLabel}
      </button>
      {image && (
        <button type="button" className="outline" onClick={copyImage}>
          {copied === 'image' ? 'Copied' : 'Copy as image'}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {text && (
        <div className="copy-fallback">
          <p>Your browser blocked copying. Select the text below instead.</p>
          <pre>{text}</pre>
        </div>
      )}
      {picture && (
        <div className="copy-fallback">
          <p>Your browser blocked copying. Right-click the picture, or press and hold, to copy or save it.</p>
          <img src={picture} alt={`${entry.title}, as a picture`} />
        </div>
      )}
    </div>
  )
}
