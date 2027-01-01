import InviteLink from './InviteLink'
import { HeartIcon } from './icons'

const POINTS = [
  ['Post to see theirs', 'Your friends’ weeks open once you’ve posted yours.'],
  ['Cheer each other on', 'Leave kudos or a kind word when you read their week.'],
  [
    'Keep the rest to yourself',
    'Friends see your goals and weekly prompt answer. Your ✓, ✕ and reflection are only for you.',
  ],
]

// What sharing your week looks like, with a made-up one
export default function FriendsStep({ username }: { username: string }) {
  return (
    <>
      <div className="sharing">
        <ul>
          {POINTS.map(([title, text]) => (
            <li key={title}>
              <h2>{title}</h2>
              <p className="sub">{text}</p>
            </li>
          ))}
        </ul>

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
      </div>

      <div className="walk-invite">
        <p className="sub">Have someone in mind? One or two people is plenty.</p>
        <InviteLink username={username} hideLink />
      </div>
    </>
  )
}
