import { useState } from 'react'
import type { FormEvent } from 'react'

type AuthMode = 'login' | 'register' | 'verify' | 'resend' | 'forgot' | 'reset'

type LoginPageProps = {
  onLogin: (email: string, password: string, totpCode?: string) => Promise<void>
  onAuthAction: (path: string, payload: Record<string, unknown>) => Promise<string>
  error: string
  busy: boolean
  onReturnToWebsite: () => void
}

export default function LoginPage({
  onLogin,
  onAuthAction,
  error,
  busy,
  onReturnToWebsite,
}: LoginPageProps) {
  const initialMode: AuthMode = window.location.pathname.endsWith('/verify-email')
    ? 'verify'
    : window.location.pathname.endsWith('/reset-password')
      ? 'reset'
      : window.location.pathname.endsWith('/register/')
        ? 'register'
        : 'login'
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [token, setToken] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const requiresTotp = /2fa|two-factor|authenticator/i.test(error)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await onLogin(
      String(form.get('email')),
      String(form.get('password')),
      String(form.get('totpCode') || '') || undefined,
    )
  }

  const changeMode = (next: AuthMode) => {
    setMode(next)
    setActionError('')
    setActionSuccess('')
  }

  const submitAction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    let path = ''
    let payload: Record<string, unknown> = {}

    if (mode === 'register') {
      path = '/auth/register'
      payload = {
        companyName: value('companyName'),
        contactPerson: value('contactPerson'),
        email: value('email'),
        phone: value('phone'),
        country: value('country'),
        website: value('website') || undefined,
        businessType: value('businessType'),
        productInterest: value('productInterest') || undefined,
        address: value('address') || undefined,
        password: value('password'),
        termsAccepted: form.get('termsAccepted') === 'on',
        privacyAccepted: form.get('privacyAccepted') === 'on',
      }
    } else if (mode === 'verify') {
      path = '/auth/verify-email'
      payload = { token: value('token') }
    } else if (mode === 'resend') {
      path = '/auth/resend-verification'
      payload = { email: value('email') }
    } else if (mode === 'forgot') {
      path = '/auth/forgot-password'
      payload = { email: value('email') }
    } else if (mode === 'reset') {
      path = '/auth/reset-password'
      payload = { token: value('token'), newPassword: value('newPassword') }
    }

    setActionBusy(true)
    setActionError('')
    setActionSuccess('')
    try {
      const message = await onAuthAction(path, payload)
      if (mode === 'verify' || mode === 'reset') {
        setMode('login')
        setActionSuccess(message)
      } else {
        setActionSuccess(message)
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The request could not be completed.')
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-aside">
        <div className="brand brand-light"><span className="brand-mark">V</span><span>variant<span className="brand-muted"> sourcing</span></span></div>
        <div className="login-aside-copy">
          <div className="eyebrow"><span className="eyebrow-line" />VPS OPERATIONS PLATFORM</div>
          <h1>Good sourcing<br /><em>starts here.</em></h1>
          <p>Bring every buyer, product, and order into one clear view.</p>
          <div className="login-art" aria-hidden="true">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-card card-one"><span className="art-dot" /><span /><span /></div>
            <div className="art-card card-two"><span className="art-chart"><i /><i /><i /><i /><i /></span></div>
            <div className="art-sphere" />
          </div>
        </div>
        <div className="aside-footer"><span>Built for the business of making.</span><span>© VPS</span></div>
      </section>
      <section className="login-main">
        <div className="login-form-wrap">
          <div className="login-mobile-brand brand"><span className="brand-mark">V</span><span>variant<span className="brand-muted"> sourcing</span></span></div>
          <div className="form-kicker">{mode === 'register' ? 'BUYER REGISTRATION' : mode === 'login' ? 'VPS ACCOUNT ACCESS' : 'ACCOUNT HELP'}</div>
          <h2>{mode === 'register' ? 'Create a buyer account' : mode === 'verify' ? 'Verify your email' : mode === 'resend' ? 'Resend verification' : mode === 'forgot' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : 'Welcome back'}</h2>
          <p className="login-subtitle">{mode === 'register' ? 'Set up your company profile to request products and quotations.' : mode === 'login' ? 'Sign in to your VPS workspace to continue.' : 'Follow the secure account recovery steps.'}</p>
          {mode === 'login' ? (
            <>
              <form className="login-form" autoComplete="on" onSubmit={(event) => void submit(event)}>
                <label htmlFor="email">Email address</label>
                <div className="input-wrap"><span className="input-icon">@</span><input id="email" name="email" type="email" autoComplete="username" placeholder="you@company.com" required /></div>
                <div className="password-label"><label htmlFor="password">Password</label><button className="inline-link" type="button" onClick={() => changeMode('forgot')}>Forgot password?</button></div>
                <div className="input-wrap"><span className="input-icon lock-icon">⌑</span><input id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required /></div>
                {requiresTotp && <>
                  <label htmlFor="totpCode">Authenticator code</label>
                  <div className="input-wrap"><span className="input-icon">◇</span><input id="totpCode" name="totpCode" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="6-digit code" required /></div>
                </>}
                {error && <div className="form-error" role="alert">{error}</div>}
                <button className="primary-button login-submit" type="submit" disabled={busy}>
                  {busy ? <><span className="button-spinner" />Signing in…</> : <>Sign in <span aria-hidden="true">→</span></>}
                </button>
              </form>
              <div className="auth-alternatives"><span>New to VPS?</span><button className="inline-link" type="button" onClick={() => changeMode('register')}>Create a buyer account</button></div>
            </>
          ) : (
            <form className={`login-form ${mode === 'register' ? 'register-form' : ''}`} onSubmit={(event) => void submitAction(event)}>
              {mode === 'register' && <>
                <label htmlFor="companyName">Company name</label><input className="plain-input" id="companyName" name="companyName" required />
                <label htmlFor="contactPerson">Contact person</label><input className="plain-input" id="contactPerson" name="contactPerson" required />
                <label htmlFor="email">Work email</label><input className="plain-input" id="email" name="email" type="email" required />
                <label htmlFor="phone">Phone number</label><input className="plain-input" id="phone" name="phone" type="tel" required />
                <label htmlFor="country">Country</label><input className="plain-input" id="country" name="country" required />
                <label htmlFor="businessType">Business type</label><select className="plain-input" id="businessType" name="businessType" defaultValue="Importer" required>{['Importer', 'Wholesaler', 'Retailer', 'Distributor', 'Brand Owner', 'Interior Designer', 'Hospitality Business', 'Other'].map((item) => <option key={item}>{item}</option>)}</select>
                <label htmlFor="website">Website (optional)</label><input className="plain-input" id="website" name="website" type="url" placeholder="https://example.com" />
                <label htmlFor="productInterest">Products of interest (optional)</label><input className="plain-input" id="productInterest" name="productInterest" />
                <label htmlFor="address">Business address (optional)</label><textarea className="plain-input" id="address" name="address" rows={2} />
                <label htmlFor="password">Create password</label><input className="plain-input" id="password" name="password" type="password" minLength={8} pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" title="At least 8 characters, including a letter and number." autoComplete="new-password" required />
                <label className="consent-row"><input name="termsAccepted" type="checkbox" required />I accept the Terms of Service.</label>
                <label className="consent-row"><input name="privacyAccepted" type="checkbox" required />I accept the Privacy Policy.</label>
              </>}
              {(mode === 'verify' || mode === 'reset') && <>
                <label htmlFor="token">Verification token</label><input className="plain-input" id="token" name="token" value={token} onChange={(event) => setToken(event.target.value)} required />
              </>}
              {(mode === 'resend' || mode === 'forgot') && <>
                <label htmlFor="email">Email address</label><input className="plain-input" id="email" name="email" type="email" autoComplete="email" required />
              </>}
              {mode === 'reset' && <>
                <label htmlFor="newPassword">New password</label><input className="plain-input" id="newPassword" name="newPassword" type="password" minLength={8} pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" title="At least 8 characters, including a letter and number." autoComplete="new-password" required />
              </>}
              {actionError && <div className="form-error" role="alert">{actionError}</div>}
              {actionSuccess && <div className="action-success" role="status">{actionSuccess}</div>}
              <button className="primary-button login-submit" type="submit" disabled={actionBusy}>
                {actionBusy ? <><span className="button-spinner" />Please wait…</> : <>{mode === 'register' ? 'Create account' : mode === 'verify' ? 'Verify email' : mode === 'resend' ? 'Resend email' : mode === 'forgot' ? 'Send reset instructions' : 'Save new password'} <span aria-hidden="true">→</span></>}
              </button>
            </form>
          )}
          {mode !== 'login' && <button className="inline-link back-to-login" type="button" onClick={() => changeMode('login')}>← Back to sign in</button>}
          {mode === 'verify' && <button className="inline-link back-to-login" type="button" onClick={() => changeMode('resend')}>Resend verification instructions</button>}
          {mode === 'login' && actionSuccess && <div className="action-success" role="status">{actionSuccess}</div>}
          <div className="login-note"><span className="note-shield">◆</span><span>Your account is protected by VPS role-based access.</span></div>
          <button className="inline-link back-to-login" type="button" onClick={onReturnToWebsite}>← Back to VPS website</button>
        </div>
        <div className="login-bottom">Need staff access? Contact your VPS administrator.</div>
      </section>
    </main>
  )
}
