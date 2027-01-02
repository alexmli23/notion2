import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import About from './pages/About'
import ChapterPage from './pages/ChapterPage'
import EntryPage from './pages/EntryPage'
import ForgotPassword from './pages/ForgotPassword'
import Friends from './pages/Friends'
import Home from './pages/Home'
import Invite from './pages/Invite'
import Layout from './pages/Layout'
import Login from './pages/Login'
import NewChapter from './pages/NewChapter'
import OnboardingGate from './pages/OnboardingGate'
import ResetPassword from './pages/ResetPassword'
import Settings from './pages/Settings'
import Signup from './pages/Signup'
import Walkthrough from './pages/Walkthrough'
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
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/week/new" element={<WeekPage />} />
          <Route path="/entry/:id" element={<EntryPage />} />
          <Route path="/chapter" element={<ChapterPage />} />
          <Route path="/chapter/new" element={<NewChapter />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about" element={<About />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/invite/:username" element={<Invite />} />
        <Route path="/onboarding" element={<OnboardingGate />}>
          <Route index element={<Walkthrough />} />
          {/* Each step used to have its own page */}
          <Route path="*" element={<Navigate to="/onboarding" replace />} />
        </Route>
        <Route path="/about/walkthrough" element={<Walkthrough replay />} />
        <Route path="*" element={<ComingSoon />} />
      </Routes>
    </BrowserRouter>
  )
}