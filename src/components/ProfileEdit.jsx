import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { prepareAvatar, uploadAvatar, removeOldAvatars } from '../lib/avatar'
import Avatar from './Avatar'

export const ACCENTS = [
  { id: 'orange', label: 'Orange', color: '#ee6c2f' },
  { id: 'bleu', label: 'Bleu', color: '#2f7de1' },
  { id: 'vert', label: 'Vert', color: '#2f9e5b' },
  { id: 'violet', label: 'Violet', color: '#7b5cf0' },
  { id: 'rose', label: 'Rose', color: '#e0457b' },
  { id: 'turquoise', label: 'Turquoise', color: '#1fa3b3' },
]

export default function ProfileEdit({ user, accent, onAccentChange, onBack, onSaved }) {
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [quartier, setQuartier] = useState('')
  const [avatarPath, setAvatarPath] = useState(null)
  const [initialAccent, setInitialAccent] = useState(accent)

  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [focus, setFocus] = useState({ x: 50, y: 50 })
  const [removePhoto, setRemovePhoto] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const fileRef = useRef(null)

  useEffect(() => {
    supabase
      .from('profiles')
      .select('display_name, commune, avatar_path, accent')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        setName(data?.display_name || '')
        setQuartier(data?.commune || '')
        setAvatarPath(data?.avatar_path || null)
        setInitialAccent(data?.accent || 'orange')
        setLoading(false)
      })
  }, [user.id])

  const onFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setFocus({ x: 50, y: 50 })
    setRemovePhoto(false)
  }

  const setFocusFromClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setFocus({
      x: Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100))),
      y: Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100))),
    })
  }

  const clearNewPhoto = () => {
    if (preview) URL.revokeObjectURL(preview)
    setFile(null)
    setPreview(null)
  }

  const goBack = () => {
    onAccentChange(initialAccent) // annule l'aperçu de couleur si on quitte sans enregistrer
    onBack()
  }

  const save = async (e) => {
    e.preventDefault()
    setError(null)
    const cleanName = name.trim()
    const cleanQuartier = quartier.trim()
    if (cleanName.length < 2 || cleanName.length > 40) {
      setError('Le pseudo doit faire entre 2 et 40 caractères.')
      return
    }
    if (cleanQuartier.length > 60) {
      setError('Le quartier doit faire 60 caractères au maximum.')
      return
    }

    setBusy(true)
    try {
      let nextPath = avatarPath
      if (file) {
        const blob = await prepareAvatar(file, focus)
        nextPath = await uploadAvatar(user.id, blob)
      } else if (removePhoto) {
        nextPath = null
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ display_name: cleanName, commune: cleanQuartier || null, avatar_path: nextPath, accent })
        .eq('id', user.id)
      if (updateError) throw updateError

      if (nextPath !== avatarPath) {
        try {
          await removeOldAvatars(user.id, nextPath)
        } catch {
          /* nettoyage non bloquant */
        }
      }
      onSaved()
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer.')
      setBusy(false)
    }
  }

  if (loading) return <p className="muted">Chargement…</p>

  const showCurrent = !preview && !removePhoto && avatarPath

  return (
    <form onSubmit={save}>
      <div className="row between">
        <button type="button" className="link" onClick={goBack}>
          ← Profil
        </button>
        <h2>Personnaliser</h2>
      </div>

      <div className="card">
        <h3 className="flush">Photo de profil</h3>
        {preview ? (
          <>
            <div className="avatar-crop" onClick={setFocusFromClick} role="presentation">
              <img src={preview} alt="Aperçu de ta photo" style={{ objectPosition: `${focus.x}% ${focus.y}%` }} />
            </div>
            <p className="hint">👆 Touche la photo pour choisir la partie à garder (visage, par exemple).</p>
          </>
        ) : (
          <div className="avatar-current">
            {showCurrent ? <Avatar name={name} path={avatarPath} size={110} /> : <Avatar name={name} path={null} size={110} />}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
        <div className="row center-row">
          <button type="button" className="secondary" onClick={() => fileRef.current?.click()}>
            {preview || avatarPath ? 'Changer la photo' : 'Choisir une photo'}
          </button>
          {preview && (
            <button type="button" className="secondary" onClick={clearNewPhoto}>
              Annuler
            </button>
          )}
          {!preview && avatarPath && !removePhoto && (
            <button type="button" className="secondary" onClick={() => setRemovePhoto(true)}>
              Retirer
            </button>
          )}
          {removePhoto && (
            <button type="button" className="secondary" onClick={() => setRemovePhoto(false)}>
              Garder ma photo
            </button>
          )}
        </div>
        <p className="hint">Visible par tous. La photo est recadrée en carré et réduite, ses données cachées sont supprimées.</p>
      </div>

      <div className="card">
        <h3 className="flush">À propos de toi</h3>
        <label>
          Pseudo
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
        <label>
          Quartier (facultatif)
          <input value={quartier} onChange={(e) => setQuartier(e.target.value)} maxLength={60} placeholder="Ex : Cocody Faya" />
        </label>
        <p className="hint">Ton pseudo et ton quartier sont visibles par tous.</p>
      </div>

      <div className="card">
        <h3 className="flush">Couleur de l'application</h3>
        <div className="swatches" role="radiogroup" aria-label="Couleur de l'application">
          {ACCENTS.map((a) => (
            <button
              type="button"
              key={a.id}
              role="radio"
              aria-checked={accent === a.id}
              aria-label={a.label}
              title={a.label}
              className={accent === a.id ? 'swatch on' : 'swatch'}
              style={{ background: a.color }}
              onClick={() => onAccentChange(a.id)}
            />
          ))}
        </div>
        <p className="hint">Elle change les boutons et les accents de l'app pour toi. Le thème clair ou sombre se règle dans Paramètres.</p>
      </div>

      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>
        {busy ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>
  )
}
