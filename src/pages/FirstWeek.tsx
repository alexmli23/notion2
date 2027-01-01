import { useState } from 'react'
import { useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { SECTIONS } from '../lib/entries'
import { answerInvite, forgetInvite, savedInvite } from '../lib/invites'
import { STEP_PATHS, dayOfWeek, todayIn, useOnboarding } from '../lib/onboarding'
import OnboardingLayout from './OnboardingLayout'

type SectionId = (typeof SECTIONS)[number]['id']

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Asks the person who sent the invite to be friends. Never blocks someone from finishing:
// if it fails, the last step offers the link again.
async function requestInviter(ownId: string): Promise<{ inviter: string; sent: boolean } | null> {
  const { data } = await supabase.auth.getUser()
  // The account remembers the invite too, for when the email link opens in another browser
  const inviter = savedInvite() || String(data.user?.user_metadata.invited_by ?? '')
  if (!inviter) return null
  try {
    const state = await answerInvite(ownId, inviter)
    forgetInvite()
    return state === 'sent' || state === 'friends' ? { inviter, sent: true } : null
  } catch (err) {
    console.error(err)
    return { inviter, sent: false }
  }
}

export default function FirstWeek() {
  const navigate = useNavigate()
  const { profile } = useOnboarding()
  const [title, setTitle] = useState('')
  const [goals, setGoals] = useState<Record<SectionId, string[]>>({
    pursuits: [''],
    foundation: [''],
    side_quests: [''],
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const day = dayOfWeek(todayIn(profile.time_zone))
  const daysLeft = 7 - day // counts today
  const context =
    day === 0
      ? "It's Sunday, so you have the full week."
      : `It's ${DAYS[day]}, so this is a partial week with ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left, including today. Keep it light; a few goals is plenty.`

  const editGoal = (section: SectionId, index: number, text: string) =>
    setGoals((g) => ({ ...g, [section]: g[section].map((old, i) => (i === index ? text : old)) }))

  const addGoal = (section: SectionId) =>
    setGoals((g) => ({ ...g, [section]: [...g[section], ''] }))

  async function save() {
    setError('')
    const filled = SECTIONS.flatMap(({ id }) =>
      goals[id].filter((text) => text.trim()).map((text) => ({ section: id, text: text.trim() })),
    )
    if (filled.length === 0) {
      setError('Add at least one goal.')
      return
    }

    setSaving(true)
    const { error: saveError } = await supabase.rpc('save_first_week', {
      week_title: title,
      week_goals: filled,
    })
    if (saveError) {
      setError(saveError.message)
      setSaving(false)
      return
    }
    const invite = await requestInviter(profile.id)
    navigate('/onboarding/invite', { replace: true, state: invite })
  }

  return (
    <OnboardingLayout step={4} title="Plan your first week">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <p className="onboarding-text week-context">{context}</p>

        <div className="onboarding-field">
          <label htmlFor="week-name">Week name (optional)</label>
          <input
            id="week-name"
            spellCheck={false}
            maxLength={80}
            placeholder="e.g. Fresh start"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {SECTIONS.map((section) => (
          <fieldset key={section.id} className={`week-section ${section.id}`}>
            <legend>{section.name}</legend>
            {goals[section.id].map((text, i) => (
              <div key={i} className="onboarding-field">
                <input
                  aria-label={`${section.name} goal ${i + 1}`}
                  autoFocus={i > 0}
                  placeholder={section.example}
                  maxLength={200}
                  value={text}
                  onChange={(e) => editGoal(section.id, i, e.target.value)}
                  onKeyDown={(e) => {
                    // Enter adds another goal instead of saving the week early
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                    e.preventDefault()
                    if (text.trim()) addGoal(section.id)
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              className="text-button add-goal"
              title="Add a goal"
              aria-label={`Add a ${section.name} goal`}
              onClick={() => addGoal(section.id)}
            >
              +
            </button>
          </fieldset>
        ))}

        {error && <p className="onboarding-error" role="alert">{error}</p>}

        <div className="onboarding-actions">
          <button type="button" className="secondary" onClick={() => navigate(STEP_PATHS[4])}>
            Back
          </button>
          <div className="onboarding-next">
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save my week'}</button>
          </div>
        </div>
      </form>
    </OnboardingLayout>
  )
}