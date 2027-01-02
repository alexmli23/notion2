import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { invitePath, savedInvite } from '../lib/invites'
import { getStartPath } from '../lib/onboarding'
import AuthPage from './AuthPage'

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
    <AuthPage about title="Trellis" lead="Structure for your goals.">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          logIn()
        }}
      >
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

        <div>
          <div className="label-row">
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
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit">Log in</button>
      </form>

      <p className="box-foot">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthPage>
  )
}
