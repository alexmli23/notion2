import { useState } from 'react'
import { useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, dayOfWeek, todayIn, useOnboarding } from '../lib/onboarding'
import { INVITE_KEY } from './Invite'
import OnboardingLayout from './OnboardingLayout'

const SECTIONS = [
  { id: 'pursuits', name: 'Pursuits' },
  { id: 'foundation', name: 'Foundation' },
  { id: 'side_quests', name: 'Side Quests' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Sends the inviter a friend request. Never blocks someone from finishing.
async function requestInviter(ownId: string) {
  const inviter = localStorage.getItem(INVITE_KEY)
  if (!inviter) return
  localStorage.removeItem(INVITE_KEY)
  const { data } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', inviter)
    .maybeSingle()
  if (data && data.id !== ownId) {
    const { error } = await supabase.from('friendships').insert({ addressee_id: data.id })
    if (error) console.error(error)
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
      : `It's ${DAYS[day]}, so this is a partial week with ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left, including today.`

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
    await requestInviter(profile.id)
    navigate('/', { replace: true })
  }

  return (
    <OnboardingLayout step={5} title="Plan your first week">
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
            maxLength={80}
            placeholder="Week 1"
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
            <button type="button" className="text-button" onClick={() => addGoal(section.id)}>
              + Add goal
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