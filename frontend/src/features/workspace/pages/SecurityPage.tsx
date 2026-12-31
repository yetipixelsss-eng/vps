import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../../../shared/api/client'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Role } from '../types'

type SecurityProfile = {
  email: string
  role: Role
  two_factor_enabled: boolean
}

type ActiveSession = {
  id: string
  user_agent: string | null
  ip_address: string | null
  created_at: string
  expires_at: string
}

type SessionList = {
  items: ActiveSession[]
  total: number
}

type SetupResponse = {
  secret: string
  otpauthUrl: string
}

export default function SecurityPage({
  profile,
  onProfileChange,
  onLogout,
}: {
  profile: SecurityProfile
  onProfileChange: (enabled: boolean) => void
  onLogout: () => void | Promise<void>
}) {
  const [sessions, setSessions] = useState<ActiveSession[]>([])
  const [sessionTotal, setSessionTotal] = useState(0)
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [setup, setSetup] = useState<SetupResponse | null>(null)
  const [totpCode, setTotpCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canManageTwoFactor = profile.role === 'admin' || profile.role === 'super_admin'

  const loadSessions = useCallback(async (isActive: () => boolean = () => true) => {
    try {
      const result = await apiRequest<SessionList>('/auth/sessions?page=1&limit=10')
      if (!isActive()) return
      setSessions(result.items)
      setSessionTotal(result.total)
    } catch (loadError) {
      if (isActive()) setSessionError(loadError instanceof Error ? loadError.message : 'Could not load active sessions.')
    } finally {
      if (isActive()) setLoadingSessions(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => loadSessions(() => active))
    return () => { active = false }
  }, [loadSessions])

  const refreshSessions = () => {
    setLoadingSessions(true)
    setSessionError('')
    void loadSessions()
  }

  const beginSetup = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setSetup(await apiRequest<SetupResponse>('/auth/2fa/setup', { method: 'POST' }))
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not start two-factor setup.')
    } finally {
      setBusy(false)
    }
  }

  const enableTwoFactor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await apiRequest('/auth/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ totpCode }),
      })
      setSetup(null)
      setTotpCode('')
      onProfileChange(true)
      setNotice('Two-factor authentication is enabled.')
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not enable two-factor authentication.')
    } finally {
      setBusy(false)
    }
  }

  const disableTwoFactor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await apiRequest('/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password, totpCode }),
      })
      setPassword('')
      setTotpCode('')
      onProfileChange(false)
      setNotice('Two-factor authentication is disabled.')
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not disable two-factor authentication.')
    } finally {
      setBusy(false)
    }
  }

  const revokeSessions = async () => {
    if (!window.confirm('Revoke all refresh sessions? This device will sign out; access tokens on other devices may remain valid until they expire.')) return
    setBusy(true)
    setError('')
    try {
      await apiRequest('/auth/logout-all', { method: 'POST' })
      await onLogout()
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not revoke active sessions.')
      setBusy(false)
    }
  }

  return (
    <section className="content-area resource-content">
      <div className="resource-heading">
        <div>
          <div className="date-label">ACCOUNT</div>
          <h1>Security</h1>
          <p className="page-subtitle">Manage two-factor authentication and signed-in devices for {profile.email}.</p>
        </div>
      </div>

      {(error || notice) && (
        <div className={`success-notice ${error ? 'notice-error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error ? '!' : '✓'}</span>{error || notice}
          <button type="button" aria-label="Dismiss message" onClick={() => { setError(''); setNotice('') }}>×</button>
        </div>
      )}

      <div className="security-grid">
        <section className="panel security-card">
          <div className="panel-heading">
            <div><div className="panel-kicker">SIGN-IN PROTECTION</div><h2>Two-factor authentication</h2></div>
            <span className={`boolean-pill ${profile.two_factor_enabled}`}>{profile.two_factor_enabled ? 'Enabled' : 'Not enabled'}</span>
          </div>
          <p className="security-description">
            An authenticator code adds another verification step when signing in.
          </p>
          {!canManageTwoFactor ? (
            <p className="security-restriction">The backend currently allows only administrators to configure two-factor authentication. Contact an administrator for help.</p>
          ) : profile.two_factor_enabled ? (
            <form className="security-form" onSubmit={disableTwoFactor}>
              <label className="form-field">
                <span>Current password <b>*</b></span>
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
              </label>
              <label className="form-field">
                <span>Authenticator code <b>*</b></span>
                <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={totpCode} onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" required />
              </label>
              <button className="secondary-button" type="submit" disabled={busy || totpCode.length !== 6}>Disable two-factor authentication</button>
            </form>
          ) : setup ? (
            <form className="security-form" onSubmit={enableTwoFactor}>
              <div className="security-secret">
                <strong>Authenticator setup key</strong>
                <code>{setup.secret}</code>
                <small>Enter this key in your authenticator app, then verify the current six-digit code below. Keep the key private.</small>
              </div>
              <label className="form-field">
                <span>Authenticator code <b>*</b></span>
                <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={totpCode} onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" required />
              </label>
              <div className="security-actions">
                <button className="primary-button" type="submit" disabled={busy || totpCode.length !== 6}>{busy ? 'Verifying…' : 'Verify and enable'}</button>
                <button className="secondary-button" type="button" disabled={busy} onClick={() => { setSetup(null); setTotpCode('') }}>Cancel</button>
              </div>
            </form>
          ) : (
            <button className="primary-button" type="button" onClick={beginSetup} disabled={busy}>{busy ? 'Starting…' : 'Set up authenticator'}</button>
          )}
        </section>

        <section className="panel security-card">
          <div className="panel-heading">
            <div><div className="panel-kicker">SESSION CONTROL</div><h2>Active sessions</h2></div>
            <button className="secondary-button" type="button" onClick={() => void refreshSessions()} disabled={loadingSessions}><SiteIcon name="refresh" size={16} /> Refresh</button>
          </div>
          <p className="security-description">These devices have valid refresh sessions. Revocation ends refresh-token access; existing access tokens on other devices may remain valid until they expire.</p>
          {sessionError ? (
            <div className="security-session-error" role="alert">{sessionError}</div>
          ) : loadingSessions ? (
            <div className="table-loading"><span className="loader" />Loading sessions…</div>
          ) : sessions.length === 0 ? (
            <div className="security-empty">No active sessions found.</div>
          ) : (
            <div className="security-sessions">
              {sessions.map((item) => (
                <div className="security-session" key={item.id}>
                  <span className="security-session-icon"><SiteIcon name="account" size={17} /></span>
                  <div><strong>{item.user_agent || 'Unknown device'}</strong><small>{item.ip_address || 'IP unavailable'} · Signed in {formatDate(item.created_at)} · Expires {formatDate(item.expires_at)}</small></div>
                </div>
              ))}
            </div>
          )}
          <div className="security-session-footer">
            <span>{sessionTotal} active {sessionTotal === 1 ? 'session' : 'sessions'}</span>
            <button className="text-action" type="button" onClick={() => void revokeSessions()} disabled={busy || sessionTotal === 0}>Revoke all refresh sessions</button>
          </div>
        </section>
      </div>
    </section>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'unknown date' : date.toLocaleString()
}
