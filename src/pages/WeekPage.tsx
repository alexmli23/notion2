import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { ENTRY_COLUMNS, SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { STEP_PATHS, canPlanNext, nextSunday, toSaturday, toSunday, todayIn } from '../lib/onboarding'
import { clearWeekDrafts, loadWeekDraft, saveWeekDraft, weekDraftKey } from '../lib/weekDraft'
import { useFoldedSteps } from '../lib/foldedSteps'
import { onRowKeyDown, pressRowKey, type Focus, type RowKey } from '../lib/outline'
import { formatDate, weekLabel, weeksBetween } from '../lib/weeks'
import GrowText from './GrowText'
import InfoTip from './InfoTip'
import MarkButtons from './MarkButtons'
import RateFooter from './RateFooter'
import StepsToggle from './StepsToggle'
import './Home.css'
import './Entry.css'
import './Week.css'

type Chapter = { name: string; start_date: string; end_date: string }
type WeekData = {
  userId: string
  thisSunday: string
  sunday: string // the week being planned
  early: boolean // it's next week, and this one isn't over
  postedId: string | null // that week's entry, if it's already posted
  last: Entry | null
  reflection: string
  question: string | null
  chapter: Chapter | null
}

type Mark = { completed: boolean | null; note: string }
type PlanStep = { id: string; text: string }
type PlanGoal = { id: string; text: string; steps: PlanStep[] }
type Draft = {
  step: 1 | 2 | 3
  marks: Record<string, Mark>
  reflection: string
  answer: string
  title: string
  plan: Record<string, PlanGoal[]>
}
type StepProps = { data: WeekData; draft: Draft; edit: (change: Partial<Draft>) => void }

const UNMARKED: Mark = { completed: null, note: '' }
const STEPS = ['Review', 'Prompt', 'Plan'] as const
const newStep = (from?: PlanGoal): PlanStep => ({ id: crypto.randomUUID(), text: from?.text ?? '' })
const newGoal = (from?: PlanStep): PlanGoal => ({
  id: crypto.randomUUID(),
  text: from?.text ?? '',
  steps: [],
})

/** Gives each row an id. Drafts saved before January 2027 called it a key. */
const withIds = (plan: Draft['plan']): Draft['plan'] => {
  const fix = <T extends { id: string }>(row: T & { key?: string }) => ({
    ...row,
    id: row.id ?? row.key ?? crypto.randomUUID(),
  })
  return Object.fromEntries(
    Object.entries(plan).map(([section, goals]) => [
      section,
      goals.map((goal) => ({ ...fix(goal), steps: goal.steps.map(fix) })),
    ]),
  )
}

async function loadWeek(wantsNext: boolean): Promise<WeekData | string> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return '/login'
  const userId = auth.session.user.id

  const { data: me, error: profileError } = await supabase
    .from('profiles')
    .select('time_zone, onboarding_step')
    .eq('id', userId)
    .maybeSingle()
  if (profileError) throw profileError
  if (!me) return '/login'
  if (STEP_PATHS[me.onboarding_step]) return STEP_PATHS[me.onboarding_step]

  const today = todayIn(me.time_zone)
  const thisSunday = toSunday(today)
  const entryFor = (week: string) =>
    supabase
      .from('entries')
      .select('id')
      .eq('user_id', userId)
      .eq('week_start', week)
      .maybeSingle()

  // Next week only opens once this one is posted
  let early = false
  if (wantsNext && canPlanNext(today)) {
    const { data, error } = await entryFor(thisSunday)
    if (error) throw error
    early = data !== null
  }
  const sunday = early ? nextSunday(today) : thisSunday

  const [current, last, prompt, chapter] = await Promise.all([
    entryFor(sunday),
    supabase
      .from('entries')
      .select(ENTRY_COLUMNS)
      .eq('user_id', userId)
      .not('posted_at', 'is', null)
      .lt('week_start', sunday)
      .order('week_start', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('prompts').select('question').eq('week_start', sunday).maybeSingle(),
    supabase
      .from('chapters')
      .select('name, start_date, end_date')
      .eq('user_id', userId)
      .lte('start_date', toSaturday(sunday))
      .gte('end_date', sunday)
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const failed = current.error || last.error || prompt.error || chapter.error
  if (failed) throw failed

  const lastEntry = last.data as unknown as Entry | null
  let reflection = ''
  if (lastEntry) {
    const { data, error } = await supabase
      .from('entry_reflections')
      .select('text')
      .eq('entry_id', lastEntry.id)
      .maybeSingle()
    if (error) throw error
    reflection = data?.text ?? ''
  }

  return {
    userId,
    thisSunday,
    sunday,
    early,
    postedId: current.data?.id ?? null,
    last: lastEntry,
    reflection,
    question: prompt.data?.question ?? null,
    chapter: chapter.data,
  }
}

/** Someone's first week has nothing to review, and some weeks have no prompt to answer. */
const firstStep = (data: WeekData): Draft['step'] => (data.last ? 1 : data.question ? 2 : 3)

const draftKey = (data: WeekData) => weekDraftKey(data.userId, data.sunday)

/** What's already saved about last week. */
const savedReview = (data: WeekData): Pick<Draft, 'marks' | 'reflection'> => ({
  marks: Object.fromEntries(
    (data.last?.goals ?? []).map((g) => [
      g.id,
      { completed: g.result?.completed ?? null, note: g.note?.text ?? '' },
    ]),
  ),
  reflection: data.reflection,
})

function startingDraft(data: WeekData): Draft {
  const review = savedReview(data)
  const fresh: Draft = {
    step: firstStep(data),
    ...review,
    answer: '',
    title: '',
    plan: {
      pursuits: [newGoal()],
      foundation: [newGoal()],
      side_quests: [newGoal()],
    },
  }
  const saved = loadWeekDraft(draftKey(data))
  if (!saved) return fresh

  // Last week may have been edited elsewhere since, so only what was changed in the draft wins
  const { base, ...draft } = saved as Draft & { base?: typeof review }
  const marks = { ...review.marks }
  for (const id of Object.keys(marks)) {
    const mine = draft.marks?.[id]
    const before = base?.marks[id]
    if (!mine) continue
    marks[id] = {
      completed: mine.completed === before?.completed ? marks[id].completed : mine.completed,
      note: mine.note === before?.note ? marks[id].note : mine.note,
    }
  }
  const reflection = draft.reflection === base?.reflection ? review.reflection : draft.reflection
  return {
    ...fresh,
    ...draft,
    step: Math.max(draft.step ?? 1, fresh.step) as Draft['step'],
    plan: withIds(draft.plan ?? fresh.plan),
    marks,
    reflection,
  }
}

function Review({ data, draft, edit }: StepProps) {
  const [open, setOpen] = useState<Record<string, boolean>>({}) // expanded notes
  const { isFolded, fold } = useFoldedSteps()
  const { last } = data
  if (!last) return null // the first week starts at the prompt

  const markOf = (id: string) => draft.marks[id] ?? UNMARKED
  const setMark = (id: string, change: Partial<Mark>) =>
    edit({ marks: { ...draft.marks, [id]: { ...markOf(id), ...change } } })
  const toggle = (key: string) => setOpen((o) => ({ ...o, [key]: !o[key] }))

  return (
    <div className="entry-grid">
      <section className="card">
        <div className="card-head">
          <h2>{data.early ? <>How is “{last.title}” going?</> : <>How did “{last.title}” go?</>}</h2>
          <span>
            {data.early
              ? 'Mark what you can · you can mark the rest later'
              : 'Mark each goal ✓ or ✕ · add a note if it helps'}
          </span>
        </div>

        {SECTIONS.map((section) => {
          const goals = goalsIn(last, section.id)
          if (goals.length === 0) return null
          return (
            <div key={section.id} className="goal-group">
              <div className="goal-group-head">
                <h3 className="section-label">
                  {section.name} <InfoTip about={section.name} text={section.tip} />
                </h3>
                <span>{goals.filter((g) => markOf(g.id).completed).length}/{goals.length}</span>
              </div>

              {goals.map((goal) => {
                const { completed, note } = markOf(goal.id)
                const steps = stepsOf(last, goal.id)
                const showSteps = steps.length > 0 && !isFolded(goal.id)
                const noteKey = `note:${goal.id}`
                return (
                  <div key={goal.id}>
                    <div className={`goal review-goal`}>
                      <span className="review-text">{goal.text}</span>
                      {steps.length > 0 && (
                        <StepsToggle
                          about={goal.text}
                          done={steps.filter((s) => markOf(s.id).completed).length}
                          total={steps.length}
                          open={showSteps}
                          onToggle={() => fold(goal.id, showSteps)}
                        />
                      )}
                      <button
                        type="button"
                        className={`note-button push ${note.trim() ? 'has-note' : ''}`}
                        aria-expanded={Boolean(open[noteKey])}
                        aria-label={`Note on ${goal.text}`}
                        onClick={() => toggle(noteKey)}
                      >
                        ✎
                      </button>
                      <MarkButtons
                        about={goal.text}
                        completed={completed}
                        onChange={(value) => setMark(goal.id, { completed: value })}
                      />
                    </div>

                    {open[noteKey] && (
                      <textarea
                        className="goal-note-input"
                        autoFocus
                        rows={2}
                        maxLength={500}
                        aria-label={`Note on ${goal.text}`}
                        placeholder={
                          completed === null
                            ? 'Add a note on this goal'
                            : completed
                              ? 'What made this work?'
                              : 'What got in the way?'
                        }
                        value={note}
                        onChange={(e) => setMark(goal.id, { note: e.target.value })}
                      />
                    )}

                    {showSteps && (
                      <ul className="steps">
                        {steps.map((step) => {
                          const checked = markOf(step.id).completed === true
                          return (
                            <li key={step.id}>
                              <label className="step">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => setMark(step.id, { completed: e.target.checked })}
                                />
                                {checked ? <s>{step.text}</s> : <span>{step.text}</span>}
                              </label>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}

        <RateFooter
          over={!data.early}
          results={last.goals.filter((g) => !g.parent_id).map((g) => markOf(g.id).completed)}
        />
      </section>

      <section className="card">
        <h2>
          <label htmlFor="week-reflection">Week reflection</label>{' '}
          <InfoTip about="the reflection" text="A few honest sentences." />
        </h2>
        <p className="week-question">
          {data.early
            ? "How are your goals going? What's working, what's not, and what have you learned this week?"
            : "How did you do on your goals? What's working, what's not, and what did you learn over the last week?"}
        </p>
        <textarea
          id="week-reflection"
          rows={14}
          maxLength={5000}
          placeholder="Start writing..."
          value={draft.reflection}
          onChange={(e) => edit({ reflection: e.target.value })}
        />
        <div className="step-footer">
          <span>1 / 3</span>
          <button type="button" className="accept" onClick={() => edit({ step: 2 })}>Next →</button>
        </div>
      </section>
    </div>
  )
}

function Prompt({ data, draft, edit }: StepProps) {
  return (
    <section className="card week-single">
      <div className="prompt-top">
        <h2 className="section-label">Weekly prompt</h2>
      </div>
      {data.question ? (
        <>
          <p className="big-question" id="prompt-question">{data.question}</p>
          <textarea
            rows={9}
            maxLength={2000}
            aria-labelledby="prompt-question"
            placeholder="Start writing..."
            value={draft.answer}
            onChange={(e) => edit({ answer: e.target.value })}
          />
        </>
      ) : (
        <p className="muted">There's no prompt this week. You can go straight to your plan.</p>
      )}
      <div className="step-footer">
        {data.last ? (
          <button type="button" className="outline" onClick={() => edit({ step: 1 })}>← Back</button>
        ) : (
          <Link className="outline" to="/">← Back</Link>
        )}
        <span>{data.last ? '2 / 3' : '1 / 2'}</span>
        <button type="button" className="accept" onClick={() => edit({ step: 3 })}>Next →</button>
      </div>
    </section>
  )
}

function Plan({ data, draft, edit, error, saving, onDone }: StepProps & {
  error: string
  saving: boolean
  onDone: () => void
}) {
  const [focus, setFocus] = useState<Focus>({ id: '' }) // the row to put the cursor in
  const isFirst = !data.last
  const hasPrompt = firstStep(data) < 3

  const setGoals = (section: string, goals: PlanGoal[]) =>
    edit({ plan: { ...draft.plan, [section]: goals } })

  return (
    <div className="plan">
      <div className="plan-top">
        <section className="card">
          <h2><label htmlFor="week-title">Name your week</label></h2>
          <input
            id="week-title"
            className="week-title"
            spellCheck={false}
            maxLength={40}
            placeholder="e.g. Lock in"
            value={draft.title}
            onChange={(e) => edit({ title: e.target.value })}
          />
          <p className="card-note">This becomes the entry name in your Log.</p>
        </section>

        {hasPrompt && <section className="prompt-card">
          <h2 className="section-label">From your prompt</h2>
          {data.question && <p className="prompt-question">{data.question}</p>}
          <p className="prompt-answer">
            {!data.question
              ? 'There was no prompt this week.'
              : draft.answer.trim() || 'You skipped the prompt this week. Go back to answer it, or just set your goals.'}
          </p>
        </section>}
      </div>

      <section className="card">
        <h2>Set your goals for the week of {formatDate(data.sunday)}</h2>

        <div className="week-columns plan-columns">
          {SECTIONS.map((section) => {
            const goals = draft.plan[section.id]
            const editGoal = (id: string, change: Partial<PlanGoal>) =>
              setGoals(section.id, goals.map((g) => (g.id === id ? { ...g, ...change } : g)))
            const press = (goal: PlanGoal, stepId: string | undefined, key: RowKey) => {
              const change = pressRowKey(goals, goal.id, stepId, key, { goal: newGoal, step: newStep })
              if (!change) return
              const box = document.activeElement
              const caret =
                change.moved && box instanceof HTMLTextAreaElement ? box.selectionStart : undefined
              setGoals(section.id, change.goals)
              setFocus({ id: change.focus, caret })
            }
            return (
              <div key={section.id} className="goal-group plan-group">
                <div className="goal-group-title">
                  <h3 className="section-label">
                    {section.name} <InfoTip about={section.name} text={section.tip} />
                  </h3>
                  <button
                    type="button"
                    className="add-goal"
                    title="Add a goal"
                    aria-label={`Add a ${section.name} goal`}
                    onClick={() => {
                      const goal = newGoal()
                      setGoals(section.id, [...goals, goal])
                      setFocus({ id: goal.id })
                    }}
                  >
                    +
                  </button>
                </div>
                {isFirst && <p className="muted plan-about">{section.short}</p>}

                {goals.map((goal, i) => (
                  <div key={goal.id} className="plan-goal">
                    <div className="plan-row">
                      <button
                        type="button"
                        className="add-step"
                        title="Add a sub-goal"
                        aria-label={`Add a sub-goal to ${goal.text || 'this goal'}`}
                        onClick={() => {
                          const step = newStep()
                          editGoal(goal.id, { steps: [...goal.steps, step] })
                          setFocus({ id: step.id })
                        }}
                      >
                        +
                      </button>
                      <GrowText
                        oneLine
                        onEnter={() => press(goal, undefined, 'enter')}
                        onKeyDown={(e) => onRowKeyDown(e, false, (key) => press(goal, undefined, key))}
                        data-row
                        aria-label={`${section.name} goal ${i + 1}`}
                        placeholder={section.example}
                        focus={goal.id === focus.id ? focus : undefined}
                        maxLength={200}
                        value={goal.text}
                        onChange={(text) => editGoal(goal.id, { text })}
                      />
                      <button
                        type="button"
                        className="remove"
                        aria-label={`Remove ${section.name} goal ${i + 1}`}
                        onClick={() => setGoals(section.id, goals.filter((g) => g.id !== goal.id))}
                      >
                        ✕
                      </button>
                    </div>

                    {goal.steps.map((step) => (
                      <div key={step.id} className="plan-row plan-step">
                        <GrowText
                          oneLine
                          onEnter={() => press(goal, step.id, 'enter')}
                          onKeyDown={(e) => onRowKeyDown(e, true, (key) => press(goal, step.id, key))}
                          data-row
                          aria-label="Sub-goal"
                          placeholder="Sub-goal"
                          focus={step.id === focus.id ? focus : undefined}
                          maxLength={200}
                          value={step.text}
                          onChange={(text) =>
                            editGoal(goal.id, {
                              steps: goal.steps.map((s) =>
                                s.id === step.id ? { ...s, text } : s,
                              ),
                            })
                          }
                        />
                        <button
                          type="button"
                          className="remove"
                          aria-label="Remove sub-goal"
                          onClick={() =>
                            editGoal(goal.id, { steps: goal.steps.filter((s) => s.id !== step.id) })
                          }
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </section>

      <div>
        {error && <p className="entry-error" role="alert">{error}</p>}
        <div className="step-footer">
          {hasPrompt ? (
            <button type="button" className="outline" onClick={() => edit({ step: 2 })}>← Back</button>
          ) : (
            <Link className="outline" to="/">← Back</Link>
          )}
          {hasPrompt && <span>{isFirst ? '2 / 2' : '3 / 3'}</span>}
          <button type="button" className="accept" disabled={saving} onClick={onDone}>
            {saving ? 'Saving…' : isFirst ? 'Post my week' : 'Done ✓'}
          </button>
        </div>
      </div>
    </div>
  )
}

function WeekForm({ data }: { data: WeekData }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => startingDraft(data))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const edit = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }))
  const { last, chapter, sunday } = data
  const first = firstStep(data)

  useEffect(() => {
    saveWeekDraft(draftKey(data), { ...draft, base: savedReview(data) })
  }, [data, draft])

  // Earlier weeks can't be posted any more
  useEffect(() => clearWeekDrafts(data.userId, (week) => week < data.thisSunday), [data])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [draft.step])

  async function save() {
    setError('')
    const unnamed = Object.values(draft.plan)
      .flat()
      .some((goal) => !goal.text.trim() && goal.steps.some((s) => s.text.trim()))
    if (unnamed) {
      setError('One of your goals has sub-goals but no text. Fill it in first.')
      return
    }
    const plan = SECTIONS.flatMap(({ id }) =>
      draft.plan[id]
        .filter((goal) => goal.text.trim())
        .map((goal) => ({ section: id, text: goal.text, steps: goal.steps.map((s) => s.text) })),
    )
    if (plan.length === 0) {
      setError('Add at least one goal.')
      return
    }

    setSaving(true)
    const { error: failed } = await supabase.rpc('save_week', {
      planned_week: sunday,
      last_entry: last?.id ?? null,
      last_reflection: draft.reflection,
      marks: (last?.goals ?? []).map((g) => ({ id: g.id, ...(draft.marks[g.id] ?? UNMARKED) })),
      week_title: draft.title.trim() || (last ? weekLabel(sunday) : 'Week 1'),
      answer: draft.answer,
      plan,
    })
    if (failed) {
      setError(failed.code === '23505'
        ? `You've already posted ${data.early ? 'next' : 'this'} week.`
        : failed.message)
      setSaving(false)
      return
    }
    clearWeekDrafts(data.userId, (week) => week === sunday)
    navigate('/', { state: { weekSaved: sunday } })
  }

  return (
    <>
      <div className="entry-top">
        <div>
          <h1>Weekly entry</h1>
          <p className="entry-meta">
            {last ? <>{data.early ? 'Reviewing' : 'Closing out'} <strong>{last.title}</strong> and planning</> : 'Planning'} the week of{' '}
            {formatDate(sunday)}
            {chapter &&
              ` · ${chapter.name}, Week ${weeksBetween(chapter.start_date, sunday) + 1} of ${
                weeksBetween(chapter.start_date, toSunday(chapter.end_date)) + 1
              }`}
          </p>
        </div>
        <nav className="step-pills" aria-label="Steps">
          {!last && <span className="later-step">Review starts next week</span>}
          {STEPS.map((name, i) => {
            const step = (i + 1) as Draft['step']
            if (step < first) return null
            return (
              <button
                key={name}
                type="button"
                aria-current={draft.step === step ? 'step' : undefined}
                onClick={() => edit({ step })}
              >
                {last || first === 2 ? `${step - first + 1} · ${name}` : name}
              </button>
            )
          })}
        </nav>
      </div>

      {draft.step === 1 && <Review data={data} draft={draft} edit={edit} />}
      {draft.step === 2 && <Prompt data={data} draft={draft} edit={edit} />}
      {draft.step === 3 && (
        <Plan data={data} draft={draft} edit={edit} error={error} saving={saving} onDone={save} />
      )}
    </>
  )
}

export default function WeekPage() {
  const [data, setData] = useState<WeekData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [failed, setFailed] = useState(false)
  const [params] = useSearchParams()
  const wantsNext = params.has('next')

  useEffect(() => {
    let stale = false
    loadWeek(wantsNext)
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setRedirect(result)
        else setData(result)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setFailed(true)
      })
    return () => {
      stale = true
    }
  }, [wantsNext])

  if (redirect) return <Navigate to={redirect} replace />

  return (
    <main className="home entry-page">
      {failed && (
        <p className="entry-error" role="alert">We couldn't load this page. Refresh to try again.</p>
      )}
      {data?.postedId && (
        <section className="card week-single">
          <h1>You've already posted {data.early ? 'next' : 'this'} week</h1>
          <p className="muted">
            {data.early
              ? 'It starts on Sunday. You can change it any time.'
              : 'You can review it and plan the next one from Sunday.'}
          </p>
          <p>
            <Link className="posted-link" to={`/entry/${data.postedId}`}>
              Open {data.early ? 'next' : 'this'} week →
            </Link>
          </p>
        </section>
      )}
      {data && !data.postedId && <WeekForm key={data.sunday} data={data} />}
    </main>
  )
}