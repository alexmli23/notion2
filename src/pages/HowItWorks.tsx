import { useState } from 'react'
import { useNavigate } from 'react-router'
import { SECTIONS } from '../lib/entries'
import { STEP_PATHS, useOnboarding } from '../lib/onboarding'
import OnboardingLayout from './OnboardingLayout'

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
        Once a week, you look back at last week's goals, answer one question, and set new goals. Every
        week, your goals are split three ways:
      </p>

      <ul className="how-cards">
        {SECTIONS.map((section) => (
          <li key={section.id} className={`how-card ${section.id}`}>
            <h2>{section.name}</h2>
            <p>{section.tip}</p>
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