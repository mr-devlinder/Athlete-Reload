import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import appLogo from '../assets/athlete-reload-logo-transparent.png'
import { AppIcon } from './AppIcon'

const chapters = [
  {
    id: 'prepare',
    index: '01',
    title: 'Arrive with context.',
    body: 'Sleep, fatigue, soreness, stress, pain, fuel, and recent load are read against the actual session ahead.',
    metric: '82',
    metricLabel: 'Ready with adjustments',
    icon: 'readiness',
  },
  {
    id: 'perform',
    index: '02',
    title: 'One signal. Clear reasons.',
    body: 'Athlete Reload leads with a practical action, then keeps the evidence and its limitations within reach.',
    metric: '4',
    metricLabel: 'Signals shaping today',
    icon: 'pulse',
  },
  {
    id: 'restore',
    index: '03',
    title: 'Recover from reality.',
    body: 'What you completed, how it felt, and what comes next become an ordered recovery plan—not a generic checklist.',
    metric: '3',
    metricLabel: 'Priorities in sequence',
    icon: 'recovery',
  },
]

const productStories = [
  {
    id: 'today',
    label: 'Today',
    title: 'Your day starts with the decision that matters.',
    body: 'Readiness is interpreted against the event in front of you and translated into the clearest next action.',
    metric: '82',
    verdict: 'Ready with adjustments',
    detail: 'Keep quality high. Reduce repeated sprint volume if lower-body soreness rises.',
    icon: 'readiness',
  },
  {
    id: 'fuel',
    label: 'Fuel',
    title: 'Fuel timing follows the work.',
    body: 'Daily intake stays simple while event timing, hydration, and familiar food guidance move forward when they matter.',
    metric: '2h',
    verdict: 'Until team training',
    detail: 'A familiar meal and steady fluids fit the runway. Avoid last-minute overcorrection.',
    icon: 'nutrition',
  },
  {
    id: 'recovery',
    label: 'Recovery',
    title: 'The next session shapes this one.',
    body: 'Effort, duration, soreness, pain, available time, and the next event organize recovery into a useful order.',
    metric: '3',
    verdict: 'Priorities now',
    detail: 'Downshift, restore fluids and fuel, then reassess before the next demanding session.',
    icon: 'recovery',
  },
  {
    id: 'progress',
    label: 'Progress',
    title: 'Patterns appear only when the records support them.',
    body: 'Readiness, session load, pain, sleep, and recovery become useful trends without inventing certainty.',
    metric: '28d',
    verdict: 'Personal trend window',
    detail: 'Event markers show where training and competition influenced the pattern.',
    icon: 'trend',
  },
]

const faqs = [
  ['Who is Athlete Reload for?', 'Individual athletes age 16 and older across team, endurance, strength, and individual sports.'],
  ['Is Athlete Reload free?', 'Yes. Athlete Reload is currently free to use, with no subscription required.'],
  ['Does it replace a coach, trainer, or clinician?', 'No. It supports preparation and recovery decisions but never diagnoses injuries or provides medical clearance.'],
  ['What happens when there is not enough data?', 'The interface says that it is learning, unavailable, or missing. It never fills an empty chart with invented readings.'],
  ['What happens to my data?', 'Your account includes privacy controls, export, shared-report history, and account deletion.'],
]

const reveal = {
  hidden: { opacity: 0, y: 54 },
  visible: { opacity: 1, y: 0 },
}

export function LandingPage({ onCreateAccount, onOpenLegal, onSignIn, returningFromAuth = false }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeStory, setActiveStory] = useState('today')
  const heroRef = useRef(null)
  const reduceMotion = useReducedMotion()
  const story = productStories.find((item) => item.id === activeStory) ?? productStories[0]
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const heroVisualY = useTransform(scrollYProgress, [0, 1], ['0%', '9%'])
  const heroCopyY = useTransform(scrollYProgress, [0, 1], ['0%', '-12%'])
  const heroCopyOpacity = useTransform(scrollYProgress, [0, .72], [1, 0])

  useEffect(() => {
    if (!returningFromAuth) window.scrollTo({ top: 0 })
  }, [returningFromAuth])

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 18)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  function navigate(event, id) {
    event.preventDefault()
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div className="landing-site">
      <a className="skip-link" href="#landing-main">Skip to content</a>
      <header className={`landing-header${scrolled ? ' is-scrolled' : ''}`}>
        <a aria-label="Athlete Reload home" className="landing-brand" href="#landing-main" onClick={(event) => navigate(event, 'landing-main')}>
          <img alt="" src={appLogo} />
          <span>Athlete Reload</span>
        </a>
        <button aria-expanded={menuOpen} aria-label="Toggle navigation" className="landing-menu-button" onClick={() => setMenuOpen((open) => !open)} type="button">Menu</button>
        <nav aria-label="Public navigation" className={menuOpen ? 'landing-navigation is-open' : 'landing-navigation'}>
          <a href="#story" onClick={(event) => navigate(event, 'story')}>How it works</a>
          <a href="#product" onClick={(event) => navigate(event, 'product')}>Inside the app</a>
          <a href="#principles" onClick={(event) => navigate(event, 'principles')}>Principles</a>
          <a href="#faq" onClick={(event) => navigate(event, 'faq')}>FAQ</a>
          <div className="landing-mobile-actions">
            <button onClick={onSignIn} type="button">Sign in</button>
            <button className="primary-button" onClick={onCreateAccount} type="button">Start free</button>
          </div>
        </nav>
        <div className="landing-header-actions">
          <button className="landing-signin" onClick={onSignIn} type="button">Sign in</button>
          <button className="primary-button" onClick={onCreateAccount} type="button">Start free</button>
        </div>
      </header>

      <main id="landing-main">
        <section className="landing-hero" ref={heroRef}>
          <m.div aria-hidden="true" className="landing-hero-visual" style={reduceMotion ? undefined : { y: heroVisualY }}>
            <span className="landing-hero-orbit orbit-a" />
            <span className="landing-hero-orbit orbit-b" />
            <span className="landing-hero-orbit orbit-c" />
            <span className="landing-hero-signal"><AppIcon name="pulse" size={42} /></span>
            <span className="landing-hero-axis axis-x" />
            <span className="landing-hero-axis axis-y" />
          </m.div>
          <div className="landing-hero-grade" />
          <m.div
            animate={{ opacity: 1, y: 0 }}
            className="landing-hero-copy"
            initial={reduceMotion ? false : { opacity: 0, y: 46 }}
            style={reduceMotion ? undefined : { opacity: heroCopyOpacity, y: heroCopyY }}
            transition={{ duration: 1.05, ease: [.16, 1, .3, 1] }}
          >
            <h1>Know what<br /><em>your body is saying.</em></h1>
            <p className="landing-hero-description">Readiness, workload, fuel, pain, and recovery—connected to the work that is actually ahead.</p>
            <div className="landing-hero-actions">
              <button className="primary-button" onClick={onCreateAccount} type="button">Create your account <span aria-hidden="true">↗</span></button>
              <button className="landing-text-action" onClick={(event) => navigate(event, 'story')} type="button">Follow the signal <span aria-hidden="true">↓</span></button>
            </div>
          </m.div>
        </section>

        <section className="landing-manifesto">
          <m.p initial={reduceMotion ? false : 'hidden'} variants={reveal} viewport={{ amount: .5, once: true }} whileInView="visible" transition={{ duration: .9, ease: [.16, 1, .3, 1] }}>
            Performance is rarely one number. <em>The useful part is knowing what the number means for today.</em>
          </m.p>
        </section>

        <section className="landing-story" id="story">
          <div className="landing-story-sticky">
            <div className="landing-story-intro">
              <h2>The day moves.<br /><em>Your context moves with it.</em></h2>
            </div>
            <div className="landing-story-track" aria-hidden="true"><i /></div>
          </div>
          <div className="landing-story-chapters">
            {chapters.map((chapter, index) => (
              <m.article
                className="landing-story-chapter"
                initial={reduceMotion ? false : { opacity: .28, y: 70 }}
                key={chapter.id}
                transition={{ duration: .75, ease: [.16, 1, .3, 1] }}
                viewport={{ amount: .6 }}
                whileInView={{ opacity: 1, y: 0 }}
              >
                <span className="landing-story-index">{chapter.index}</span>
                <div className="landing-story-icon"><AppIcon name={chapter.icon} size={25} /></div>
                <h3>{chapter.title}</h3>
                <p>{chapter.body}</p>
                <div className="landing-story-metric"><strong>{chapter.metric}</strong><span>{chapter.metricLabel}</span><i style={{ '--chapter-progress': `${72 + index * 9}%` }} /></div>
              </m.article>
            ))}
          </div>
        </section>

        <section className="landing-human-story">
          <div className="landing-human-image">
            <div aria-hidden="true" className="landing-native-visual landing-load-visual"><AppIcon name="sessions" size={54} /><i /><i /><i /><i /><i /></div>
            <div className="landing-image-ring" aria-hidden="true" />
            <span>Team sport · Endurance · Strength · Individual</span>
          </div>
          <m.div className="landing-human-copy" initial={reduceMotion ? false : 'hidden'} variants={reveal} viewport={{ amount: .35, once: true }} whileInView="visible" transition={{ duration: .9, ease: [.16, 1, .3, 1] }}>
            <h2>Built around the athlete—not a generic wellness average.</h2>
            <p>Comparable records build a personal reference over time. Event demand, training style, and data confidence stay visible because the same number does not mean the same thing for everyone.</p>
            <ul>
              <li><span>01</span><div><strong>Event-aware</strong><p>Training and competition stay connected to the decision.</p></div></li>
              <li><span>02</span><div><strong>Baseline-aware</strong><p>Patterns compare you with your own recent normal.</p></div></li>
              <li><span>03</span><div><strong>Safety-visible</strong><p>Pain and concerning symptoms never disappear inside a score.</p></div></li>
            </ul>
          </m.div>
        </section>

        <section className="landing-product" id="product">
          <div className="landing-product-heading">
            <h2>Calm at first glance.<br /><em>Deep on demand.</em></h2>
          </div>
          <div aria-label="App feature previews" className="landing-product-tabs" role="tablist">
            {productStories.map((item) => <button aria-selected={activeStory === item.id} className={activeStory === item.id ? 'active' : ''} key={item.id} onClick={() => setActiveStory(item.id)} role="tab" type="button"><AppIcon name={item.icon} size={17} />{item.label}</button>)}
          </div>
          <div className="landing-product-stage">
            <AnimatePresence mode="wait">
              <m.article animate={{ opacity: 1, x: 0 }} className="landing-product-copy" exit={reduceMotion ? undefined : { opacity: 0, x: -24 }} initial={reduceMotion ? false : { opacity: 0, x: 28 }} key={`${story.id}-copy`} transition={{ duration: .42, ease: [.16, 1, .3, 1] }}>
                <h3>{story.title}</h3>
                <p>{story.body}</p>
              </m.article>
            </AnimatePresence>
            <PhoneStory reduceMotion={reduceMotion} story={story} />
          </div>
        </section>

        <section className="landing-recovery-story">
          <div className="landing-recovery-copy">
            <h2>Restore what the session actually asked from you.</h2>
            <p>Recovery is ordered from the latest checkout, your body response, the time available, and what comes next.</p>
            <ol><li><span>Now</span><strong>Downshift with easy movement</strong></li><li><span>2 hours</span><strong>Restore familiar fluids and fuel</strong></li><li><span>Tomorrow</span><strong>Reassess before team training</strong></li></ol>
          </div>
          <div className="landing-recovery-image"><div aria-hidden="true" className="landing-native-visual landing-recovery-visual"><AppIcon name="recovery" size={56} /><i /><i /><i /></div><span>Complete the loop</span></div>
        </section>

        <section className="landing-principles" id="principles">
          <div><h2>Action over noise.<br /><em>Context over certainty.</em></h2></div>
          <div>
            <article><span>01</span><h3>Individual athlete first.</h3><p>No team rankings, public comparison layer, or generic population score.</p></article>
            <article><span>02</span><h3>Guidance, not diagnosis.</h3><p>Athlete Reload supports decisions but never replaces qualified coaches or healthcare professionals.</p></article>
            <article><span>03</span><h3>Your record stays yours.</h3><p>Export, privacy controls, sharing history, and deletion live inside Settings.</p></article>
          </div>
        </section>

        <section className="landing-faq" id="faq"><div><h2>Clear answers.</h2></div><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></section>
      </main>

      <footer className="landing-footer">
        <div><h2>Make it a better decision.</h2><button className="primary-button" onClick={onCreateAccount} type="button">Start free <span aria-hidden="true">↗</span></button></div>
        <div className="landing-footer-meta"><span>© {new Date().getFullYear()} Athlete Reload · Developed by Lucas Linder</span><button onClick={() => onOpenLegal?.('privacy')} type="button">Privacy</button><button onClick={() => onOpenLegal?.('terms')} type="button">Terms</button><button onClick={() => onOpenLegal?.('medical')} type="button">Medical disclaimer</button></div>
      </footer>
    </div>
  )
}

function ReadinessDial({ label, score }) {
  return (
    <div className="landing-dial">
      <svg aria-hidden="true" viewBox="0 0 240 240"><circle cx="120" cy="120" r="106" /><circle className="landing-dial-progress" cx="120" cy="120" r="106" pathLength="100" /></svg>
      <div><AppIcon name="pulse" size={24} /><strong>{score}</strong><span>Readiness</span><small>{label}</small></div>
    </div>
  )
}

function PhoneStory({ reduceMotion, story }) {
  return (
    <div className="landing-phone-wrap">
      <div className="landing-phone-aura" aria-hidden="true" />
      <div className="landing-phone-shell">
        <header><span>9:41</span><b>Athlete Reload</b><i /></header>
        <AnimatePresence mode="wait">
          <m.div animate={{ opacity: 1, y: 0 }} className="landing-phone-screen" exit={reduceMotion ? undefined : { opacity: 0, y: -14 }} initial={reduceMotion ? false : { opacity: 0, y: 18 }} key={story.id} transition={{ duration: .4, ease: [.16, 1, .3, 1] }}>
            <div className="landing-phone-heading"><p>{story.label}</p><span>Tuesday, August 11</span></div>
            <div className="landing-phone-metric"><ReadinessDial label={story.verdict} score={story.metric} /></div>
            <p className="landing-phone-detail">{story.detail}</p>
            <div className="landing-phone-signals">{[84, 71, 63, 90].map((value, index) => <span key={`${story.id}-${value}`}><i style={{ '--signal': `${value}%` }} /><b>{['Sleep', 'Fatigue', 'Soreness', 'Fuel'][index]}</b></span>)}</div>
            <div className="landing-phone-action"><span>Next useful action</span><strong>{story.id === 'recovery' ? 'Begin recovery priority one' : story.id === 'fuel' ? 'Review fuel timing' : 'Open today’s event plan'}</strong><AppIcon name="arrow" size={18} /></div>
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
