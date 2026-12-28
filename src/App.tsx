import { BrowserRouter, Link, Route, Routes } from 'react-router'
import EntryPage from './pages/EntryPage'
import FirstChapter from './pages/FirstChapter'
import FirstWeek from './pages/FirstWeek'
import Home from './pages/Home'
import HowItWorks from './pages/HowItWorks'
import Invite from './pages/Invite'
import Login from './pages/Login'
import OnboardingGate from './pages/OnboardingGate'
import ProfileSetup from './pages/ProfileSetup'
import Signup from './pages/Signup'
import WeekPage from './pages/WeekPage'

function ComingSoon() {
  return (
    <main style={{ padding: 32 }}>
      <p>This page isn't built yet.</p>
      <Link to="/">Back to home</Link>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/week/new" element={<WeekPage />} />
        <Route path="/entry/:id" element={<EntryPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/invite/:username" element={<Invite />} />
        <Route path="/onboarding" element={<OnboardingGate />}>
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="profile" element={<ProfileSetup />} />
          <Route path="chapter" element={<FirstChapter />} />
          <Route path="first-week" element={<FirstWeek />} />
        </Route>
        <Route path="*" element={<ComingSoon />} />
      </Routes>
    </BrowserRouter>
  )
}