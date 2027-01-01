import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { getStartPath } from '../lib/onboarding'
import { doneResetting, isResetting } from '../lib/recovery'
import AuthPage from './AuthPage'

const MIN_PASSWORD = 8

// Where the link in the password reset email lands. The link itself logs you in.
export default function ResetPassword() {
  const navigate = useNavigate()
  const [account, setAccount] = useState<{ id: string; email: string } | null>(null)
  const [checked, setChecked] = useState(false)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let stale = false
    supabase.auth.getSession().then(({ data }) => {
      if (stale) return
      // Being logged in isn't enough: without the email link, Settings asks for the old password
      if (data.session && isResetting()) {
        setAccount({ id: data.session.user.id, email: data.session.user.email ?? '' })
      }
      setChecked(true)
    })
    return () => {
      stale = true
    }
  }, [])

  async function save(userId: string) {
    setError('')
    if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`)
    if (password !== repeat) return setError("The passwords don't match.")
    setSaving(true)
    const { error: failed } = await supabase.auth.updateUser({ password })
    if (failed) {
      setSaving(false)
      return setError(failed.message)
    }
    doneResetting()
    // Anyone still logged in with the old password is logged out
    await supabase.auth.signOut({ scope: 'others' })
    navigate(await getStartPath(userId), { replace: true })
  }

  if (!checked) return null

  return (
    <AuthPage title={account ? 'Set a new password' : "This link doesn't work anymore"}>
      {account ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!saving) save(account.id)
          }}
        >
          {/* Tells password managers which account this is */}
          <input type="email" autoComplete="username" value={account.email} readOnly hidden />
          <div>
            <label htmlFor="password">New password</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="repeat">New password again</label>
            <input
              id="repeat"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save password'}
          </button>
        </form>
      ) : (
        <>
          <p className="box-note">Reset links work once and expire. You can get a new one.</p>
          <p className="box-foot">
            <Link to="/forgot-password">Send a new link</Link>
          </p>
        </>
      )}
    </AuthPage>
  )
}
