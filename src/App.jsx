import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { ArrowRight, BriefcaseBusiness, GraduationCap, ShieldCheck, Users, UserRound, Phone, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { app, auth, googleProvider } from './lib/firebase'
import { supabase } from './lib/supabase'

const pillars = [
  { icon: GraduationCap, title: 'For students', text: 'Discover attachment opportunities, apply, maintain a digital logbook and track your progress.' },
  { icon: BriefcaseBusiness, title: 'For employers', text: 'Publish opportunities, review applications, onboard students and assess workplace performance.' },
  { icon: Users, title: 'For institutions', text: 'Verify students, approve placements, assign lecturers and monitor attachment outcomes.' },
  { icon: ShieldCheck, title: 'For insurers', text: 'Support policy verification and coverage status checks through trusted integrations.' },
]

const activateAccount = httpsCallable(getFunctions(app, 'europe-west1'), 'activateAttachmentKenyaAccount')

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [hasAccess, setHasAccess] = useState(false)
  const [checkingAccess, setCheckingAccess] = useState(false)
  const [saving, setSaving] = useState(false)
  const [authMode, setAuthMode] = useState('register')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [studentAccountId, setStudentAccountId] = useState('')
  const [institutions, setInstitutions] = useState([])
  const [linkRequests, setLinkRequests] = useState([])
  const [institutionId, setInstitutionId] = useState('')
  const [admissionNumber, setAdmissionNumber] = useState('')
  const [facultyName, setFacultyName] = useState('')
  const [departmentName, setDepartmentName] = useState('')
  const [programmeName, setProgrammeName] = useState('')
  const [yearOfStudy, setYearOfStudy] = useState('')
  const [semester, setSemester] = useState('')
  const [connection, setConnection] = useState('Checking connection…')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadInstitutionData(accountId) {
    const [{ data: directory, error: directoryError }, { data: requests, error: requestsError }] = await Promise.all([
      supabase.from('organizations')
        .select('id, legal_name, display_name, verification_status, institutions(institution_code, institution_type)')
        .eq('organization_type', 'institution')
        .order('display_name'),
      supabase.from('institution_link_requests')
        .select('id, institution_id, admission_number, submitted_details, status, created_at')
        .eq('student_id', accountId)
        .order('created_at', { ascending: false }),
    ])
    if (directoryError) throw directoryError
    if (requestsError) throw requestsError
    setInstitutions(directory || [])
    setLinkRequests(requests || [])
    if (!institutionId && directory?.length) setInstitutionId(directory[0].id)
  }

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
        const allowed = token.claims.attachment_kenya_access === true
        setHasAccess(allowed)
        if (allowed) {
          const { data, error: accountError } = await supabase.from('student_accounts')
            .select('id, full_name, phone').eq('firebase_uid', nextUser.uid).maybeSingle()
          if (accountError) throw accountError
          if (data) {
            setStudentAccountId(data.id)
            setFullName(data.full_name || nextUser.displayName || '')
            setPhone(data.phone || '')
            await loadInstitutionData(data.id)
          }
        }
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

  async function signIn() {
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      setError(err.message || 'Could not sign in. Please try again.')
    }
  }


  async function submitEmailPassword() {
    setError('')
    setMessage('')
    if (!authEmail.trim() || authPassword.length < 8) {
      setError('Enter a valid email and a password with at least 8 characters.')
      return
    }
    if (authMode === 'register' && authPassword !== confirmPassword) {
      setError('Your passwords do not match. Please check and try again.')
      return
    }
    setSaving(true)
    try {
      if (authMode === 'register') {
        const credential = await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword)
        await sendEmailVerification(credential.user)
        setMessage('Account created. Check your inbox and verify your email before completing your student profile.')
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword)
      }
    } catch (err) {
      const messages = {
        'auth/email-already-in-use': 'An account already exists with this email. Sign in instead.',
        'auth/invalid-credential': 'Email or password is incorrect.',
        'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
      }
      setError(messages[err.code] || err.message || 'Authentication could not be completed.')
    } finally {
      setSaving(false)
    }
  }

  async function resendVerification() {
    if (!user) return
    try {
      await sendEmailVerification(user)
      setMessage('A new verification email has been sent.')
      setError('')
    } catch (err) {
      setError(err.message || 'Could not send verification email.')
    }
  }

  async function resetPassword() {
    if (!authEmail.trim()) {
      setError('Enter your email address first.')
      return
    }
    try {
      await sendPasswordResetEmail(auth, authEmail.trim())
      setMessage('Password reset instructions have been sent to your email.')
      setError('')
    } catch (err) {
      setError(err.message || 'Could not send password reset email.')
    }
  }

  async function submitInstitutionLinkRequest() {
    setError('')
    setMessage('')
    if (!studentAccountId) {
      setError('Your student account is still loading. Please refresh and try again.')
      return
    }
    if (!institutionId || !admissionNumber.trim() || !facultyName.trim() || !departmentName.trim() || !programmeName.trim() || !yearOfStudy || !semester.trim()) {
      setError('Complete all institution and academic details before submitting.')
      return
    }
    setSaving(true)
    try {
      const { error: requestError } = await supabase.from('institution_link_requests').insert({
        student_id: studentAccountId,
        institution_id: institutionId,
        admission_number: admissionNumber.trim(),
        verification_method: 'admin_review',
        submitted_details: {
          faculty: facultyName.trim(),
          department: departmentName.trim(),
          programme: programmeName.trim(),
          year_of_study: Number(yearOfStudy),
          semester: semester.trim(),
        },
      })
      if (requestError) throw requestError
      await loadInstitutionData(studentAccountId)
      setMessage('Your institution-link request has been submitted. Chuka University must verify your details before your membership becomes active.')
      setAdmissionNumber('')
    } catch (err) {
      setError(err.message || 'Could not submit your institution-link request.')
    } finally {
      setSaving(false)
    }
  }

  async function saveStudentAccount() {
    if (!user) return
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (!/^\\+?[0-9\\s()-]{9,16}$/.test(phone.trim())) {
      setError('Enter a valid phone number, including your country code where possible.')
      return
    }
    setError('')
    setMessage('')
    setSaving(true)
    try {
      const usesPassword = user.providerData.some((provider) => provider.providerId === 'password')
      if (usesPassword && !user.emailVerified) {
        throw new Error('Please verify your email address first. Open the verification link we sent to your inbox, then sign in again.')
      }
      if (!hasAccess) {
        await activateAccount({ fullName: fullName.trim(), acceptedTerms })
        await user.getIdToken(true)
      }
      const { data: savedAccount, error: saveError } = await supabase.from('student_accounts').upsert({
        firebase_uid: user.uid,
        email: user.email,
        full_name: fullName.trim(),
        phone: phone.trim(),
        profile_photo_url: user.photoURL,
      }, { onConflict: 'firebase_uid' }).select('id').single()
      if (saveError) throw saveError
      setStudentAccountId(savedAccount.id)
      await loadInstitutionData(savedAccount.id)
      setHasAccess(true)
      setMessage(hasAccess ? 'Your student account details have been updated.' : 'Your Attachment Kenya account is registered. Next, link your institution.')
    } catch (err) {
      setError(err.message || 'Your account could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main>
      <nav className="nav">
        <a className="brand" href="#" aria-label="Attachment Kenya by Enemind"><img className="brand-logo" src="/enemind-logo.webp?v=2" alt="Enemind" onError={(event) => { event.currentTarget.style.display = "none" }} /><span className="brand-divider" /><span className="brand-product">ATTACHMENT <b>KENYA</b><small>by Enemind</small></span></a>
        <div className="nav-right"><span className="status-dot" />{connection}</div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">THE NATIONAL STUDENT ATTACHMENT PLATFORM</span>
          <h1>Turn your studies into <em>real-world experience.</em></h1>
          <p>One trusted platform connecting students, universities, employers and insurance providers — from the first application to the final assessment.</p>
          <div className="hero-benefits">
            <div><span className="benefit-icon"><GraduationCap size={18} /></span><span><b>Find opportunities</b><small>Discover relevant placements</small></span></div>
            <div><span className="benefit-icon"><BriefcaseBusiness size={18} /></span><span><b>Manage your attachment</b><small>Applications, logbook and reports</small></span></div>
            <div><span className="benefit-icon"><ShieldCheck size={18} /></span><span><b>Verified progress</b><small>Stay connected to your institution</small></span></div>
          </div>
        </div>
        <div className="hero-auth">
          <div className="hero-actions">

            {!loading && !user && (
              <div className="registration-panel auth-panel">
                <span className="eyebrow">GET STARTED</span>
                <h2 className="auth-title">{authMode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
                <button className="google-button" onClick={signIn} type="button" aria-label="Continue with Google">
                  <svg className="google-logo" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.96 46.98 31.84 46.98 24.55Z"/>
                    <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.9 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
                  </svg>
                  <span>Continue with Google</span>
                </button>
                <div className="auth-divider"><span>OR USE EMAIL</span></div>
                <div className="auth-tabs">
                  <button className={authMode === 'register' ? 'active' : ''} onClick={() => { setAuthMode('register'); setConfirmPassword(''); setShowPassword(false); setShowConfirmPassword(false); setError(''); setMessage('') }}>Create account</button>
                  <button className={authMode === 'login' ? 'active' : ''} onClick={() => { setAuthMode('login'); setConfirmPassword(''); setShowPassword(false); setShowConfirmPassword(false); setError(''); setMessage('') }}>Sign in</button>
                </div>
                <label htmlFor="auth-email">Email address</label>
                <input id="auth-email" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" />
                <label htmlFor="auth-password">Password</label>
                <div className="password-field">
                  <input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="At least 8 characters" />
                  <button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {authMode === 'register' && (
                  <>
                    <label htmlFor="confirm-password">Confirm password</label>
                    <div className="password-field">
                      <input id="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" />
                      <button className="password-toggle" type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} title={showConfirmPassword ? 'Hide password' : 'Show password'}>
                        {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {confirmPassword && authPassword !== confirmPassword && <span className="password-mismatch">Passwords do not match.</span>}
                  </>
                )}
                <button className="primary form-submit" onClick={submitEmailPassword} disabled={saving || !authEmail.trim() || authPassword.length < 8 || (authMode === 'register' && (!confirmPassword || authPassword !== confirmPassword))}>
                  {saving ? 'Please wait…' : authMode === 'register' ? 'Create account with email' : 'Sign in with email'} <ArrowRight size={17} />
                </button>
                <button className="text-button forgot-password" type="button" onClick={resetPassword}>Forgot password?</button>
              </div>
            )}
            {user && checkingAccess && <span className="signed-in">Checking your secure account…</span>}
            {user && !checkingAccess && (
              <div className="registration-panel">
                <div className="registration-heading">
                  <div className="registration-avatar">{user.photoURL ? <img src={user.photoURL} alt="" /> : <UserRound size={20} />}</div>
                  <div><span className="eyebrow">{hasAccess ? 'STUDENT ACCOUNT' : 'STEP 1 · CREATE YOUR ACCOUNT'}</span><strong>{user.email}</strong></div>
                </div>
                <p className="form-description">{hasAccess ? 'Keep your contact details up to date.' : 'Your Google sign-in is ready. Add your details to create your permanent Attachment Kenya account.'}</p>
                <label htmlFor="full-name">Full name</label>
                <input id="full-name" autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Enter your full name" />
                <label htmlFor="phone-number">Phone number</label>
                <input id="phone-number" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+254 7XX XXX XXX" />
                {!hasAccess && <label className="terms-row"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> <span>I agree to the Attachment Kenya terms and privacy notice.</span></label>}
                <button className="primary form-submit" onClick={saveStudentAccount} disabled={saving || fullName.trim().length < 2 || !phone.trim() || (!hasAccess && !acceptedTerms)}>
                  {saving ? 'Saving your account…' : hasAccess ? 'Save profile details' : 'Create student account'} <ArrowRight size={17} />
                </button>
                {hasAccess && (
                  <div className="institution-link-panel">
                    <div className="institution-section-title">
                      <span className="eyebrow">STEP 2 · INSTITUTION LINKING</span>
                      <h3>Connect your university</h3>
                      <p>Enter the academic details your institution will use to verify your student status.</p>
                    </div>
                    <label htmlFor="institution-select">Institution</label>
                    <select id="institution-select" value={institutionId} onChange={(event) => setInstitutionId(event.target.value)}>
                      <option value="">Select your institution</option>
                      {institutions.map((institution) => <option key={institution.id} value={institution.id}>{institution.display_name || institution.legal_name}</option>)}
                    </select>
                    <label htmlFor="admission-number">Admission / registration number</label>
                    <input id="admission-number" value={admissionNumber} onChange={(event) => setAdmissionNumber(event.target.value)} placeholder="e.g. CU/XXXX/XX" />
                    <label htmlFor="faculty-name">Faculty / School</label>
                    <input id="faculty-name" value={facultyName} onChange={(event) => setFacultyName(event.target.value)} placeholder="Enter your faculty or school" />
                    <label htmlFor="department-name">Department</label>
                    <input id="department-name" value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} placeholder="Enter your department" />
                    <label htmlFor="programme-name">Course / programme</label>
                    <input id="programme-name" value={programmeName} onChange={(event) => setProgrammeName(event.target.value)} placeholder="e.g. Bachelor of Science in ..." />
                    <div className="academic-fields">
                      <div><label htmlFor="year-study">Year of study</label><select id="year-study" value={yearOfStudy} onChange={(event) => setYearOfStudy(event.target.value)}><option value="">Select year</option>{[1,2,3,4,5,6,7].map((year) => <option key={year} value={year}>Year {year}</option>)}</select></div>
                      <div><label htmlFor="semester">Semester</label><input id="semester" value={semester} onChange={(event) => setSemester(event.target.value)} placeholder="e.g. Semester 1" /></div>
                    </div>
                    <button className="primary form-submit" onClick={submitInstitutionLinkRequest} disabled={saving || !institutionId || !admissionNumber.trim() || !facultyName.trim() || !departmentName.trim() || !programmeName.trim() || !yearOfStudy || !semester.trim()}>
                      {saving ? 'Submitting request…' : 'Submit for institution verification'} <ArrowRight size={17} />
                    </button>
                    <p className="institution-disclaimer">Your details remain pending until the institution reviews and confirms them. Selecting an institution does not verify your enrollment.</p>
                    {linkRequests.length > 0 && <div className="link-request-list"><strong>Your institution requests</strong>{linkRequests.map((request) => <div className="link-request-item" key={request.id}><span><b>{institutions.find((item) => item.id === request.institution_id)?.display_name || 'Institution'}</b><small>{request.admission_number} · {new Date(request.created_at).toLocaleDateString()}</small></span><span className={`request-status status-${request.status}`}>{request.status}</span></div>)}</div>}
                  </div>
                )}
                <button className="text-button" onClick={() => signOut(auth)}>Sign out</button>
              </div>
            )}
          </div>
          {message && <p className="success">{message}</p>}
          {error && <p className="error">{error}</p>}
          <small>One permanent account can link verified memberships from multiple institutions. Signing in alone does not grant Attachment Kenya access.</small>
        </div>
      </section>
      <section className="pillars">
        <div className="section-heading"><span className="eyebrow">ONE CONNECTED ECOSYSTEM</span><h2>Every stakeholder. One journey.</h2><p>Each organization gets its own secure workspace and only accesses the information it is authorized to see.</p></div>
        <div className="pillar-grid">{pillars.map(({ icon: Icon, title, text }) => <article className="pillar" key={title}><div className="pillar-icon"><Icon size={23} /></div><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>
      <footer><span>© {new Date().getFullYear()} Attachment Kenya</span><span>Connecting education to opportunity.</span></footer>
    </main>
  )
}
