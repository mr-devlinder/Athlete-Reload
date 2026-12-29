import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'motion/react'
import { MailCheck, X } from 'lucide-react'
import { getAuthRedirectUrl } from '../../lib/authRedirect'
import { hasSupabaseConfig, supabase } from '../../lib/supabaseClient'
import { useModalAccessibility } from '../../hooks/useModalAccessibility'
import { LandingPage } from './LandingPage'
import { AuthShell } from './AuthShell'

const authDefaults = {
  confirmPassword: '',
  email: '',
  legalConsent: false,
  password: '',
}

const brandIconBase = `${import.meta.env.BASE_URL}brand-icons/`
const pendingLegalConsentKey = 'athlete-reload-pending-legal-consent'

// Sign in and create account are their own views with their own address (#signin, #signup).
// Creating an account is: email or provider, then password (email only), then the policies.
const authViews = { '#signin': 'signin', '#signup': 'signup', '#signup-password': 'signup', '#signup-terms': 'signup' }
const readAuthView = () => authViews[window.location.hash] ?? null
const providerNames = { google: 'Google', discord: 'Discord', github: 'GitHub' }
const pageUrl = () => `${window.location.pathname}${window.location.search}`

export function AuthGate({
  initialMode = 'landing',
  onAuthenticated,
  onDemoSession,
  onOpenLegal,
  onUseRememberedSession,
  rememberedSession,
}) {
  const [mode, setMode] = useState(() => (initialMode === 'landing' && readAuthView()) || initialMode)
  const [authForm, setAuthForm] = useState(authDefaults)
  // null on the first page, then 'password' or 'terms'. The provider is null when signing up by email.
  const [signupStep, setSignupStep] = useState(null)
  const [signupProvider, setSignupProvider] = useState(null)
  const [verificationSent, setVerificationSent] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [emailNotice, setEmailNotice] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mfaChallenge, setMfaChallenge] = useState(null)
  const [mfaCode, setMfaCode] = useState('')
  const [landingVisit, setLandingVisit] = useState(0)
  const [resetForm, setResetForm] = useState({
    password: '',
    confirmPassword: '',
    signOutOtherSessions: true,
  })
  const isSigningUp = mode === 'signup'
  const isResettingPassword = mode === 'reset-password'
  const step = isSigningUp ? signupStep : null
  const canResendVerification = isSigningUp && isValidEmail(authForm.email)
  const passwordStrength = useMemo(
    () => getPasswordStrength(isResettingPassword ? resetForm.password : authForm.password),
    [authForm.password, isResettingPassword, resetForm.password],
  )

  // Browser Back and Forward move between the landing page and the account views.
  useEffect(() => {
    // Stop the browser from putting the landing page back where it was scrolled.
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const syncView = () => {
      const view = readAuthView()
      setAuthMessage('')
      setEmailNotice(null)
      if (!view) setLandingVisit((current) => current + 1)
      setMode(view ?? 'landing')
      setSignupStep(window.history.state?.signupStep ?? null)
      setSignupProvider(window.history.state?.signupProvider ?? null)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', syncView)
    return () => {
      window.removeEventListener('popstate', syncView)
      window.history.scrollRestoration = previousRestoration
    }
  }, [])

  useEffect(() => {
    if (mode !== 'signin' && mode !== 'signup') return undefined
    const timer = window.setTimeout(() => {
      const heading = document.querySelector('.auth-panel-heading h2')
      heading?.setAttribute('tabindex', '-1')
      if (document.activeElement?.tagName !== 'INPUT') heading?.focus({ preventScroll: true })
    }, 520)
    return () => window.clearTimeout(timer)
  }, [mode, step])

  // A refresh on a later page loses what was typed, so start over at the first.
  useEffect(() => {
    if (window.location.hash.startsWith('#signup-')) {
      window.history.replaceState({ fromLanding: false }, '', '#signup')
    }
  }, [])

  function openAuth(nextMode) {
    window.history.pushState({ fromLanding: true }, '', `#${nextMode}`)
    window.scrollTo({ top: 0 })
    setSignupStep(null)
    setMode(nextMode)
  }

  function switchAuth(nextMode) {
    window.history.replaceState(window.history.state, '', `#${nextMode}`)
    setAuthMessage('')
    setSignupStep(null)
    setMode(nextMode)
  }

  function openSignupStep(nextStep, provider = null) {
    const depth = (window.history.state?.depth ?? 0) + 1
    window.history.pushState({ ...window.history.state, depth, signupProvider: provider, signupStep: nextStep }, '', `#signup-${nextStep}`)
    window.scrollTo({ top: 0 })
    setAuthMessage('')
    setVerificationSent(false)
    setSignupProvider(provider)
    setSignupStep(nextStep)
  }

  function returnToLanding() {
    // Going back keeps the history clean when the landing page is behind us.
    if (window.history.state?.fromLanding) {
      window.history.go(-1 - (window.history.state.depth ?? 0))
      return
    }
    window.history.replaceState(null, '', pageUrl())
    window.scrollTo({ top: 0 })
    setLandingVisit((current) => current + 1)
    setMode('landing')
  }

  function finishSignIn(session) {
    if (readAuthView()) window.history.replaceState(null, '', pageUrl())
    onAuthenticated(session)
  }

  function updateAuthField(field, value) {
    setAuthForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  function showGenericAuthError(error) {
    if (error?.status === 429 || error?.code === 'over_email_send_rate_limit') {
      setAuthMessage('Too many confirmation emails were requested. Please wait a little while before trying again.')
      return
    }

    setAuthMessage('Unable to complete that request. Check your information and try again.')
  }

  function showEmailNotice(title, message) {
    setAuthMessage('')
    setEmailNotice({
      email: authForm.email.trim(),
      message,
      title,
    })
  }

  async function startPasswordReset() {
    setAuthMessage('')

    if (!hasSupabaseConfig) {
      setAuthMessage('Password reset is available after Supabase is connected.')
      return
    }

    if (!authForm.email) {
      setAuthMessage('Enter your email first, then request the reset link.')
      return
    }

    setIsSubmitting(true)
    const { error } = await supabase.auth.resetPasswordForEmail(authForm.email, {
      redirectTo: getAuthRedirectUrl(),
    })
    setIsSubmitting(false)

    if (error) {
      showGenericAuthError(error)
      return
    }

    showEmailNotice(
      'Check your email',
      'If an account exists for this address, a secure password reset link is on the way.',
    )
  }

  async function resendVerification() {
    setAuthMessage('')

    if (!hasSupabaseConfig) return

    if (!authForm.email) {
      setAuthMessage('Enter your email first, then resend verification.')
      return
    }

    setIsSubmitting(true)
    const { error } = await supabase.auth.resend({
      email: authForm.email,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
      },
      type: 'signup',
    })
    setIsSubmitting(false)

    if (error) {
      showGenericAuthError(error)
      return
    }

    showEmailNotice(
      'Verification email sent',
      'If verification is available for this address, a new confirmation email is on the way.',
    )
  }

  async function startMfaChallenge(session) {
    const { data, error } = await supabase.auth.mfa.listFactors()

    if (error) {
      showGenericAuthError(error)
      return
    }

    const factor = data.totp.find((item) => item.status === 'verified')

    if (!factor) {
      finishSignIn(session)
      return
    }

    const challenge = await supabase.auth.mfa.challenge({ factorId: factor.id })

    if (challenge.error) {
      showGenericAuthError()
      return
    }

    setMfaChallenge({
      challengeId: challenge.data.id,
      factorId: factor.id,
    })
    setAuthMessage('Enter the six-digit code from your authenticator app.')
  }

  async function signInWithProvider(provider) {
    setAuthMessage('')

    if (isSigningUp && !authForm.legalConsent) {
      setAuthMessage('Confirm that you are at least 16 and accept the legal terms before creating an account.')
      return
    }

    if (!hasSupabaseConfig) {
      setAuthMessage('Social sign-in is available after Supabase is connected.')
      return
    }

    setIsSubmitting(true)
    if (isSigningUp) sessionStorage.setItem(pendingLegalConsentKey, 'oauth_signup')
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getAuthRedirectUrl(),
      },
    })

    if (error) {
      sessionStorage.removeItem(pendingLegalConsentKey)
      setIsSubmitting(false)
      setAuthMessage('Unable to start social sign-in. Check that this provider is enabled in Supabase.')
    }
  }

  async function verifyMfa(event) {
    event.preventDefault()

    if (!mfaChallenge) return

    setAuthMessage('')
    setIsSubmitting(true)
    const { error } = await supabase.auth.mfa.verify({
      challengeId: mfaChallenge.challengeId,
      factorId: mfaChallenge.factorId,
      code: mfaCode,
    })

    if (error) {
      setIsSubmitting(false)
      showGenericAuthError()
      return
    }

    const { data } = await supabase.auth.getSession()
    setIsSubmitting(false)

    if (data.session) {
      finishSignIn(data.session)
    }
  }

  async function finishPasswordReset(event) {
    event.preventDefault()
    setAuthMessage('')

    if (!hasSupabaseConfig) return

    if (!isStrongEnough(resetForm.password)) {
      setAuthMessage('Choose a stronger password before saving it.')
      return
    }

    if (resetForm.password !== resetForm.confirmPassword) {
      setAuthMessage('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    const { error } = await supabase.auth.updateUser({
      password: resetForm.password,
    })

    if (error) {
      setIsSubmitting(false)
      showGenericAuthError()
      return
    }

    if (resetForm.signOutOtherSessions) {
      await supabase.auth.signOut({ scope: 'others' })
    }

    const { data } = await supabase.auth.getSession()
    setIsSubmitting(false)

    if (data.session) {
      finishSignIn(data.session)
    } else {
      setMode('signin')
      setAuthMessage('Password updated. Sign in again to continue.')
    }
  }

  async function submitAuth(event) {
    event.preventDefault()
    setAuthMessage('')

    if (isSigningUp && !step) {
      openSignupStep('password')
      return
    }

    if (step === 'password') {
      if (hasSupabaseConfig && !isStrongEnough(authForm.password)) {
        setAuthMessage('Choose a stronger password before continuing.')
        return
      }
      if (authForm.password !== authForm.confirmPassword) {
        setAuthMessage('Passwords do not match.')
        return
      }
      openSignupStep('terms')
      return
    }

    if (step === 'terms' && signupProvider) {
      await signInWithProvider(signupProvider)
      return
    }

    if (!hasSupabaseConfig) {
      if (readAuthView()) window.history.replaceState(null, '', pageUrl())
      onDemoSession(authForm.email || 'demo@athletereload.local')
      return
    }

    if (isSigningUp && !authForm.legalConsent) {
      setAuthMessage('Confirm that you are at least 16 and accept the legal terms before creating an account.')
      return
    }

    setIsSubmitting(true)

    const authRequest = isSigningUp
      ? supabase.auth.signUp({
          email: authForm.email,
          password: authForm.password,
          options: {
            data: {
              age_16_or_older_confirmed: true,
              legal_accepted_at: new Date().toISOString(),
              legal_version: '2026-08-04',
              sensitive_data_processing_consent: true,
            },
            emailRedirectTo: getAuthRedirectUrl(),
          },
        })
      : supabase.auth.signInWithPassword({
          email: authForm.email,
          password: authForm.password,
        })

    const { data, error } = await authRequest
    setIsSubmitting(false)

    if (error) {
      showGenericAuthError(error)
      return
    }

    if (isSigningUp) {
      setVerificationSent(true)
      showEmailNotice(
        'Confirm your email',
        'We sent a confirmation link to finish creating your Athlete Reload account.',
      )
      return
    }

    if (data.session) {
      await startMfaChallenge(data.session)
    }
  }

  if (mfaChallenge) {
    return (
      <AuthShell onBack={() => { setMfaChallenge(null); setMfaCode('') }}>
        <form className="au-form" onSubmit={verifyMfa}>
          <div className="auth-panel-heading"><h2>Two-factor check</h2></div>
          <label className="au-field">
            Authenticator code
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              required
              type="text"
              value={mfaCode}
            />
          </label>
          {authMessage && <p className="au-message" role="alert">{authMessage}</p>}
          <button className="lp-pill lp-pill--navy au-submit" disabled={isSubmitting || mfaCode.length < 6} type="submit">
            {isSubmitting ? 'Checking...' : 'Verify code'}
          </button>
        </form>
      </AuthShell>
    )
  }

  if (mode === 'landing') {
    return (
      <AnimatePresence initial={false}>
        <m.div
          animate={{ opacity: 1, y: 0 }}
          className="public-route-transition"
          initial={landingVisit > 0 ? { opacity: 0, y: 16 } : false}
          key="landing-route"
          transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
        >
          <LandingPage
            onCreateAccount={() => openAuth('signup')}
            onOpenLegal={onOpenLegal}
            onSignIn={() => {
              if (rememberedSession) {
                onUseRememberedSession()
                return
              }
              openAuth('signin')
            }}
          />
        </m.div>
      </AnimatePresence>
    )
  }

  if (isResettingPassword) {
    return (
      <AuthShell>
        <form className="au-form" onSubmit={finishPasswordReset}>
          <div className="auth-panel-heading"><h2>New password</h2></div>
          <label className="au-field">
            New password
            <input
              autoComplete="new-password"
              minLength={10}
              onChange={(event) => setResetForm((current) => ({ ...current, password: event.target.value }))}
              required
              type="password"
              value={resetForm.password}
            />
          </label>
          <PasswordStrength strength={passwordStrength} />
          <label className="au-field">
            Confirm password
            <input
              autoComplete="new-password"
              minLength={10}
              onChange={(event) => setResetForm((current) => ({ ...current, confirmPassword: event.target.value }))}
              required
              type="password"
              value={resetForm.confirmPassword}
            />
          </label>
          <label className="au-check">
            <input
              checked={resetForm.signOutOtherSessions}
              onChange={(event) => setResetForm((current) => ({
                ...current,
                signOutOtherSessions: event.target.checked,
              }))}
              type="checkbox"
            />
            <span>Sign out other sessions after changing password</span>
          </label>
          {authMessage && <p className="au-message" role="alert">{authMessage}</p>}
          <button className="lp-pill lp-pill--navy au-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </AuthShell>
    )
  }

  const passwordField = (field, label, autoComplete, placeholder) => (
    <label className="au-field">
      {label}
      <input
        autoComplete={autoComplete}
        minLength={10}
        onChange={(event) => updateAuthField(field, event.target.value)}
        placeholder={placeholder}
        required={hasSupabaseConfig}
        type="password"
        value={authForm[field]}
      />
    </label>
  )

  const heading = !isSigningUp ? 'Sign in' : !step ? 'Create account' : step === 'password' ? 'Set a password' : 'Terms and privacy'
  const submitLabel = !isSigningUp ? 'Sign in' : step !== 'terms' ? 'Continue' : signupProvider ? `Continue with ${providerNames[signupProvider]}` : 'Create account'

  return (
    <m.div
      animate={{ opacity: 1 }}
      className="au-route"
      initial={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <AuthShell backLabel={step ? 'Back' : 'Back to home'} onBack={step ? () => window.history.back() : returnToLanding} onHome={returnToLanding}>
        <form className="au-form" key={`${mode}-${step ?? 'start'}`} onSubmit={submitAuth}>
          <div className="auth-panel-heading">
            <h2>{heading}</h2>
            {step === 'password' && <p className="au-step-email">{authForm.email}</p>}
          </div>

          {!step && (
            <label className="au-field">
              Email
              <input
                autoComplete="email"
                onChange={(event) => updateAuthField('email', event.target.value)}
                placeholder="you@example.com"
                required={hasSupabaseConfig || isSigningUp}
                type="email"
                value={authForm.email}
              />
            </label>
          )}

          {!isSigningUp && (
            <div className="au-password">
              {passwordField('password', 'Password', 'current-password', 'Your password')}
              <button className="au-link au-forgot" onClick={startPasswordReset} type="button">Forgot password?</button>
            </div>
          )}

          {step === 'password' && (
            <>
              {/* Lets password managers save the new password under the right email. */}
              <input autoComplete="username" hidden readOnly type="email" value={authForm.email} />
              <div className="au-password">{passwordField('password', 'Password', 'new-password', 'At least 10 characters')}</div>
              <div className="au-password">{passwordField('confirmPassword', 'Confirm password', 'new-password', 'Type it again')}</div>
              {authForm.password && <PasswordStrength strength={passwordStrength} />}
            </>
          )}

          {step === 'terms' && (
            <label className="au-check">
              <input checked={authForm.legalConsent} onChange={(event) => updateAuthField('legalConsent', event.target.checked)} required type="checkbox" />
              <span>I am at least 16 and agree to the <span className="au-nowrap"><button className="au-link" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onOpenLegal('privacy') }} type="button">Privacy Policy</button>,</span> <span className="au-nowrap"><button className="au-link" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onOpenLegal('terms') }} type="button">Terms of Service</button>,</span> <span className="au-nowrap"><button className="au-link" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onOpenLegal('medical') }} type="button">Medical Disclaimer</button>,</span> and processing of the health and wellness information I choose to enter.</span>
            </label>
          )}

          {authMessage && <p className="au-message" role="alert">{authMessage}</p>}

          <button className="lp-pill lp-pill--navy au-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Working...' : submitLabel}
          </button>

          {!hasSupabaseConfig && <p className="au-note">Local demo: Supabase keys are not connected.</p>}

          {!step && (
            <>
              <div aria-label="Social sign-in options" className="au-social" role="group">
                <span>or continue with</span>
                <div>
                  {Object.entries(providerNames).map(([provider, label]) => (
                    <button
                      aria-label={`Continue with ${label}`}
                      disabled={isSubmitting}
                      key={provider}
                      onClick={() => (isSigningUp ? openSignupStep('terms', provider) : signInWithProvider(provider))}
                      type="button"
                    >
                      <img alt="" aria-hidden="true" src={`${brandIconBase}${provider}.svg`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="au-switch">
                {isSigningUp ? 'Already have an account?' : 'New to Athlete Reload?'}
                <button className="au-link" onClick={() => switchAuth(isSigningUp ? 'signin' : 'signup')} type="button">
                  {isSigningUp ? 'Sign in' : 'Create account'}
                </button>
              </p>
            </>
          )}

          {step === 'terms' && verificationSent && canResendVerification && (
            <button className="au-link au-resend" onClick={resendVerification} type="button">Resend verification email</button>
          )}
        </form>
      </AuthShell>
      {emailNotice && createPortal(
        <EmailSentDialog notice={emailNotice} onClose={() => setEmailNotice(null)} />,
        document.body,
      )}
    </m.div>
  )
}

function EmailSentDialog({ notice, onClose }) {
  const dialogRef = useModalAccessibility(true, onClose)

  return (
    <div className="au-backdrop" onMouseDown={onClose}>
      <section
        aria-describedby="auth-email-description"
        aria-labelledby="auth-email-title"
        aria-modal="true"
        className="au-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <button aria-label="Close email confirmation" className="au-close" onClick={onClose} type="button"><X aria-hidden="true" size={20} /></button>
        <MailCheck aria-hidden="true" size={34} strokeWidth={1.5} />
        <h2 id="auth-email-title">{notice.title}</h2>
        <p id="auth-email-description">{notice.message}</p>
        <strong>{notice.email}</strong>
        <p className="au-note">Open the email and follow the secure link. If it does not arrive shortly, check your spam or junk folder.</p>
        <button autoFocus className="lp-pill lp-pill--navy au-submit" onClick={onClose} type="button">Got it</button>
      </section>
    </div>
  )
}

function isValidEmail(value) {
  return /^\S+@\S+\.\S+$/.test(value.trim())
}

function PasswordStrength({ strength }) {
  return (
    <div className="password-strength">
      <span>
        <i style={{ width: `${strength.score * 25}%` }} />
      </span>
      <p>{strength.label}</p>
    </div>
  )
}

function getPasswordStrength(password) {
  let score = 0

  if (password.length >= 10) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  const label = [
    'Use at least 10 characters with a mix of letters, numbers, and symbols.',
    'Weak password',
    'Okay password',
    'Good password',
    'Strong password',
  ][score]

  return { label, score }
}

function isStrongEnough(password) {
  return getPasswordStrength(password).score >= 3
}
