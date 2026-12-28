import { useState } from 'react'
import { useNavigate } from 'react-router'
import { STEP_PATHS, useOnboarding } from '../lib/onboarding'
import OnboardingLayout from './OnboardingLayout'

const SECTIONS = [
  { id: 'pursuits', name: 'Pursuits', text: 'The big things you want to make progress on.' },
  { id: 'foundation', name: 'Foundation', text: 'The habits that keep you steady, like sleep and exercise.' },
  { id: 'side_quests', name: 'Side Quests', text: 'Small, fun things you do just because.' },
]

export default function HowItWorks() {
  const navigate = useNavigate()
  const { saveStep } = useOnboarding()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function next() {
    setSaving(true)
    const message = await saveStep(3)
    setSaving(false)
    if (message) setError(message)
    else navigate(STEP_PATHS[3])
  }

  return (
    <OnboardingLayout step={2} title="Here's how it works">
      <p className="onboarding-text">
        Every Sunday you set goals for the week, then look back on how the last one went.
      </p>

      <ul className="how-cards">
        {SECTIONS.map((section) => (
          <li key={section.id} className={`how-card ${section.id}`}>
            <h2>{section.name}</h2>
            <p>{section.text}</p>
          </li>
        ))}
      </ul>

      {error && <p className="onboarding-error" role="alert">{error}</p>}

      <div className="onboarding-actions">
        <div className="onboarding-next">
          <button type="button" disabled={saving} onClick={next}>Continue</button>
        </div>
      </div>
    </OnboardingLayout>
  )
}