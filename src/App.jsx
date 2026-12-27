import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, signInWithCredential, GoogleAuthProvider, signOut } from 'firebase/auth'
import { getFunctions, httpsCallable } from 'firebase/functions'
import {
  ArrowRight, BriefcaseBusiness, Building2, CheckCircle2, GraduationCap,
  LockKeyhole, ShieldCheck, Users, ClipboardCheck, BookOpen, Menu, X
} from 'lucide-react'
import { app as firebaseApp, auth } from './lib/firebase'
import { supabase } from './lib/supabase'

const pillars = [
  { icon: GraduationCap, title: 'Students', text: 'Find opportunities, apply, keep a digital logbook and follow your attachment progress.' },
  { icon: BriefcaseBusiness, title: 'Employers', text: 'Publish opportunities, review applicants and support workplace learning.' },
  { icon: Building2, title: 'Institutions', text: 'Verify students, approve placements and coordinate academic supervision.' },
  { icon: ShieldCheck, title: 'Insurance partners', text: 'Support policy verification and coverage checks through trusted workflows.' },
]

const activateAccount = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'activateAttachmentKenyaAccount')
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

export default function App() {
  const googleButtonRef = useRef(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [hasAccess, setHasAccess] = useState(false)
  const [checkingAccess, setCheckingAccess] = useState(false)
  const [fullName, setFullName] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [connection, setConnection] = useState('Connecting services')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [googleReady, setGoogleReady] = useState(false)

  useEffect(() => onAuthStateChanged(auth, async (nextUser) => {
    setUser(nextUser)
    setHasAccess(false)
    setError('')
    setMessage('')
    if (nextUser) {
      setFullName(nextUser.displayName || '')
      setCheckingAccess(true)
      try {
        const token = await nextUser.getIdTokenResult()
        setHasAccess(token.claims.attachment_kenya_access === true)
      } catch {
        setHasAccess(false)
      } finally {
        setCheckingAccess(false)
      }
    }
    setLoading(false)
  }), [])

  useEffect(() => {
    let active = true
    supabase.from('organizations').select('id', { head: true, count: 'exact' })
      .then(({ error: queryError }) => {
        if (!active) return
        setConnection(queryError ? 'Services configured' : 'Services connected')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (loading || user || !googleClientId || !googleButtonRef.current) return
    let active = true
    const renderGoogleButton = () => {
      if (!active || !googleButtonRef.current || !window.google?.accounts?.id) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) {
            setError('Google sign-in did not return a credential. Please try again.')
            return
          }
          setError('')
          try {
            const credential = GoogleAuthProvider.credential(response.credential)
            await signInWithCredential(auth, credential)
          } catch (err) {
            setError(err.message || 'Could not sign in with Google. Please try again.')
          }
        },
      })
      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: Math.min(380, Math.max(260, googleButtonRef.current.clientWidth || 380)),
      })
      setGoogleReady(true)
    }

    let script = document.getElementById('google-identity-services')
    if (window.google?.accounts?.id) {
      renderGoogleButton()
    } else if (script) {
      script.addEventListener('load', renderGoogleButton)
    } else {
      script = document.createElement('script')
      script.id = 'google-identity-services'
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = renderGoogleButton
      script.onerror = () => setError('Google sign-in could not load. Check your internet connection and try again.')
      document.head.appendChild(script)
    }
    return () => {
      active = false
      script?.removeEventListener?.('load', renderGoogleButton)
    }
  }, [loading, user])

  async function register() {
    if (!user) return
    setError('')
    setMessage('')
    try {
      await activateAccount({ fullName, acceptedTerms })
      await user.getIdToken(true)
      setHasAccess(true)
      const { error: insertError } = await supabase.from('student_accounts').upsert({
        firebase_uid: user.uid,
        email: user.email,
        full_name: fullName.trim(),
        profile_photo_url: user.photoURL,
      }, { onConflict: 'firebase_uid' })
      if (insertError) throw insertError
      setMessage('Your Attachment Kenya account is registered and ready.')
    } catch (err) {
      setError(err.message || 'Registration could not be completed. Please try again.')
      setHasAccess(false)
    }
  }

  async function updateProfile() {
    if (!user || !hasAccess) return
    setError('')
    setMessage('')
    const { error: updateError } = await supabase.from('student_accounts').upsert({
      firebase_uid: user.uid,
      email: user.email,
      full_name: fullName.trim() || user.displayName,
      profile_photo_url: user.photoURL,
    }, { onConflict: 'firebase_uid' })
    if (updateError) setError(updateError.message)
    else setMessage('Your student profile has been updated.')
  }

  const accountPanel = () => {
    if (loading) return <div className="auth-loading"><span className="loader" />Checking your session securely…</div>
    if (!user) return (
      <>
        <div className="auth-intro">
          <span className="eyebrow">WELCOME TO ATTACHMENT KENYA</span>
          <h2>Sign in to continue</h2>
          <p>Use your Google Account to access the platform. Your account is only activated for Attachment Kenya after registration.</p>
        </div>
        {googleClientId ? (
          <div className="google-button-wrap">
            <div ref={googleButtonRef} className="google-button" />
            {!googleReady && <span className="button-loading">Preparing secure Google sign-in…</span>}
          </div>
        ) : (
          <div className="setup-notice">
            <LockKeyhole size={18} />
            <span>Google sign-in needs its web client ID configured. Add <code>VITE_GOOGLE_CLIENT_ID</code> in Vercel to display Google's official button.</span>
          </div>
        )}
        <div className="auth-divider"><span>SECURE ACCOUNT ACCESS</span></div>
        <div className="security-note"><ShieldCheck size={18} /><span>Authentication is handled securely by Google and Firebase.</span></div>
      </>
    )
    if (checkingAccess) return <div className="auth-loading"><span className="loader" />Checking your Attachment Kenya access…</div>
    if (!hasAccess) return (
      <>
        <div className="auth-intro">
          <span className="eyebrow">ONE MORE STEP</span>
          <h2>Complete your registration</h2>
          <p>You're signed in as <strong>{user.email}</strong>. Complete these details to activate your Attachment Kenya account.</p>
        </div>
        <div className="registration-form">
          <label htmlFor="full-name">Full name</label>
          <input id="full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Enter your full name" autoComplete="name" />
          <label className="terms-row"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> <span>I agree to the Attachment Kenya terms and privacy notice.</span></label>
          <button className="action-button" onClick={register} disabled={fullName.trim().length < 2 || !acceptedTerms}>Complete registration <ArrowRight size={17} /></button>
        </div>
        <button className="text-button" onClick={() => signOut(auth)}>Sign out and use another account</button>
      </>
    )
    return (
      <>
        <div className="signed-user">
          {user.photoURL ? <img src={user.photoURL} alt="" /> : <div className="avatar-fallback">{(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}</div>}
          <div><span className="eyebrow">SIGNED IN</span><strong>{user.displayName || user.email}</strong><small>{user.email}</small></div>
          <CheckCircle2 className="verified-icon" size={22} />
        </div>
        <div className="access-state"><CheckCircle2 size={18} /><span>Your Attachment Kenya access is active.</span></div>
        <button className="action-button" onClick={updateProfile}>Create / update student profile <ArrowRight size={17} /></button>
        <button className="text-button" onClick={() => signOut(auth)}>Sign out</button>
      </>
    )
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Attachment Kenya home">
          <span className="brand-symbol"><span /></span>
          <span className="brand-name">ATTACHMENT <b>KENYA</b><small>STUDENT ATTACHMENT PLATFORM</small></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#stakeholders">Who we serve</a>
          <a href="#about">About the platform</a>
        </nav>
        <a className="header-link" href="#sign-in">Portal sign in <ArrowRight size={15} /></a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="official-label"><span className="label-mark"><ShieldCheck size={15} /></span> A CONNECTED STUDENT ATTACHMENT PLATFORM</div>
          <h1>Connecting education to <span>workplace experience.</span></h1>
          <p className="hero-lead">A coordinated digital platform helping students, learning institutions and employers manage the journey from attachment opportunities to workplace assessment.</p>
          <div className="hero-points">
            <div><CheckCircle2 size={17} /><span>Discover and apply for opportunities</span></div>
            <div><CheckCircle2 size={17} /><span>Coordinate placement and supervision</span></div>
            <div><CheckCircle2 size={17} /><span>Manage logbooks and assessments online</span></div>
          </div>
          <div className="hero-footnote"><LockKeyhole size={14} /> Secure access for each authorized stakeholder.</div>
        </div>

        <aside className="auth-card" id="sign-in">
          <div className="auth-card-top"><div className="auth-emblem"><GraduationCap size={24} /></div><span className="secure-tag"><span /> SECURE PORTAL</span></div>
          {accountPanel()}
          {message && <div className="feedback success"><CheckCircle2 size={16} />{message}</div>}
          {error && <div className="feedback error">{error}</div>}
          <p className="auth-legal">By continuing, you agree to use the platform in accordance with its terms, privacy notice and applicable institutional requirements.</p>
        </aside>
      </section>

      <section className="trust-strip" id="how-it-works">
        <div><span className="trust-number">01</span><span><b>Discover</b><small>Explore attachment opportunities</small></span></div>
        <div><span className="trust-number">02</span><span><b>Connect</b><small>Coordinate with your institution</small></span></div>
        <div><span className="trust-number">03</span><span><b>Experience</b><small>Record work and learning activities</small></span></div>
        <div><span className="trust-number">04</span><span><b>Complete</b><small>Receive assessment and records</small></span></div>
      </section>

      <section className="stakeholders" id="stakeholders">
        <div className="section-heading">
          <span className="eyebrow">A SHARED DIGITAL WORKSPACE</span>
          <h2>One journey. Every stakeholder.</h2>
          <p>Each participant has a defined role, with access limited to the information and actions they are authorized to use.</p>
        </div>
        <div className="stakeholder-grid">
          {pillars.map(({ icon: Icon, title, text }, index) => (
            <article className="stakeholder-card" key={title}>
              <div className="stakeholder-icon"><Icon size={22} /></div>
              <span className="card-index">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="platform-note" id="about">
        <div className="note-icon"><ClipboardCheck size={23} /></div>
        <div><span className="eyebrow">BUILT AROUND THE ATTACHMENT PROCESS</span><h2>More clarity from placement to completion.</h2><p>Bring applications, institutional approvals, workplace supervision, digital logbooks and final assessments into one coordinated process.</p></div>
        <a href="#sign-in">Access the portal <ArrowRight size={16} /></a>
      </section>

      <footer className="footer">
        <a className="footer-brand" href="/">ATTACHMENT <b>KENYA</b></a>
        <span>Connecting learning with practical experience.</span>
        <span>© {new Date().getFullYear()} Attachment Kenya</span>
      </footer>
    </main>
  )
}
