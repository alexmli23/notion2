import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router'

export const INVITE_KEY = 'invited-by'

// Remembers who sent the invite, then starts the normal signup
export default function Invite() {
  const { username } = useParams()

  useEffect(() => {
    if (username) localStorage.setItem(INVITE_KEY, username.toLowerCase())
  }, [username])

  return <Navigate to="/signup" replace />
}