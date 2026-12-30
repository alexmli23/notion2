import { useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, useOnboarding, type Profile } from '../lib/onboarding'
import OnboardingLayout from './OnboardingLayout'

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024

export default function ProfileSetup() {
  const navigate = useNavigate()
  const { profile, saveStep } = useOnboarding()
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState(profile.avatar_url ?? '')
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [location, setLocation] = useState(profile.location ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_BYTES) {
      setError('Choose a JPG, PNG or WebP photo under 5 MB.')
      return
    }
    setError('')
    setPhoto(file)
    setPreview(URL.createObjectURL(file))
  }

  async function goNext(changes?: Partial<Profile>) {
    const message = await saveStep(4, changes)
    if (message) setError(message)
    else navigate(STEP_PATHS[4])
  }

  async function skip() {
    setSaving(true)
    await goNext()
    setSaving(false)
  }

  async function save() {
    setError('')
    setSaving(true)

    let avatarUrl = profile.avatar_url
    if (photo) {
      const path = `${profile.id}/avatar`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, photo, { upsert: true })
      if (uploadError) {
        setError(`We couldn't upload your photo. ${uploadError.message}`)
        setSaving(false)
        return
      }
      // The version stops browsers from showing an older photo
      const { publicUrl } = supabase.storage.from('avatars').getPublicUrl(path).data
      avatarUrl = `${publicUrl}?v=${Date.now()}`
    }

    await goNext({
      avatar_url: avatarUrl,
      display_name: displayName.trim() || profile.username,
      bio: bio.trim() || null,
      location: location.trim() || null,
    })
    setSaving(false)
  }

  return (
    <OnboardingLayout step={3} title="Set up your profile">
      <p className="onboarding-text muted-text">This is what friends see next to your weeks.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <div className="onboarding-photo">
          {preview ? <img src={preview} alt="Your photo" /> : <span aria-hidden="true" />}
          <div>
            <label htmlFor="photo">Photo (optional)</label>
            <input id="photo" type="file" accept={PHOTO_TYPES.join(',')} onChange={choosePhoto} />
          </div>
        </div>

        <div className="onboarding-field">
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            autoComplete="name"
            maxLength={50}
            placeholder={profile.username}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>

        <div className="onboarding-field">
          <label htmlFor="bio">What you're up to (optional)</label>
          <input id="bio" maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>

        <div className="onboarding-field">
          <label htmlFor="location">Where you are (optional)</label>
          <input
            id="location"
            maxLength={80}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        {error && <p className="onboarding-error" role="alert">{error}</p>}

        <div className="onboarding-actions">
          <button type="button" className="secondary" onClick={() => navigate(STEP_PATHS[2])}>
            Back
          </button>
          <div className="onboarding-next">
            <button type="button" className="secondary" disabled={saving} onClick={skip}>
              Skip
            </button>
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Continue'}</button>
          </div>
        </div>
      </form>
    </OnboardingLayout>
  )
}