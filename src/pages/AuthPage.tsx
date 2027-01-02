import type { ReactNode } from 'react'
import { Link } from 'react-router'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import './Login.css'

type Props = { title: string; lead?: string; about?: boolean; children: ReactNode }

// The small box for everything before you're in: logging in, signing up, invites and passwords.
// about adds a link for anyone who doesn't know what Trellis is yet.
export default function AuthPage({ title, lead, about, children }: Props) {
  return (
    <div className="boxed">
      <ThemeToggle />
      <main className="box small">
        <header>
          <Logo />
          <h1>{title}</h1>
          {lead && <p>{lead}</p>}
        </header>
        {children}
        {about && <p className="box-foot box-about"><Link to="/about">What is Trellis?</Link></p>}
      </main>
    </div>
  )
}
