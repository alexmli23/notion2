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
      <div className="login-content">
        <p className="login-brand">Trellis</p>
        <h1>Set the week. Show up. Look back.</h1>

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
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </main>
  )
}