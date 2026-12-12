import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import '../../styles/index.css'
import '../../styles/admin.css'
import { useAdminOverview } from '../../hooks/useAdmin'
import { ADMIN_LOGOUT_EVENT, clearAdminToken, readAdminToken } from '../../lib/adminApi'
import { AdminLogin } from './AdminLogin'
import { AdminUsers } from './AdminUsers'

/** The admin panel at /admin: its own login, outside Clerk, and no player UI. */
export default function AdminApp() {
  const queryClient = useQueryClient()
  const [isSignedIn, setIsSignedIn] = useState(() => Boolean(readAdminToken()))

  useEffect(() => {
    const handleLogout = () => setIsSignedIn(false)
    window.addEventListener(ADMIN_LOGOUT_EVENT, handleLogout)
    return () => window.removeEventListener(ADMIN_LOGOUT_EVENT, handleLogout)
  }, [])

  const handleSignOut = () => {
    clearAdminToken()
    queryClient.removeQueries({ queryKey: ['admin'] })
    setIsSignedIn(false)
  }

  if (!isSignedIn) return <AdminLogin onSignedIn={() => setIsSignedIn(true)} />
  return <AdminPanel onSignOut={handleSignOut} />
}

function AdminPanel({ onSignOut }: { onSignOut: () => void }) {
  const overview = useAdminOverview().data

  const stats = overview && [
    { label: 'Usuarios', value: overview.users },
    { label: 'Cuentas de Riot', value: overview.accounts },
    { label: 'Creadores aprobados', value: overview.creators },
    { label: 'Torneos sin terminar', value: overview.openTournaments },
    { label: 'Con strikes vigentes', value: overview.usersWithStrikes },
    { label: 'Fuera de torneos', value: overview.bannedUsers, alert: overview.bannedUsers > 0 },
  ]

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <div className="page-head-eyebrow">LEAGUE OF COACH</div>
          <h1>Panel de admin</h1>
        </div>
        <button type="button" className="secondary-btn" onClick={onSignOut}>
          Cerrar sesión
        </button>
      </header>

      {stats && (
        <div className="admin-stats">
          {stats.map((stat) => (
            <div key={stat.label} className={`admin-stat${stat.alert ? ' admin-stat--alert' : ''}`}>
              <span>{stat.value}</span>
              {stat.label}
            </div>
          ))}
        </div>
      )}

      <AdminUsers />
    </div>
  )
}
