import { useCallback, useEffect, useState } from 'react'

interface HealthResponse {
  status: 'ok'
  service: string
  version: string
  environment: string
  uptimeSeconds: number
  database: string
}

type Health =
  | { state: 'loading' }
  | { state: 'online'; data: HealthResponse }
  | { state: 'offline'; error: string }

async function fetchHealth(): Promise<Health> {
  try {
    const res = await fetch('/api/health')
    if (!res.ok) return { state: 'offline', error: `HTTP ${res.status}` }
    return { state: 'online', data: (await res.json()) as HealthResponse }
  } catch {
    return { state: 'offline', error: 'Cannot reach the LoveMap API. Is the backend running on port 4000?' }
  }
}

/** Admin sections — implemented with role-based access control in PHASE 13. */
const SECTIONS = [
  'Overview & analytics',
  'Users',
  'Reports & safety',
  'Verification queue',
  'Photo moderation',
  'Events',
  'Subscriptions',
  'Audit log',
  'Platform settings',
]

export default function App() {
  const [health, setHealth] = useState<Health>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetchHealth().then((h) => {
      if (!cancelled) setHealth(h)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const refresh = useCallback(async () => {
    setHealth({ state: 'loading' })
    setHealth(await fetchHealth())
  }, [])

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          Love<span>Map</span> <small>Admin</small>
        </div>
        <nav>
          {SECTIONS.map((s) => (
            <button key={s} className="nav-item" disabled title="Arrives in Phase 13">
              {s}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header>
          <h1>Platform status</h1>
          <p className="muted">
            Admin login and moderation tools arrive in Phase 13. This page checks the live API.
          </p>
        </header>

        <section className="card">
          <div className="card-head">
            <span className={`dot ${health.state}`} />
            <h2>
              {health.state === 'online' ? 'API online' : health.state === 'offline' ? 'API offline' : 'Checking…'}
            </h2>
            <button className="btn" onClick={refresh} disabled={health.state === 'loading'}>
              Refresh
            </button>
          </div>

          {health.state === 'online' && (
            <dl className="grid">
              <dt>Service</dt>
              <dd>{health.data.service}</dd>
              <dt>Version</dt>
              <dd>{health.data.version}</dd>
              <dt>Environment</dt>
              <dd>{health.data.environment}</dd>
              <dt>Uptime</dt>
              <dd>{health.data.uptimeSeconds}s</dd>
              <dt>Database</dt>
              <dd>{health.data.database.replace('_', ' ')}</dd>
            </dl>
          )}
          {health.state === 'offline' && <p className="error">{health.error}</p>}
        </section>
      </main>
    </div>
  )
}
