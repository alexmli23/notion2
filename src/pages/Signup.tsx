import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { savedInvite } from '../lib/invites'
import OnboardingLayout from './OnboardingLayout'

const NEXT_STEP = '/onboarding/how-it-works'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[a-z0-9.]{3,20}$/ // keep in sync with the database check

type Field = 'email' | 'username' | 'password'
type Availability = 'available' | 'taken' | 'unknown'

async function checkUsername(name: string): Promise<Availability> {
  const { data, error } = await supabase.rpc('username_available', { name })
  if (error) return 'unknown'
  return data ? 'available' : 'taken'
}

export default function Signup() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [checked, setChecked] = useState<{ name: string; result: Availability } | null>(null)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  const usernameValid = USERNAME_PATTERN.test(username)
  const availability = checked?.name === username ? checked.result : null

  // Check availability once typing pauses, ignoring replies for older names
  useEffect(() => {
    if (!USERNAME_PATTERN.test(username)) return
    let stale = false
    const timer = setTimeout(async () => {
      const result = await checkUsername(username)
      if (!stale) setChecked({ name: username, result })
    }, 400)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [username])

  const errors: Record<Field, string> = {
    email: !EMAIL_PATTERN.test(email.trim())
      ? 'Enter a valid email address.'
      : email.trim() === registeredEmail
        ? 'This email already has an account. Log in instead.'
        : '',
    username: !usernameValid
      ? 'Use 3–20 letters, numbers or dots.'
      : availability === 'taken'
        ? 'That username is taken.'
        : '',
    password: password.length < 8 ? 'Use at least 8 characters.' : '',
  }

  const shown = (field: Field) =>
    touched[field] || (field === 'username' && availability === 'taken') ? errors[field] : ''

  const touch = (field: Field) => setTouched((t) => ({ ...t, [field]: true }))

  let usernameHint = 'How friends find you. Letters, numbers and dots.'
  if (usernameValid) {
    if (availability === null) usernameHint = 'Checking…'
    if (availability === 'available') usernameHint = 'Available.'
    if (availability === 'unknown') usernameHint = "Couldn't check this username."
  }

  async function createAccount() {
    setFormError('')
    setTouched({ email: true, username: true, password: true })

    const firstInvalid = (['email', 'username', 'password'] as const).find((f) => errors[f])
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus()
      return
    }

    setSubmitting(true)
    try {
      const result = await checkUsername(username)
      setChecked({ name: username, result })
      if (result === 'taken') return
      if (result === 'unknown') {
        setFormError("We couldn't check that username. Try again.")
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // The database trigger copies these onto the new profile row
          data: {
            username,
            invited_by: savedInvite() || undefined, // read by FirstWeek, not the trigger
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
          emailRedirectTo: window.location.origin + NEXT_STEP,
        },
      })

      // With email confirmation on, Supabase reports an existing email
      // as a user with no identities instead of an error
      const alreadyRegistered =
        error?.code === 'user_already_exists' ||
        error?.code === 'email_exists' ||
        (!error && data.user?.identities?.length === 0)

      if (alreadyRegistered) {
        setRegisteredEmail(email.trim())
      } else if (error) {
        // Someone may have claimed the username between the check and signup
        const recheck = await checkUsername(username)
        setChecked({ name: username, result: recheck })
        if (recheck !== 'taken') setFormError(error.message)
      } else if (data.session) {
        navigate(NEXT_STEP)
      } else {
        setEmailSent(true)
      }
    } catch (err) {
      console.error(err)
      setFormError('Something went wrong. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (emailSent) {
    return (
      <OnboardingLayout step={1} title="Check your email">
        <p className="onboarding-text" role="status">
          We sent a confirmation link to {email.trim()}. Open it to continue.
        </p>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout step={1} title="Create your account">
      <p className="onboarding-text muted-text">
        Takes about two minutes, and you'll plan your first week at the end.
      </p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!submitting) createAccount()
        }}
      >
        <div className="onboarding-field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => email && touch('email')}
            aria-invalid={Boolean(shown('email'))}
            aria-describedby="email-note"
          />
          <p id="email-note" className={shown('email') && 'error'} aria-live="polite">
            {shown('email')}
          </p>
        </div>

        <div className="onboarding-field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            onBlur={() => username && touch('username')}
            aria-invalid={Boolean(shown('username'))}
            aria-describedby="username-note"
          />
          <p id="username-note" className={shown('username') && 'error'} aria-live="polite">
            {shown('username') || usernameHint}
          </p>
        </div>

        <div className="onboarding-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => password && touch('password')}
            aria-invalid={Boolean(shown('password'))}
            aria-describedby="password-note"
          />
          <p id="password-note" className={shown('password') && 'error'} aria-live="polite">
            {shown('password') || 'At least 8 characters.'}
          </p>
        </div>

        {formError && <p className="onboarding-error" role="alert">{formError}</p>}

        <div className="onboarding-actions">
          <p>Have an account? <Link to="/login">Log in</Link></p>
          <button type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create account'}
          </button>
        </div>
      </form>
    </OnboardingLayout>
  )
}