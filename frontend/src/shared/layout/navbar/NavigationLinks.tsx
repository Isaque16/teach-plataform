import { Link } from 'react-router-dom'

const links = [
  { label: 'Home', to: '/' },
  { label: 'Find Teachers', to: '/teachers' },
  { label: 'Plans', to: '/plans' },
  { label: 'About', to: '/' },
]

interface NavigationLinksProps {
  mobile?: boolean
  onNavigate?: () => void
}

export default function NavigationLinks({
  mobile = false,
  onNavigate,
}: Readonly<NavigationLinksProps>) {
  return (
    <ul
      className={
        mobile
          ? 'menu w-full text-lg'
          : 'menu menu-horizontal hidden gap-10 px-1 text-lg font-semibold lg:flex'
      }
    >
      {links.map(({ label, to }) => (
        <li key={label}>
          <Link to={to} onClick={onNavigate} className="hover-underline">
            {label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
