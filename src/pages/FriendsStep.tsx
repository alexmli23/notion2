import ExampleWeek from './ExampleWeek'
import InviteLink from './InviteLink'

const POINTS = [
  ['Post to see theirs', 'Your friends’ weeks open once you’ve posted yours.'],
  ['Cheer each other on', 'Leave kudos or a kind word when you read their week.'],
  [
    'Keep the rest to yourself',
    'Friends see your goals and weekly prompt answer. Your ✓, ✕ and reflection are only for you.',
  ],
]

// What sharing your week looks like, with a made-up one. The username is for the invite link.
export default function FriendsStep({ username }: { username?: string }) {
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

        <ExampleWeek />
      </div>

      {username && (
        <div className="walk-invite">
          <p className="sub">Have someone in mind? One or two people is plenty.</p>
          <InviteLink username={username} hideLink />
        </div>
      )}
    </>
  )
}
