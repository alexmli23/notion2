import './Home.css'
import './Entry.css'

const STEPS = [
  {
    title: '1 · Review',
    text: "Mark each of last week's goals ✓ or ✕, then write a short reflection: what worked, what didn't, what you learned. Only you see this part.",
  },
  {
    title: '2 · Prompt',
    text: 'Answer the weekly prompt, one question everyone gets. Your friends can read your answer, and you can read theirs.',
  },
  {
    title: '3 · Plan',
    text: 'Name your week and set a few goals in each section. Break big ones into sub-goals if it helps; only the main goals count toward your rate.',
  },
]

const BALANCE = [
  {
    label: '1 · Focus',
    title: 'How are you attacking your main activities in this season?',
    text: 'For students, this is most often school. But it can also be work, sport, music, teaching, etc.',
  },
  {
    label: '2 · Foundation',
    title: "You can't be productive without a healthy body, mind and spirit.",
    text: 'This section is for the foundational things that we should be building on top of. For college students, a common item here is often to increase our sleep. Do we actually achieve it? Uhhh...',
  },
  {
    label: '3 · Side Quests',
    title: 'What side quests are you taking on this week?',
    text: 'What are you doing this week that does not have a direct purpose of reaching your long-term goals? Spontaneity is a necessary intervention. This section is the most unstructured: it could range from going on a day trip to calling your family to baking.',
  },
]

export default function About() {
  return (
    <main className="home about">
      <section className="about-hero">
        <p className="section-label">About Trellis · Structure for your growth</p>
        <h1>Its objective is growth, whatever that means in your current chapter.</h1>
        <p>
          This is a productivity tool with balance and social accountability baked into it. It
          normally occurs on a weekly cadence involving reflection and goal-setting.
        </p>
        <p className="faint">
          It was originally designed for the college student, but we hope that its principles can be
          used in any stage of life.
        </p>
      </section>

      <h2>How it works</h2>
      <div className="about-cards">
        {STEPS.map((step) => (
          <section key={step.title} className="card">
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </section>
        ))}
      </div>

      <h2>Balance</h2>
      <p>While balance looks different for everybody, we try to break it down into three questions.</p>
      <div className="about-cards sand">
        {BALANCE.map((part) => (
          <section key={part.label} className="card">
            <p className="section-label">{part.label}</p>
            <h3>{part.title}</h3>
            <p>{part.text}</p>
          </section>
        ))}
      </div>
      <section className="card about-point">
        <p>
          For the majority of weeks, most goals will likely live in Focus. However, when you get sick,
          Foundation should be the priority. And when life seems to be getting mundane, spontaneous
          side quests can serve as a necessary intervention to break out of a rut.
        </p>
        <strong>
          The point is, balance also means that each week doesn't have to look exactly the same.
        </strong>
      </section>

      <h2>Social accountability</h2>
      <div className="about-cards">
        <section className="card">
          <p className="section-label">The idea</p>
          <p>
            Seeing your friends get after it makes you want to set and achieve your goals as well.
            Positive peer pressure, if you will.
          </p>
        </section>
        <section className="card">
          <p className="section-label">Not social media</p>
          <p>
            However, it's important to be intentional about who you share your goals with. They're not
            meant to be shared with the entire world. That's where this deviates from normal social
            media: there are no friend counts, mutual friends or suggested friends.
          </p>
        </section>
      </div>
      <p className="about-end">
        Instead, your friends on Trellis are the people you want to grow alongside.
      </p>
    </main>
  )
}
