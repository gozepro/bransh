import { supabase } from './supabase'

const BUCKET = 'avatars'
const SIZE = 256
const MAX_INPUT_BYTES = 15 * 1024 * 1024

export function avatarUrl(path) {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export function initials(name) {
  const parts = (name || '?').trim().split(/\s+/)
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

// Recadre en carré (autour du point choisi), réduit à 256 px et ré-encode en JPEG :
// les métadonnées de la photo (position GPS, modèle du téléphone) sont supprimées.
export async function prepareAvatar(file, focus = { x: 50, y: 50 }) {
  if (!file.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image.')
  if (file.size > MAX_INPUT_BYTES) throw new Error('Image trop lourde (15 Mo maximum).')

  let bitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Format d’image non pris en charge. Utilise une photo JPG, PNG ou WebP.')
  }

  const side = Math.min(bitmap.width, bitmap.height)
  const sx = ((bitmap.width - side) * focus.x) / 100
  const sy = ((bitmap.height - side) * focus.y) / 100

  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE)
  bitmap.close()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  if (!blob) throw new Error('Impossible de préparer la photo.')
  return blob
}

// Envoie la photo et renvoie son chemin ; supprime les anciennes photos de la personne.
export async function uploadAvatar(userId, blob) {
  const path = `${userId}/avatar-${Date.now()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw new Error(error.message)
  return path
}

export async function removeOldAvatars(userId, keepPath = null) {
  const { data: files } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 })
  const old = (files || []).map((f) => `${userId}/${f.name}`).filter((p) => p !== keepPath)
  if (old.length > 0) await supabase.storage.from(BUCKET).remove(old)
}
