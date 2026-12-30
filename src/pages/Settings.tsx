import { useEffect, useState, type ChangeEvent } from 'react'
import { Navigate, useOutletContext } from 'react-router'
import { supabase } from '../lib/supabase'
import { nameOf, type Person } from '../lib/entries'
import type { LayoutContext } from '../lib/layout'
import { STEP_PATHS } from '../lib/onboarding'
import { PHOTO_TYPES, photoProblem, uploadPhoto } from '../lib/photo'
import { USERNAME_PATTERN, useAvailability } from '../lib/username'
import './Home.css'
import './Entry.css'

const MIN_PASSWORD = 8

type Account = Person & { id: string; email: string }
type Note = { kind: '' | 'good' | 'bad'; text: string }
type SectionProps = { account: Account; onChange: (change: Partial<Account>) => void }

const NO_NOTE: Note = { kind: '', text: '' }
const good = (text: string): Note => ({ kind: 'good', text })
const bad = (text: string): Note => ({ kind: 'bad', text })

async function loadAccount(): Promise<Account | string> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return '/login'
  const { user } = auth.session
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, onboarding_step')
    .eq('id', user.id)
    .maybeSingle()
  if (error) throw error
  if (!data) return '/login'
  if (STEP_PATHS[data.onboarding_step]) return STEP_PATHS[data.onboarding_step]
  return {
    id: data.id,
    email: user.email ?? '',
    username: data.username,
    display_name: data.display_name,
    avatar_url: data.avatar_url,
  }
}

function NoteLine({ note }: { note: Note }) {
  return <p className={`settings-note ${note.kind}`} role="status">{note.text}</p>
}

function PhotoSection({ account, onChange }: SectionProps) {
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState(NO_NOTE)
  const [saving, setSaving] = useState(false)

  useEffect(() => () => URL.revokeObjectURL(preview), [preview])

  function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same photo can be picked again
    if (!file) return
    const problem = photoProblem(file)
    if (problem) return setNote(bad(problem))
    setNote(NO_NOTE)
    setPhoto(file)
    setPreview(URL.createObjectURL(file))
  }

  function clear() {
    setPhoto(null)
    setPreview('')
  }

  async function save() {
    if (!photo) return
    setSaving(true)
    setNote(NO_NOTE)
    try {
      const avatar_url = await uploadPhoto(account.id, photo)
      const { error } = await supabase.from('profiles').update({ avatar_url }).eq('id', account.id)
      if (error) throw error
      onChange({ avatar_url })
      clear()
      setNote(good('Photo updated.'))
    } catch (err) {
      console.error(err)
      setNote(bad("We couldn't save your photo. Try again."))
    }
    setSaving(false)
  }

  const shown = preview || account.avatar_url
  return (
    <section className="card">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <h2>Profile picture</h2>
        <div className="settings-photo">
          {shown
            ? <img src={shown} alt={preview ? 'Your new photo' : 'Your photo'} />
            : <span aria-hidden="true">{nameOf(account)[0].toUpperCase()}</span>}
          <label className="outline file-button">
            Choose a photo
            <input type="file" accept={PHOTO_TYPES.join(',')} disabled={saving} onChange={choose} />
          </label>
          {photo && (
            <>
              <button type="submit" className="accept" disabled={saving}>
                {saving ? 'Saving…' : 'Save photo'}
              </button>
              <button type="button" className="link-button" disabled={saving} onClick={clear}>
                Cancel
              </button>
            </>
          )}
        </div>
        <NoteLine note={note.text ? note : { kind: '', text: 'JPG, PNG or WebP, under 5 MB.' }} />
      </form>
    </section>
  )
}

function UsernameSection({ account, onChange }: SectionProps) {
  const [username, setUsername] = useState(account.username)
  const { availability, setAvailability } = useAvailability(username)
  const [note, setNote] = useState(NO_NOTE)
  const [saving, setSaving] = useState(false)

  const changed = username !== account.username
  const valid = USERNAME_PATTERN.test(username)

  let hint: Note = { kind: '', text: 'How friends find you. Letters, numbers and dots.' }
  if (changed && !valid) hint = bad('Use 3–20 letters, numbers or dots.')
  else if (changed && availability === 'taken') hint = bad('That username is taken.')
  else if (changed && availability === 'available') hint = good('Available.')
  else if (changed && availability === 'unknown') hint = bad("Couldn't check this username.")
  else if (changed) hint = { kind: '', text: 'Checking…' }

  async function save() {
    setSaving(true)
    setNote(NO_NOTE)
    const { error } = await supabase.from('profiles').update({ username }).eq('id', account.id)
    setSaving(false)
    if (error?.code === '23505') {
      setAvailability('taken') // someone claimed it since the check
    } else if (error) {
      console.error(error)
      setNote(bad("We couldn't change your username. Try again."))
    } else {
      onChange({ username })
      setNote(good('Username changed. Share your new invite link, since the old one stopped working.'))
    }
  }

  return (
    <section className="card">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving && changed && valid && availability !== 'taken') save()
        }}
      >
        <h2>Username</h2>
        <label>
          Username
          <input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value.toLowerCase())
              setNote(NO_NOTE)
            }}
          />
        </label>
        <NoteLine note={note.text ? note : hint} />
        <button
          type="submit"
          className="accept"
          disabled={saving || !changed || !valid || availability === 'taken'}
        >
          {saving ? 'Saving…' : 'Change username'}
        </button>
      </form>
    </section>
  )
}

function PasswordSection({ account }: { account: Account }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [note, setNote] = useState(NO_NOTE)
  const [saving, setSaving] = useState(false)

  async function change(): Promise<Note> {
    if (!current) return bad('Enter your current password.')
    if (next.length < MIN_PASSWORD) return bad(`Use at least ${MIN_PASSWORD} characters.`)
    if (next !== repeat) return bad("The new passwords don't match.")
    if (next === current) return bad('Choose a password different from your current one.')

    // Logging in again proves it's you, not someone at an unlocked screen
    const { error: wrong } = await supabase.auth.signInWithPassword({
      email: account.email,
      password: current,
    })
    if (wrong) {
      return bad(
        wrong.code === 'invalid_credentials' ? "Your current password isn't right." : wrong.message,
      )
    }
    const { error } = await supabase.auth.updateUser({
      password: next,
      current_password: current,
    })
    if (error) return bad(error.message)
    setCurrent('')
    setNext('')
    setRepeat('')
    return good('Password changed.')
  }

  async function save() {
    setSaving(true)
    setNote(NO_NOTE)
    try {
      setNote(await change())
    } catch (err) {
      console.error(err)
      setNote(bad("We couldn't change your password. Try again."))
    }
    setSaving(false)
  }

  return (
    <section className="card">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <h2>Password</h2>
        {/* Tells password managers which account this is */}
        <input type="email" autoComplete="username" value={account.email} readOnly hidden />
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <label>
          New password again
          <input
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </label>
        <NoteLine
          note={note.text ? note : { kind: '', text: `At least ${MIN_PASSWORD} characters.` }}
        />
        <button type="submit" className="accept" disabled={saving}>
          {saving ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </section>
  )
}

export default function Settings() {
  const { refreshMenu } = useOutletContext<LayoutContext>()
  const [account, setAccount] = useState<Account | null>(null)
  const [redirect, setRedirect] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let stale = false
    loadAccount()
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setRedirect(result)
        else setAccount(result)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setFailed(true)
      })
    return () => {
      stale = true
    }
  }, [])

  function change(changes: Partial<Account>) {
    setAccount((a) => a && { ...a, ...changes })
    refreshMenu()
  }

  if (redirect) return <Navigate to={redirect} replace />

  return (
    <main className="home entry-page settings">
      <h1 className="settings-title">Settings</h1>
      {failed && (
        <p className="entry-error" role="alert">We couldn't load this page. Refresh to try again.</p>
      )}
      {account && (
        <>
          <PhotoSection account={account} onChange={change} />
          <UsernameSection account={account} onChange={change} />
          <PasswordSection account={account} />
        </>
      )}
    </main>
  )
}
