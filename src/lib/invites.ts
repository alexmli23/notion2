import { supabase } from './supabase'

const KEY = 'invited-by'

export const invitePath = (username: string) => `/invite/${encodeURIComponent(username)}`

/** Keeps an invite while someone signs up or logs in. */
export function rememberInvite(username: string) {
  try {
    localStorage.setItem(KEY, username)
  } catch {
    // They can open the link again afterwards
  }
}

export function savedInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored
  }
}

export type FriendState =
  | 'none'
  | 'sent' // you asked, and they haven't answered
  | 'received' // they asked you
  | 'friends'
  | 'self'
  | 'missing' // nobody has this username

export type Invite = { inviterId: string; state: FriendState }

/** Where you stand with the person who sent the link. */
export async function loadInvite(ownId: string, username: string): Promise<Invite> {
  const { data: inviter, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle()
  if (error) throw error
  if (!inviter) return { inviterId: '', state: 'missing' }
  if (inviter.id === ownId) return { inviterId: inviter.id, state: 'self' }

  // You can only read your own friendships, so this finds the one with them
  const { data: rows, error: friendError } = await supabase
    .from('friendships')
    .select('requester_id, addressee_id, status')
  if (friendError) throw friendError
  const row = rows.find((f) => f.requester_id === inviter.id || f.addressee_id === inviter.id)
  if (!row) return { inviterId: inviter.id, state: 'none' }
  if (row.status === 'accepted') return { inviterId: inviter.id, state: 'friends' }
  return { inviterId: inviter.id, state: row.requester_id === ownId ? 'sent' : 'received' }
}

/** Sends a request, or accepts theirs if they already asked you. Returns where that leaves you. */
export async function answerInvite(ownId: string, username: string): Promise<FriendState> {
  const { inviterId, state } = await loadInvite(ownId, username)
  if (state === 'received') {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('requester_id', inviterId)
      .eq('addressee_id', ownId)
    if (error) throw error
    return 'friends'
  }
  if (state === 'none') {
    const { error } = await supabase.from('friendships').insert({ addressee_id: inviterId })
    if (error) throw error
    return 'sent'
  }
  return state
}

/** How asking the person who invited you went. */
export type InviteResult = { inviter: string; state: 'sent' | 'friends' | 'failed' }

/**
 * Asks the person who sent the invite to be friends, if there was one. Never throws,
 * so it can't block someone from finishing. The home page offers the link again if it fails.
 */
export async function requestInviter(ownId: string): Promise<InviteResult | null> {
  let inviter = savedInvite()
  try {
    // The account remembers the invite too, for when they continue in another browser
    if (!inviter) {
      const { data } = await supabase.auth.getUser()
      inviter = String(data.user?.user_metadata.invited_by ?? '')
    }
    if (!inviter) return null
    const state = await answerInvite(ownId, inviter)
    forgetInvite()
    return state === 'sent' || state === 'friends' ? { inviter, state } : null
  } catch (err) {
    console.error(err)
    return inviter ? { inviter, state: 'failed' } : null
  }
}
