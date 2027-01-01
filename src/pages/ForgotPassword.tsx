import { useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import AuthPage from './AuthPage'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    setError('')
    const address = email.trim()
    if (!address.includes('@')) return setError('Enter your email.')
    setSending(true)
    const { error: failed } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setSending(false)
    if (failed?.status === 429) setError('Too many emails were sent. Wait a while, then try again.')
    else if (failed) setError(failed.message)
    else setSentTo(address)
  }

  return (
    <AuthPage title={sentTo ? 'Check your email' : 'Forgot your password?'}>
      {sentTo ? (
        // Doesn't say whether the account exists, so nobody can use this to find out
        <p className="box-note" role="status">
          If <strong>{sentTo}</strong> has an account, a link to set a new password is on its way.
          Check your spam folder if you don't see it.
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!sending) send()
          }}
        >
          <p className="box-note">Enter your email and we'll send you a link to set a new one.</p>
          <div>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send link'}
          </button>
        </form>
      )}

      <p className="box-foot">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthPage>
  )
}
