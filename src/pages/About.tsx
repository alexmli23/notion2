import { Link } from 'react-router'
import { SECTIONS } from '../lib/entries'
import { SchoolYear } from './ChapterExamples'
import ExampleWeek from './ExampleWeek'
import Logo from './Logo'
import TrellisArt from './TrellisArt'
import { ArrowIcon } from './icons'
import './Home.css'
import './About.css'

export default function About() {
  return (
    <main className="home about">
      <header className="about-top">
        <div>
          <h1>About Trellis</h1>
          <p>
            Trellis gives you structure as you climb toward your goals. It was designed by and for
            students, but we hope it can help anyone, at any stage of life.
          </p>
        </div>
        <TrellisArt />
      </header>

      <section>
        <h2>How it works</h2>
        <p>Trellis works on two timeframes.</p>

        <div className="about-times">
          <div>
            <h3>Weeks</h3>
            <p>Once a week, take about 15 minutes to:</p>
            <ol className="about-parts">
              <li><strong>Reflect</strong> on how last week went</li>
              <li><strong>Answer</strong> the weekly prompt</li>
              <li><strong>Plan</strong> your goals for the week ahead</li>
            </ol>
          </div>
          <div>
            <h3>Chapters</h3>
            <p>
              A chapter is a stretch of time with its own longer-term goals, like a semester, a quarter or
              a summer. You decide when it starts and ends.
            </p>
            <SchoolYear />
          </div>
        </div>
        <Link className="about-walk" to="/about/walkthrough">See the walkthrough <ArrowIcon /></Link>
      </section>

      <p className="about-ideas">Trellis is built on two ideas: balance and accountability.</p>

      <section>
        <div className="about-row">
          <h2>Balance</h2>
          <p>
            Trellis is here to help you reach your goals, but we’re not robots. The three categories
            help you keep growing while taking care of yourself and having some fun along the way.
          </p>
        </div>
        <dl className="about-kinds">
          {SECTIONS.map((section) => (
            <div key={section.id} className="about-row">
              <dt>{section.name}</dt>
              <dd><strong>{section.question}</strong> {section.text}</dd>
            </div>
          ))}
        </dl>
        <p className="about-balance">
          Most weeks, Focus will carry the most goals. When you’re sick, Foundation comes first. When
          you’re in a rut, a spontaneous side quest might be what gets you out of it.{' '}
          <strong>Balance doesn’t mean every week looks the same.</strong>
        </p>
      </section>

      <section className="about-friends">
        <div>
          <h2>Accountability</h2>
          <p>
            It’s simple: working toward your goals is easier with other people. But be intentional about
            who you share them with; they aren’t meant for the entire world.
          </p>
          <p>
            Start with a few people you trust, the ones who want to grow alongside you and will lift you
            up when you need it most.
          </p>
          <p>
            Once you’ve both posted for the week, you’ll see each other’s goals and weekly prompt
            answers. Leave a comment or kudos on the whole week or on a single goal. A little
            encouragement goes a long way.
          </p>
        </div>
        <ExampleWeek />
      </section>

      <p className="about-thanks">
        <Logo />
        Thanks for using Trellis. Good luck this week.
      </p>
    </main>
  )
}
