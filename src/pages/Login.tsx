import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { invitePath, savedInvite } from '../lib/invites'
import { getStartPath } from '../lib/onboarding'
import ThemeToggle from './ThemeToggle'
import './Login.css'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function logIn() {
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) {
      setError(error.message)
      return
    }
    const start = await getStartPath(data.user.id)
    const inviter = savedInvite()
    navigate(start === '/' && inviter ? invitePath(inviter) : start)
  }

  return (
    <main className="login">
      <ThemeToggle />
      <div className="login-side">
        <p className="login-brand"><strong>Trellis</strong>Structure for your growth.</p>
        <h2>Set the week. Show up. Look back.</h2>
        <p>
          Plan a few goals each week, check them off, and reflect on what's working, alongside the
          friends you want to grow with.
        </p>
      </div>
      <div className="login-content">
        <h1>Welcome back</h1>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            logIn()
          }}
        >
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="login-row">
            <label htmlFor="password">Password</label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit">Log in</button>
        </form>

        <p className="login-footer">
          New here? <Link to="/signup">Create an account</Link> ·{' '}
          <Link to="/about">How it works</Link>
        </p>
      </div>
    </main>
  )
}