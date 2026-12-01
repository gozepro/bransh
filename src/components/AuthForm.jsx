import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { OAUTH_PROVIDERS } from '../config/auth'

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3a7.2 7.2 0 0 1-10.7-3.78H1.34v3.09A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.36 14.31a7.2 7.2 0 0 1 0-4.62V6.6H1.34a12 12 0 0 0 0 10.8l4.02-3.09z" />
    <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.34 6.6l4.02 3.09A7.15 7.15 0 0 1 12 4.77z" />
  </svg>
)

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
)

const PROVIDERS = {
  google: { label: 'Continuer avec Google', Icon: GoogleIcon },
  apple: { label: 'Continuer avec Apple', Icon: AppleIcon },
}

export default function AuthForm({ onDone, note, onPrivacy, intent, initialError }) {
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState(initialError || null)
  const [info, setInfo] = useState(null)
  const [busy, setBusy] = useState(false)

  const oauth = async (provider) => {
    setError(null)
    try {
      // Après le retour depuis Google, on revient là où la personne voulait aller
      sessionStorage.setItem('bransh-after-auth', intent || 'feed')
    } catch {
      /* ignoré */
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)

    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name.trim() || 'Citoyen' } },
      })
      if (error) setError(error.message)
      else if (data.session) onDone()
      else setInfo('Compte créé. Vérifie ta boîte mail pour confirmer ton adresse.')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
      else onDone()
    }
    setBusy(false)
  }

  return (
    <div className="card">
      <h2>{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h2>
      {note && <p className="notice">{note}</p>}

      {OAUTH_PROVIDERS.filter((p) => PROVIDERS[p]).length > 0 && (
        <>
          <div className="oauth-list">
            {OAUTH_PROVIDERS.filter((p) => PROVIDERS[p]).map((p) => {
              const { label, Icon } = PROVIDERS[p]
              return (
                <button type="button" key={p} className="oauth-btn" onClick={() => oauth(p)}>
                  <Icon />
                  {label}
                </button>
              )
            })}
          </div>
          <div className="divider">
            <span>ou</span>
          </div>
        </>
      )}

      <form onSubmit={submit}>
        {mode === 'signup' && (
          <label>
            Ton nom ou pseudo
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Kouamé D." />
          </label>
        )}
        <label>
          E-mail
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="error">{error}</p>}
        {info && <p className="notice">{info}</p>}

        <button className="primary" disabled={busy}>
          {busy ? '…' : mode === 'login' ? 'Se connecter' : "S'inscrire"}
        </button>
      </form>

      <button
        className="link"
        onClick={() => {
          setMode(mode === 'login' ? 'signup' : 'login')
          setError(null)
          setInfo(null)
        }}
      >
        {mode === 'login' ? "Pas de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
      </button>
      {onPrivacy && (
        <p className="hint center">
          En créant un compte, tu acceptes que tes contributions soient publiques.{' '}
          <button type="button" className="link small" onClick={onPrivacy}>
            Politique de confidentialité
          </button>
        </p>
      )}
    </div>
  )
}
