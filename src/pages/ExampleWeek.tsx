import { HeartIcon } from './icons'
import './ExampleWeek.css'

// A made-up week, showing what friends can leave on it
export default function ExampleWeek() {
  return (
    <section className="example-week" aria-label="Example of a week with kudos and a comment from friends">
      <header>
        <strong>Lock in</strong>
        <span>Example: your week</span>
      </header>
      <ul>
        <li>Outline the history paper</li>
        <li>Run three times</li>
        <li>Call grandma</li>
      </ul>
      <p className="example-kudos">
        <HeartIcon />
        <span><b>maya</b> gave kudos to “Call grandma”</span>
      </p>
      <p className="example-comment">
        <span aria-hidden="true">S</span>
        <span><b>sam</b> three runs?? let’s go, you got this</span>
      </p>
    </section>
  )
}
