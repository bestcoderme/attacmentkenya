import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { ArrowRight, BriefcaseBusiness, GraduationCap, ShieldCheck, Users } from 'lucide-react'
import { auth, googleProvider } from './lib/firebase'
import { supabase } from './lib/supabase'

const pillars = [
  { icon: GraduationCap, title: 'For students', text: 'Discover attachment opportunities, apply, maintain a digital logbook and track your progress.' },
  { icon: BriefcaseBusiness, title: 'For employers', text: 'Publish opportunities, review applications, onboard students and assess workplace performance.' },
  { icon: Users, title: 'For institutions', text: 'Verify students, approve placements, assign lecturers and monitor attachment outcomes.' },
  { icon: ShieldCheck, title: 'For insurers', text: 'Support policy verification and coverage status checks through trusted integrations.' },
]

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [connection, setConnection] = useState('Checking connection…')
  const [error, setError] = useState('')

  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser)
    setLoading(false)
  }), [])

  useEffect(() => {
    let active = true
    supabase.from('organizations').select('id', { head: true, count: 'exact' })
      .then(({ error: queryError }) => {
        if (!active) return
        setConnection(queryError ? 'Database configured; sign-in integration pending' : 'Database connected')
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

  async function createStudentProfile() {
    if (!user) return
    setError('')
    const { error: insertError } = await supabase.from('student_accounts').upsert({
      firebase_uid: user.uid,
      email: user.email,
      full_name: user.displayName,
      profile_photo_url: user.photoURL,
    }, { onConflict: 'firebase_uid' })
    if (insertError) setError(insertError.message)
  }

  return (
    <main>
      <nav className="nav">
        <a className="brand" href="#"><span className="brand-mark">AK</span><span>ATTACHMENT <b>KENYA</b></span></a>
        <div className="nav-right"><span className="status-dot" />{connection}</div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">THE NATIONAL STUDENT ATTACHMENT PLATFORM</span>
          <h1>Turn your studies into <em>real-world experience.</em></h1>
          <p>One trusted platform connecting students, universities, employers and insurance providers — from the first application to the final assessment.</p>
          <div className="hero-actions">
            {!loading && !user && <button className="primary" onClick={signIn}>Continue with Google <ArrowRight size={18} /></button>}
            {user && <button className="primary" onClick={createStudentProfile}>Create / update student profile <ArrowRight size={18} /></button>}
            {user && <button className="secondary" onClick={() => signOut(auth)}>Sign out</button>}
          </div>
          {user && <p className="signed-in">Signed in as {user.email}</p>}
          {error && <p className="error">{error}</p>}
          <small>Students can create one permanent account and link verified memberships from multiple institutions.</small>
        </div>
        <div className="hero-art" aria-label="Illustration of a student moving from education to professional experience">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="art-card"><div className="art-icon"><GraduationCap size={34} /></div><b>Learn</b><span>Build your skills</span><div className="art-line" /><div className="art-icon green"><BriefcaseBusiness size={32} /></div><b>Experience</b><span>Work with industry</span><div className="art-line" /><div className="art-icon gold"><ShieldCheck size={30} /></div><b>Get assessed</b><span>Complete your journey</span></div>
          <div className="floating-tag">STUDENT → PROFESSIONAL</div>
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
