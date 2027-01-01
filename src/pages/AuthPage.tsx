import type { ReactNode } from 'react'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import './Login.css'

type Props = { title: string; lead?: string; children: ReactNode }

// The small box for everything before you're in: logging in, signing up, invites and passwords
export default function AuthPage({ title, lead, children }: Props) {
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
      </main>
    </div>
  )
}
