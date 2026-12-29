import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Activity, ArrowUpRight, ChartColumn, Menu, Moon, Plus, Utensils, X } from 'lucide-react'
import '@fontsource-variable/geist'
import '@fontsource-variable/genos'
import appLogo from '../assets/athlete-reload-logo-transparent.png'
import runnerWide from '../assets/landing/runner-wide.webp'
import runnerTall from '../assets/landing/runner-tall.webp'
import sleepImage from '../assets/landing/card-sleep.webp'
import fuelImage from '../assets/landing/card-fuel.webp'
import loadImage from '../assets/landing/card-load.webp'
import recoveryImage from '../assets/landing/card-recovery.webp'

const sections = [
  ['overview', 'Overview'],
  ['app', 'Inside the app'],
  ['faq', 'FAQ'],
]

const moments = [
  {
    id: 'morning',
    time: 'Morning',
    Icon: Moon,
    title: 'Wake up knowing how hard to go',
    image: sleepImage,
    body: 'A short check-in reads sleep, fatigue, soreness, and stress against the session ahead.',
    stats: [['Sleep', '7h 40m'], ['Fatigue', 'Low'], ['Today', 'Ready']],
  },
  {
    id: 'midday',
    time: 'Midday',
    Icon: Utensils,
    title: 'Fuel the work that is actually coming',
    image: fuelImage,
    body: 'Food and fluid timing follow your schedule, so game day looks different from a rest day.',
    stats: [['Next meal', '12:30'], ['Water', '48 oz'], ['Practice', '4:00']],
  },
  {
    id: 'training',
    time: 'Training',
    Icon: ChartColumn,
    title: 'See the week before it catches up to you',
    image: loadImage,
    body: 'Time and effort from each session add up to a load you can compare with your own normal.',
    stats: [['This week', 'Moderate'], ['Sessions', '4'], ['Next', 'Strength']],
  },
  {
    id: 'evening',
    time: 'Evening',
    Icon: Activity,
    title: 'Recover in the order that matters',
    image: recoveryImage,
    body: 'Soreness, pain, and time available shape a routine. Pain never disappears inside a score.',
    stats: [['First', 'Easy movement'], ['Then', 'Refuel'], ['Tonight', 'Sleep']],
  },
]

const day = [
  ['7:10', 'Check-in', 'done'],
  ['12:30', 'Fuel window', 'done'],
  ['4:00', 'Practice', 'now'],
  ['6:15', 'Checkout', 'next'],
  ['8:00', 'Recovery', 'next'],
]

const week = [['M', 46], ['T', 68], ['W', 34], ['T', 82], ['F', 56], ['S', 20], ['S', 12]]

const faqs = [
  ['Do I need a wearable?', 'No. Athlete Reload works from your check-ins and your training schedule.'],
  ['Is it free?', 'Yes, it is free to use right now, with no subscription.'],
  ['Do I need to download an app?', 'No. It runs in your browser, and you can add it to your home screen.'],
  ['Can my coach or team see my data?', 'Not unless you share a report with them. You can export or delete your data at any time.'],
  ['Is this medical advice?', 'No. It helps you prepare and recover, but it does not diagnose injuries or clear you to play.'],
  ['Who can use it?', 'Athletes 16 and older, in team, endurance, strength, and individual sports.'],
]

// The header takes its text color from whatever is behind it: each surface
// declares data-tone, and three points under the header vote.
function useHeaderTone(headerRef) {
  const [state, setState] = useState({ tone: 'dark', scrolled: false })

  useEffect(() => {
    let frame = 0
    const read = () => {
      frame = 0
      const header = headerRef.current
      if (!header) return
      const y = header.offsetHeight / 2
      const votes = [.12, .5, .88].map((point) => document
        .elementsFromPoint(window.innerWidth * point, y)
        .find((element) => !header.contains(element))
        ?.closest('[data-tone]')?.dataset.tone)
      const tone = votes.filter((vote) => vote === 'light').length >= 2 ? 'light' : 'dark'
      const scrolled = window.scrollY > 12
      setState((current) => current.tone === tone && current.scrolled === scrolled ? current : { tone, scrolled })
    }
    const schedule = () => { frame ||= window.requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [headerRef])

  return state
}

export function LandingPage({ onCreateAccount, onOpenLegal, onSignIn, returningFromAuth = false }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef(null)
  const { tone, scrolled } = useHeaderTone(headerRef)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!returningFromAuth) window.scrollTo({ top: 0 })
  }, [returningFromAuth])

  // Tint the phone's browser bar to match the page. The first theme-color tag wins,
  // so this overrides the app theme's tag only while the landing page is open.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = '#0b121b'
    document.head.prepend(meta)
    return () => meta.remove()
  }, [])

  function navigate(event, id) {
    event.preventDefault()
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div className="landing-site">
      <a className="skip-link" href="#landing-main">Skip to content</a>
      <header className={`lp-header is-${tone}${scrolled || menuOpen ? ' is-scrolled' : ''}`} ref={headerRef}>
        <a aria-label="Athlete Reload home" className="lp-brand" href="#landing-main" onClick={(event) => navigate(event, 'landing-main')}>
          <img alt="" src={appLogo} />
          <span>Athlete Reload</span>
        </a>
        <button aria-expanded={menuOpen} aria-label="Toggle navigation" className="lp-menu-button" onClick={() => setMenuOpen((open) => !open)} type="button">{menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}</button>
        <nav aria-label="Public navigation" className={`lp-nav${menuOpen ? ' is-open' : ''}`}>
          {sections.map(([id, label]) => <a href={`#${id}`} key={id} onClick={(event) => navigate(event, id)}>{label}</a>)}
          <button className="lp-nav-signin" onClick={onSignIn} type="button">Sign in</button>
        </nav>
        <div className="lp-header-actions">
          <button className="lp-signin" onClick={onSignIn} type="button">Sign in</button>
          <button className="lp-pill lp-pill--header" onClick={onCreateAccount} type="button">Get started</button>
        </div>
      </header>

      <main id="landing-main">
        <section className="lp-hero" data-tone="dark">
          <div className="lp-hero-media">
            <div className="lp-hero-frame">
              <picture>
                <source media="(max-width: 760px), (max-width: 1100px) and (orientation: portrait)" srcSet={runnerTall} />
                <img alt="A trail runner on a mountain ridge at dusk" fetchPriority="high" src={runnerWide} />
              </picture>
              <div aria-hidden="true" className="lp-callout">
                <svg preserveAspectRatio="none" viewBox="0 0 100 100"><line x1="0" x2="100" y1="100" y2="0" /></svg>
                <i />
                <p><b>Training Load</b><span>Moderate</span></p>
              </div>
            </div>
          </div>
          <div className="lp-hero-copy">
            <h1>Train with<br />intent.</h1>
            <p>Rise with insight.</p>
            <div className="lp-actions">
              <button className="lp-pill lp-pill--cream" onClick={onCreateAccount} type="button">Create account <ArrowUpRight aria-hidden="true" size={18} /></button>
              <button className="lp-pill lp-pill--outline" onClick={(event) => navigate(event, 'overview')} type="button">Explore dashboard <ArrowUpRight aria-hidden="true" size={18} /></button>
            </div>
          </div>
        </section>

        <section className="lp-section lp-overview" data-tone="light" id="overview">
          <div className="lp-heading">
            <h2>One day. One clear picture.</h2>
            <p>Athlete Reload reads how you feel against what is on your schedule, so you know what to do next.</p>
            <div className="lp-actions">
              <button className="lp-pill lp-pill--navy" onClick={onCreateAccount} type="button">Create account</button>
              <button className="lp-pill lp-pill--navy" onClick={(event) => navigate(event, 'app')} type="button">See inside</button>
            </div>
          </div>

          <figure className="lp-board" data-tone="dark">
            <ol className="lp-day">
              {day.map(([time, label, status]) => <li className={`is-${status}`} key={label}><time>{time}</time><i /><span>{label}</span></li>)}
            </ol>
            <div className="lp-board-grid">
              <article className="lp-tile lp-tile--readiness">
                <h3>Readiness</h3>
                <div className="lp-gauge">
                  <svg aria-hidden="true" viewBox="0 0 220 120"><path d="M14 112a96 96 0 0 1 192 0" /><path d="M14 112a96 96 0 0 1 192 0" pathLength="100" /></svg>
                  <strong>82</strong>
                </div>
                <p>Ready with adjustments. Keep quality high and trim repeat sprints.</p>
              </article>
              <article className="lp-tile">
                <h3>Training load</h3>
                <div className="lp-bars">{week.map(([label, value], index) => <span className={index === 3 ? 'is-peak' : ''} key={index}><i style={{ height: `${value}%` }} />{label}</span>)}</div>
                <p>Moderate. In line with your last four weeks.</p>
              </article>
              <article className="lp-tile">
                <h3>Body check</h3>
                <ul className="lp-body">
                  <li><span>Left hamstring</span><b>Tight</b><i style={{ '--level': '55%' }} /></li>
                  <li><span>Lower back</span><b>Sore</b><i style={{ '--level': '34%' }} /></li>
                  <li><span>Right ankle</span><b>Clear</b><i style={{ '--level': '6%' }} /></li>
                </ul>
                <p>Warm up the hamstring before top speed.</p>
              </article>
            </div>
            <figcaption>Illustrative preview. Athlete Reload is still in development.</figcaption>
          </figure>
        </section>

        <InsideTheApp onCreateAccount={onCreateAccount} />

        <section className="lp-section lp-faq" data-tone="dark" id="faq">
          <div className="lp-heading"><h2>Clear answers.</h2></div>
          <div className="lp-faq-list">
            {faqs.map(([question, answer]) => <details key={question}><summary>{question}<Plus aria-hidden="true" size={20} /></summary><p>{answer}</p></details>)}
          </div>
        </section>
      </main>

      <footer className="lp-footer" data-tone="light">
        <div className="lp-heading">
          <h2>Train with intent.</h2>
          <p className="lp-script">Rise with insight.</p>
          <div className="lp-actions"><button className="lp-pill lp-pill--navy" onClick={onCreateAccount} type="button">Get started</button></div>
        </div>
        <div className="lp-footer-meta">
          <span>© {new Date().getFullYear()} Athlete Reload · Developed by Lucas Linder</span>
          <button onClick={() => onOpenLegal?.('privacy')} type="button">Privacy</button>
          <button onClick={() => onOpenLegal?.('terms')} type="button">Terms</button>
          <button onClick={() => onOpenLegal?.('medical')} type="button">Medical disclaimer</button>
        </div>
      </footer>
    </div>
  )
}

function InsideTheApp({ onCreateAccount }) {
  return (
    <section className="lp-section lp-app" data-tone="light" id="app">
      <div className="lp-heading">
        <h2>Inside the app.</h2>
        <p>One day, from your first check-in to your last recovery step.</p>
      </div>
      <ol className="lp-stack">
        {moments.map((moment, index) => (
          <li className="lp-moment" data-tone={index % 2 ? 'light' : 'dark'} key={moment.id} style={{ '--step': index }}>
            <div className="lp-moment-copy">
              <p className="lp-moment-time"><moment.Icon aria-hidden="true" size={18} />{moment.time}</p>
              <h3>{moment.title}</h3>
              <p>{moment.body}</p>
              <dl>{moment.stats.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
            </div>
            <img alt="" loading="lazy" src={moment.image} />
          </li>
        ))}
      </ol>
      <div className="lp-actions lp-stack-action"><button className="lp-pill lp-pill--navy" onClick={onCreateAccount} type="button">Get started</button></div>
    </section>
  )
}
