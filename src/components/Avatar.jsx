import { avatarUrl, initials } from '../lib/avatar'

// Photo de profil, ou initiales si la personne n'en a pas.
export default function Avatar({ name, path, size = 40 }) {
  const style = { width: size, height: size }
  if (path) {
    return <img className="avatar-img" src={avatarUrl(path)} alt="" loading="lazy" style={style} />
  }
  return (
    <span className="avatar-fallback" aria-hidden="true" style={{ ...style, fontSize: size * 0.4 }}>
      {initials(name)}
    </span>
  )
}
