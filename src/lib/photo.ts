import { supabase } from './supabase'

const SIZE = 256 // pixels across
const MAX_BYTES = 25 * 1024 * 1024
const UNREADABLE = "We couldn't open that picture. Try a JPG, PNG or WebP."

/** A problem with the picture itself, worded for the person who chose it. */
export class PhotoProblem extends Error {}

/** Cuts a picture to a centered square and shrinks it to a small JPEG. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new PhotoProblem('That file isn\'t a picture. Choose a JPG, PNG or WebP.')
  }
  if (file.size > MAX_BYTES) throw new PhotoProblem('That picture is too big. Choose one under 25 MB.')

  const picture = await createImageBitmap(file).catch(() => {
    throw new PhotoProblem(UNREADABLE)
  })
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('No canvas')
  pen.fillStyle = '#fff' // behind see-through pictures
  pen.fillRect(0, 0, SIZE, SIZE)
  pen.imageSmoothingQuality = 'high'
  const side = Math.min(picture.width, picture.height)
  const left = (picture.width - side) / 2
  const top = (picture.height - side) / 2
  pen.drawImage(picture, left, top, side, side, 0, 0, SIZE, SIZE)
  picture.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', 0.85)
  })
}

/** Replaces your stored picture and returns the address to save on your profile. */
export async function uploadPhoto(userId: string, file: File): Promise<string> {
  const photo = await shrink(file)
  const path = `${userId}/avatar`
  const bucket = supabase.storage.from('avatars')
  const { error } = await bucket.upload(path, photo, { upsert: true, contentType: photo.type })
  if (error) throw error
  // The version stops browsers from showing an older picture
  return `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
}
