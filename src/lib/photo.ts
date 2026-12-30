import { supabase } from './supabase'

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024

/** What's wrong with a chosen photo, or ''. */
export const photoProblem = (file: File) =>
  PHOTO_TYPES.includes(file.type) && file.size <= MAX_PHOTO_BYTES
    ? ''
    : 'Choose a JPG, PNG or WebP photo under 5 MB.'

/** Replaces your stored photo and returns the address to save on your profile. */
export async function uploadPhoto(userId: string, photo: File) {
  const path = `${userId}/avatar`
  const bucket = supabase.storage.from('avatars')
  const { error } = await bucket.upload(path, photo, { upsert: true })
  if (error) throw error
  // The version stops browsers from showing an older photo
  return `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
}
