import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router'
import { SECTIONS } from '../lib/entries'
import type { OnboardingContext } from '../lib/onboarding'
import Branch from './Branch'
import ChapterExamples from './ChapterExamples'
import ChapterStep from './ChapterStep'
import FriendsStep from './FriendsStep'
import TrellisArt from './TrellisArt'
import { ArrowIcon, CheckIcon, CrossIcon } from './icons'
import './Login.css'
import './Onboarding.css'

const STEPS = 5

const EXAMPLE_GOALS: Record<string, [string, string]> = {
  pursuits: ['Finish problem set 5', 'Two mock interviews'],
  foundation: ['Sleep 8+ hours', 'Run three times'],
  side_quests: ['Call grandma', 'Bake something new'],
}

function HowAWeekWorks() {
  return (
    <>
      <ul className="week-parts">
        <li>
          <div>
            <h2>Look back</h2>
            <p className="sub">Mark how last week’s goals went.</p>
          </div>
          <div>
            <p className="example-goal"><s>Finish problem set 5</s><i className="yes"><CheckIcon /></i><i><CrossIcon /></i></p>
            <p className="example-goal"><span>Sleep 8+ hours</span><i><CheckIcon /></i><i className="no"><CrossIcon /></i></p>
          </div>
        </li>
        <li>
          <div>
            <h2>Answer a prompt</h2>
            <p className="sub">Everyone gets the same question.</p>
          </div>
          <div>
            <p className="example-question">What do you want to protect this week?</p>
            <p>Dinner with my roommates. I keep skipping it to study.</p>
          </div>
        </li>
        <li>
          <div>
            <h2>Set new goals</h2>
            <p className="sub">Choose what matters for the week ahead.</p>
          </div>
          <div>
            <p className="example-goal"><b>Focus</b><span>Outline the history paper</span></p>
            <p className="example-goal"><b>Side Quests</b><span>Call grandma</span></p>
          </div>
        </li>
      </ul>
      <p className="walk-tip">
        <strong>Tip:</strong> Like any habit, it helps to find a routine, whether it’s Sunday night in
        bed or Monday morning at your favorite cafe.
      </p>
    </>
  )
}

const KindsOfGoals = () => (
  <div className="goal-kinds">
    {SECTIONS.map((section) => (
      <section key={section.id}>
        <h2>{section.name}</h2>
        <p>{section.short}</p>
        <ul>{EXAMPLE_GOALS[section.id].map((goal) => <li key={goal}>{goal}</li>)}</ul>
      </section>
    ))}
  </div>
)

// What someone sees right after creating an account. The step is in the address,
// so the browser's back button and refreshing work.
// As a replay, from the About page, there's nothing to fill in or save.
export default function Walkthrough({ replay = false }: { replay?: boolean }) {
  const navigate = useNavigate()
  const account = useOutletContext<OnboardingContext | null>() // not there in a replay
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  const asked = Number(params.get('step'))
  const step = Number.isInteger(asked) && asked >= 1 && asked <= STEPS ? asked : 1

  // Starts each step at the top, and has screen readers say which one it is
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [step])

  const go = (to: number) => navigate(`${replay ? '/about/walkthrough' : '/onboarding'}?step=${to}`)

  async function goHome() {
    if (!account) return
    setError('')
    setSaving(true)
    const { error: failed, invite } = await account.finish()
    if (failed) {
      setError(failed)
      setSaving(false)
    } else {
      navigate('/', { replace: true, state: { invite } })
    }
  }

  const title = (text: string, lead: ReactNode) => (
    <div>
      <h1 ref={heading} tabIndex={-1}>{text}</h1>
      <p className="lead">{lead}</p>
    </div>
  )
  const chapterTitle = title(
    'Set bigger goals with chapters',
    'A chapter is a stretch of time with its own longer-term goals. You decide when your chapters start and end.',
  )
  const back = step > 1 && (
    <button type="button" className="outline arrow back" aria-label="Back" onClick={() => go(step - 1)}>
      <ArrowIcon />
    </button>
  )

  return (
    <div className="boxed">
      <main className="box walk">
        <div className="walk-top">
          <Branch
            progress={{ name: '', week: step, weeks: STEPS }}
            lively={false}
            label={`Step ${step} of ${STEPS}`}
          />
          <span aria-hidden="true">{step} of {STEPS}</span>
          {replay && (
            <Link className="walk-close" to="/about" aria-label="Close" title="Close"><CrossIcon /></Link>
          )}
        </div>

        {step === 4 && !replay ? (
          <ChapterStep
            heading={chapterTitle}
            back={back}
            onNext={() => go(5)}
          />
        ) : (
          <div key={step} className="walk-step">
            <div className={`walk-body ${step === 1 ? 'centered' : ''}`}>
              {step === 1 && (
                <>
                  <TrellisArt />
                  {title(
                    'Welcome to Trellis',
                    <>
                      A trellis gives a growing plant something to climb. We hope this one supports
                      you <strong>as you climb toward your goals</strong>.
                    </>,
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  {title(
                    'How a week works',
                    'A new week starts every Sunday. Take about 15 minutes to do three things.',
                  )}
                  <HowAWeekWorks />
                </>
              )}
              {step === 3 && (
                <>
                  {title('Three kinds of goals', 'Every week has room for all three.')}
                  <KindsOfGoals />
                </>
              )}
              {step === 4 && (
                <>
                  {chapterTitle}
                  <div className="timelines"><ChapterExamples /></div>
                </>
              )}
              {step === 5 && (
                <>
                  {title(
                    'Share it with a few friends',
                    'It’s easier to follow through when someone is rooting for you.',
                  )}
                  <FriendsStep username={account?.profile.username} />
                </>
              )}
              {error && <p className="form-error" role="alert">{error}</p>}
            </div>

            <div className="walk-actions">
              {back}
              <span>
                {step < STEPS ? (
                  <button type="button" className="arrow" aria-label="Next" onClick={() => go(step + 1)}>
                    <ArrowIcon />
                  </button>
                ) : replay ? (
                  <button type="button" onClick={() => navigate('/about')}>Done</button>
                ) : (
                  <button type="button" disabled={saving} onClick={goHome}>
                    {saving ? 'Saving…' : 'Go to home'}
                  </button>
                )}
              </span>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
