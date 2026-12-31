import { useCallback, useEffect, useState } from 'react'
import './App.css'
import '../features/workspace/workspace.css'
import {
  apiRequest,
  clearSession,
  getStoredSession,
  login,
  logout,
  storeSession,
} from '../shared/api/client'
import type { Session } from '../shared/api/client'
import LoginPage from '../features/auth/LoginPage'
import DashboardPage from '../features/workspace/pages/DashboardPage'
import ResourcePage from '../features/workspace/pages/ResourcePage'
import SecurityPage from '../features/workspace/pages/SecurityPage'
import WorkspaceShell from '../features/workspace/components/WorkspaceShell'
import { internalRoles, resources } from '../features/workspace/data/resources'
import type { WorkspaceProfile } from '../features/workspace/types'
import PublicWebsite from '../features/public-site/pages/PublicWebsite'

const authPaths = ['/login', '/login/', '/register/', '/verify-email', '/reset-password']
const workspacePaths = ['/workspace', '/workspace/', '/buyer/', '/shortlist/', '/rfq/', '/custom-sourcing/']
const workspaceIdleTimeoutMs = 20 * 60 * 1000
const workspaceLastActivityKey = 'vps.workspace.lastActivity'
const activityPersistIntervalMs = 10 * 1000

function normalizeWorkspacePath(path: string) {
  if (path === '/workspace/') return '/workspace'
  return path.endsWith('/') ? path : `${path}/`
}

function workspaceResourceForPath(path: string, role: WorkspaceProfile['role']) {
  const resourceId = path === '/shortlist/' ? 'buyer-saved'
    : path === '/rfq/' ? role === 'buyer' ? 'buyer-rfqs' : 'rfqs'
      : path === '/custom-sourcing/' ? role === 'buyer' ? 'buyer-custom-sourcing' : 'custom-sourcing'
        : path === '/buyer/' ? 'buyer-profile'
          : 'overview'
  return resources.some((resource) => resource.id === resourceId && resource.roles.includes(role))
    ? resourceId
    : 'overview'
}

function postLoginPath(pathname: string, search: string, role: WorkspaceProfile['role']) {
  const currentPath = normalizeWorkspacePath(pathname)
  const requestedPath = authPaths.includes(pathname)
    ? new URLSearchParams(search).get('next') ?? '/workspace'
    : currentPath
  const targetPath = normalizeWorkspacePath(requestedPath)
  if (!workspacePaths.includes(targetPath)) return '/workspace'
  if (workspaceResourceForPath(targetPath, role) === 'overview' && targetPath !== '/workspace') return '/workspace'
  return targetPath
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => getStoredSession())
  const [profile, setProfile] = useState<WorkspaceProfile | null>(null)
  const [authChecking, setAuthChecking] = useState(Boolean(getStoredSession()?.accessToken))
  const [activePage, setActivePage] = useState('overview')
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const [route, setRoute] = useState(() => window.location.pathname + window.location.search)

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path)
    setRoute(window.location.pathname + window.location.search)
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      if (profile && authPaths.includes(window.location.pathname)) {
        const target = postLoginPath(window.location.pathname, window.location.search, profile.role)
        window.history.replaceState({}, '', target)
      }
      const currentPath = normalizeWorkspacePath(window.location.pathname)
      setRoute(window.location.pathname + window.location.search)
      window.scrollTo(0, 0)
      if (profile && workspacePaths.includes(currentPath)) {
        setActivePage(workspaceResourceForPath(currentPath, profile.role))
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [profile])

  const endSession = useCallback((message = '') => {
    clearSession()
    window.sessionStorage.removeItem(workspaceLastActivityKey)
    setSession(null)
    setProfile(null)
    setActivePage('overview')
    setLoginError(message)
    navigate('/login/')
  }, [navigate])

  const loadProfile = useCallback(async (): Promise<WorkspaceProfile | null> => {
    const current = getStoredSession()
    if (!current?.accessToken) return null

    try {
      const user = await apiRequest<WorkspaceProfile>('/auth/me')
      if (!internalRoles.includes(user.role) && user.role !== 'buyer' && user.role !== 'supplier') {
        clearSession()
        setSession(null)
        setProfile(null)
        setLoginError('This account is not enabled for a VPS workspace.')
        return null
      }
      setSession(getStoredSession())
      setProfile(user)
      const currentPath = normalizeWorkspacePath(window.location.pathname)
      setActivePage(workspacePaths.includes(currentPath) ? workspaceResourceForPath(currentPath, user.role) : 'overview')
      return user
    } catch {
      endSession()
      setLoginError('Your session expired or could not be validated. Please sign in again.')
      return null
    } finally {
      setAuthChecking(false)
    }
  }, [endSession])

  const finishSignIn = useCallback(async (user: WorkspaceProfile) => {
    const pendingProductId = new URLSearchParams(window.location.search).get('saveProductId')
    if (pendingProductId && user.role === 'buyer') {
      const savedProductsPath = '/shortlist/'
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(pendingProductId)) {
        setActivePage('buyer-saved')
        navigate(`${savedProductsPath}?saveError=1`)
        return
      }
      try {
        await apiRequest(`/buyers/me/saved-products/${encodeURIComponent(pendingProductId)}`, { method: 'POST' })
        setActivePage('buyer-saved')
        navigate(`${savedProductsPath}?saved=1`)
      } catch {
        setActivePage('buyer-saved')
        navigate(`${savedProductsPath}?saveError=1`)
      }
      return
    }

    const target = postLoginPath(window.location.pathname, window.location.search, user.role)
    setActivePage(workspaceResourceForPath(target, user.role))
    navigate(target)
  }, [navigate])

  useEffect(() => {
    if (!getStoredSession()?.accessToken) return
    void Promise.resolve().then(async () => {
      const user = await loadProfile()
      if (!user) return
      if (authPaths.includes(window.location.pathname)) {
        await finishSignIn(user)
        return
      }
      if (workspacePaths.includes(normalizeWorkspacePath(window.location.pathname))) {
        const target = postLoginPath(window.location.pathname, window.location.search, user.role)
        if (target !== normalizeWorkspacePath(window.location.pathname)) navigate(target)
      }
    })
  }, [finishSignIn, loadProfile, navigate])

  const handleLogin = async (email: string, password: string, totpCode?: string) => {
    setLoginBusy(true)
    setLoginError('')
    try {
      const newSession = await login(email, password, totpCode)
      storeSession(newSession)
      window.sessionStorage.setItem(workspaceLastActivityKey, String(Date.now()))
      setSession(newSession)
      const user = await loadProfile()
      if (!user) {
        setLoginError((current) => current || 'Signed in, but the account profile could not be loaded.')
      } else {
        await finishSignIn(user)
      }
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Unable to sign in.')
    } finally {
      setLoginBusy(false)
    }
  }

  const handleAuthAction = async (path: string, payload: Record<string, unknown>) => {
    const response = await apiRequest<{ message?: string }>(path, {
      method: 'POST',
      body: JSON.stringify(payload),
    }, false)
    return response.message ?? 'Request completed.'
  }

  const handleLogout = async () => {
    setLogoutBusy(true)
    try {
      await logout()
    } finally {
      endSession()
      setLogoutBusy(false)
    }
  }

  useEffect(() => {
    if (!session || !profile) return

    let lastActivityAt = Number(window.sessionStorage.getItem(workspaceLastActivityKey))
    if (!Number.isFinite(lastActivityAt) || lastActivityAt <= 0) {
      lastActivityAt = Date.now()
      window.sessionStorage.setItem(workspaceLastActivityKey, String(lastActivityAt))
    }
    let lastPersistedAt = lastActivityAt
    let timeoutId = 0
    let expired = false

    const expireSession = () => {
      if (expired) return
      expired = true
      window.clearTimeout(timeoutId)
      void logout()
      endSession('You were signed out after 20 minutes of inactivity. Please sign in again.')
    }

    const scheduleExpiry = () => {
      window.clearTimeout(timeoutId)
      const remaining = workspaceIdleTimeoutMs - (Date.now() - lastActivityAt)
      if (remaining <= 0) {
        expireSession()
        return
      }
      timeoutId = window.setTimeout(scheduleExpiry, remaining)
    }

    const recordActivity = (event: Event) => {
      const now = Date.now()
      if (event.type === 'pointermove' && now - lastActivityAt < 1_000) return
      if (now - lastActivityAt >= workspaceIdleTimeoutMs) {
        expireSession()
        return
      }
      lastActivityAt = now
      if (now - lastPersistedAt >= activityPersistIntervalMs) {
        window.sessionStorage.setItem(workspaceLastActivityKey, String(now))
        lastPersistedAt = now
      }
      scheduleExpiry()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleExpiry()
    }

    window.addEventListener('pointerdown', recordActivity, { passive: true })
    window.addEventListener('pointermove', recordActivity, { passive: true })
    window.addEventListener('keydown', recordActivity)
    window.addEventListener('touchstart', recordActivity, { passive: true })
    window.addEventListener('scroll', recordActivity, { capture: true, passive: true })
    document.addEventListener('visibilitychange', handleVisibilityChange)
    scheduleExpiry()

    return () => {
      window.clearTimeout(timeoutId)
      window.removeEventListener('pointerdown', recordActivity)
      window.removeEventListener('pointermove', recordActivity)
      window.removeEventListener('keydown', recordActivity)
      window.removeEventListener('touchstart', recordActivity)
      window.removeEventListener('scroll', recordActivity, true)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [endSession, profile, session])

  const currentPath = new URL(route, window.location.origin).pathname
  const isAuthRoute = authPaths.includes(currentPath)
  const isWorkspaceRoute = workspacePaths.includes(normalizeWorkspacePath(currentPath))
  const navigateFromSite = useCallback((path: string) => {
    const target = new URL(path, window.location.origin)
    if (profile && authPaths.includes(target.pathname)) {
      const destination = postLoginPath(target.pathname, target.search, profile.role)
      setActivePage(workspaceResourceForPath(destination, profile.role))
      navigate(destination)
      return
    }

    const targetPath = normalizeWorkspacePath(target.pathname)
    if (profile && workspacePaths.includes(targetPath)) {
      setActivePage(workspaceResourceForPath(targetPath, profile.role))
    }
    navigate(path)
  }, [navigate, profile])

  useEffect(() => {
    if (isAuthRoute || (isWorkspaceRoute && !profile)) document.title = 'VPS Account | VPS'
    else if (isWorkspaceRoute) document.title = 'VPS Workspace | VPS'
  }, [currentPath, isAuthRoute, isWorkspaceRoute, profile])

  if (!isAuthRoute && !isWorkspaceRoute) {
    return (
      <PublicWebsite
        route={route}
        authenticated={Boolean(session && profile)}
        canSaveProducts={profile?.role === 'buyer'}
        onNavigate={navigateFromSite}
        onOpenWorkspace={() => {
          setActivePage('overview')
          navigate('/workspace')
        }}
      />
    )
  }

  if (authChecking) {
    return <div className="boot-screen"><span className="loader" />Restoring your secure session…</div>
  }

  if (!session || !profile) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onAuthAction={handleAuthAction}
        error={loginError}
        busy={loginBusy}
        onReturnToWebsite={() => navigate('/')}
      />
    )
  }

  const visibleResources = resources.filter((resource) => resource.roles.includes(profile.role))
  const activeResource = visibleResources.find((resource) => resource.id === activePage)

  return (
    <WorkspaceShell
      profile={profile}
      activePage={activePage}
      pageLabel={activeResource?.label ?? 'Overview'}
      resources={visibleResources}
      onNavigate={setActivePage}
      onLogout={handleLogout}
      logoutBusy={logoutBusy}
      onVisitWebsite={() => navigate('/')}
    >
      {activeResource?.id === 'security' ? (
        <SecurityPage
          profile={profile}
          onProfileChange={(enabled) => setProfile((current) => current ? { ...current, two_factor_enabled: enabled } : current)}
          onLogout={handleLogout}
        />
      ) : activeResource ? (
        <ResourcePage key={activeResource.id} resource={activeResource} role={profile.role} />
      ) : (
        <DashboardPage profile={profile} onNavigate={setActivePage} />
      )}
    </WorkspaceShell>
  )
}
