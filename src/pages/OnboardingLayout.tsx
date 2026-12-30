import type { ReactNode } from 'react'
import './Onboarding.css'

const TOTAL_STEPS = 5

type Props = {
  step: number
  title: string
  children: ReactNode
}

export default function OnboardingLayout({ step, title, children }: Props) {
  return (
    <div className="onboarding">
      <header className="onboarding-header">
        <span className="onboarding-logo">Trellis</span>
        <div className="onboarding-progress">
          <div className="onboarding-segments" aria-hidden="true">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span key={i} className={i < step ? 'done' : undefined} />
            ))}
          </div>
          <span>{step} of {TOTAL_STEPS}</span>
        </div>
      </header>

      <main className={`onboarding-card ${step === 1 ? 'plain' : ''}`}>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  )
}