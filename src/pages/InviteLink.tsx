import { useState } from 'react'
import { invitePath } from '../lib/invites'

export default function InviteLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false)
  const link = window.location.origin + invitePath(username)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false) // the link is on screen, so it can still be copied by hand
    }
  }

  return (
    <div className="invite">
      <span className="muted">{link}</span>
      <button type="button" className="outline" onClick={copy}>
        {copied ? 'Copied' : 'Copy invite link'}
      </button>
    </div>
  )
}
