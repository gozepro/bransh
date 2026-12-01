// Fournisseurs de connexion affichés sur l'écran de connexion (en plus de l'e-mail).
// Ils sont activés par la variable d'environnement VITE_OAUTH_PROVIDERS, par exemple : google
// (plusieurs possibles, séparés par des virgules : google,apple).
// N'active un fournisseur qu'après l'avoir configuré dans Supabase > Authentication > Providers,
// sinon le bouton renverra une erreur.
export const OAUTH_PROVIDERS = (import.meta.env.VITE_OAUTH_PROVIDERS || '')
  .split(',')
  .map((p) => p.trim().toLowerCase())
  .filter(Boolean)
