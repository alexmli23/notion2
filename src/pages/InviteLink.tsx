import { useState } from 'react'
import { invitePath } from '../lib/invites'

type Props = { username: string; hideLink?: boolean }

export default function InviteLink({ username, hideLink = false }: Props) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false) // shows the link, to copy by hand
  const link = window.location.origin + invitePath(username)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="invite">
      {(!hideLink || failed) && <span className="muted">{link}</span>}
      <button type="button" className={hideLink ? 'accept' : 'outline'} onClick={copy}>
        {copied ? 'Copied' : 'Copy invite link'}
      </button>
    </div>
  )
}
