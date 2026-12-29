import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Activity, ArrowLeft, ArrowRight, ArrowUpRight, ChartColumn, Menu, Moon, Plus, Utensils, X } from 'lucide-react'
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

const cards = [
  {
    id: 'sleep',
    Icon: Moon,
    tag: 'Sleep and readiness',
    title: 'Wake up knowing how hard to go',
    image: sleepImage,
    body: 'A short morning check-in reads sleep, fatigue, soreness, and stress against the session ahead.',
    rows: [['Sleep', '7h 40m'], ['Fatigue', 'Low'], ['Today', 'Ready']],
  },
  {
    id: 'fuel',
    Icon: Utensils,
    tag: 'Fuel and hydration',
    title: 'Fuel the work that is actually coming',
    image: fuelImage,
    body: 'Food and fluid timing follow your schedule, so game day looks different from a rest day.',
    rows: [['Next meal', '12:30'], ['Water', '48 oz'], ['Practice', '4:00']],
  },
  {
    id: 'load',
    Icon: ChartColumn,
    tag: 'Training load',
    title: 'See the week before it catches up to you',
    image: loadImage,
    body: 'Duration and effort from each checkout add up to a load you can compare with your own normal.',
    rows: [['This week', 'Moderate'], ['Sessions', '4'], ['Next', 'Strength']],
  },
  {
    id: 'recovery',
    Icon: Activity,
    tag: 'Recovery and pain',
    title: 'Recover in the order that matters',
    image: recoveryImage,
    body: 'Soreness, pain, and time available shape a routine. Pain never disappears inside a score.',
    rows: [['First', 'Easy movement'], ['Then', 'Refuel'], ['Tonight', 'Sleep']],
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
  ['Who is Athlete Reload for?', 'Individual athletes age 16 and older across team, endurance, strength, and individual sports.'],
  ['Is Athlete Reload free?', 'Yes. Athlete Reload is currently free to use, with no subscription required.'],
  ['Does it replace a coach, trainer, or clinician?', 'No. It supports preparation and recovery decisions but never diagnoses injuries or provides medical clearance.'],
  ['What happens when there is not enough data?', 'The interface says that it is learning, unavailable, or missing. It never fills an empty chart with invented readings.'],
  ['What happens to my data?', 'Your account includes privacy controls, export, shared-report history, and account deletion.'],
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
                <source media="(max-width: 760px)" srcSet={runnerTall} />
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

        <InsideTheApp onCreateAccount={onCreateAccount} reduceMotion={reduceMotion} />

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

function InsideTheApp({ onCreateAccount, reduceMotion }) {
  const [openCard, setOpenCard] = useState(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const trackRef = useRef(null)

  function readEdges() {
    const track = trackRef.current
    if (!track) return
    setEdges({ start: track.scrollLeft < 8, end: track.scrollLeft + track.clientWidth > track.scrollWidth - 8 })
  }

  useEffect(() => {
    readEdges()
    window.addEventListener('resize', readEdges)
    return () => window.removeEventListener('resize', readEdges)
  }, [])

  function move(direction) {
    const track = trackRef.current
    const card = track?.firstElementChild
    if (card) track.scrollBy({ left: direction * (card.offsetWidth + 24), behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <section className="lp-section lp-app" data-tone="light" id="app">
      <div className="lp-heading">
        <h2>Inside the app.</h2>
        <p>Four parts of your day, connected to the training that is actually ahead.</p>
        <div className="lp-actions"><button className="lp-pill lp-pill--navy" onClick={onCreateAccount} type="button">Get started</button></div>
      </div>
      <ul className="lp-cards" onScroll={readEdges} ref={trackRef}>
        {cards.map((card) => {
          const open = openCard === card.id
          return (
            <li className={`lp-card${open ? ' is-open' : ''}`} data-tone="dark" key={card.id}>
              <img alt="" loading="lazy" src={card.image} />
              <span className="lp-card-tag"><card.Icon aria-hidden="true" size={16} />{card.tag}</span>
              <button aria-controls={`card-${card.id}`} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} details: ${card.tag}`} className="lp-card-toggle" onClick={() => setOpenCard(open ? null : card.id)} type="button"><Plus aria-hidden="true" size={24} strokeWidth={1.5} /></button>
              <h3>{card.title}</h3>
              <div className="lp-card-detail" id={`card-${card.id}`}>
                <p>{card.body}</p>
                <dl>{card.rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="lp-carousel-controls">
        <button aria-label="Previous cards" disabled={edges.start} onClick={() => move(-1)} type="button"><ArrowLeft aria-hidden="true" size={20} /></button>
        <button aria-label="Next cards" disabled={edges.end} onClick={() => move(1)} type="button"><ArrowRight aria-hidden="true" size={20} /></button>
      </div>
    </section>
  )
}
