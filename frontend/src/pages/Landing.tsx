import { useEffect, useRef, useState, type FormEvent, type MouseEvent as RMouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { Brand } from '../components/Logo';
import Splash from '../components/landing/Splash';
import StoryPin from '../components/landing/StoryPin';
import Team from '../components/landing/Team';
import { clamp, cssVar, enterProgress, smoothScrollTo, useReveal, useScrub } from '../lib/motion';
import { TEAM, initials } from '../lib/team';
import { useAppDispatch, useAppSelector } from '../store';
import { toggleTheme } from '../store/appSlices';
import '../styles/landing.css';

/* ------------------------------------------------------------------
   Sample answers for the prompt bar (static marketing data)
------------------------------------------------------------------ */
const ANSWERS: Record<string, [string, string]> = {
  assign: ['Assign a trip', 'FSD-4521 and Muhib are free and licensed. Assign them to TR-1049. Vehicles in maintenance and drivers with expired licences are left out.'],
  license: ['Check a licence', 'Zahid Mehmood’s licence expired on 12 Oct 2026. He can’t be assigned until it is renewed.'],
  expenses: ['Approve expenses', '3 expenses are waiting for approval. Only approved expenses count toward trip profit.'],
  service: ['Service due', 'FSD-7310 and LEA-2290 are due for service soon. FSD-8812 is already in the workshop.'],
  track: ['Track a delivery', 'TR-1046 left Faisalabad at 08:10 and was last seen at the Sheikhupura bypass. Expected in Lahore at 14:05.'],
};
const PLACEHOLDER = 'What do you need to dispatch today?';
const GHOST = 'Powered by rules, not reminders.';
const MACHINE_TITLE = 'This is your dispatch machine.';
const SPLASH_MS = 2500;

function St({ c, t }: { c: 'ok' | 'go' | 'warn'; t: string }) {
  return (
    <span className={`st ${c}`}>
      <i />
      {t}
    </span>
  );
}

function Arrow() {
  return (
    <svg className="arr" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Laurel branch drawn as SVG (for the trust badges). */
function Laurel({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 44 96" aria-hidden="true" style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
      <path d="M32 92 C 14 78, 10 46, 24 8" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const y = 16 + i * 13;
        const x = 24 - Math.sin((i / 5) * Math.PI) * 9 + i * 0.6;
        return (
          <g key={i} className="leaf" style={{ ['--k' as string]: i }}>
            <ellipse cx={x - 8} cy={y} rx="9" ry="4" fill="currentColor" transform={`rotate(${-40 + i * 6} ${x - 8} ${y})`} />
            <ellipse cx={x + 6} cy={y - 4} rx="6.5" ry="3" fill="currentColor" transform={`rotate(${35 - i * 4} ${x + 6} ${y - 4})`} />
          </g>
        );
      })}
    </svg>
  );
}

function useCountUp(target: number, run: boolean, ms = 1600) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target, ms]);
  return v;
}

function Counter({ value, suffix = '', label, run }: { value: number; suffix?: string; label: string; run: boolean }) {
  const v = useCountUp(value, run);
  return (
    <div className="counter">
      <b>{v}{suffix}</b>
      <span>{label}</span>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`qa ${open ? 'open' : ''}`}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {q}
        <span className="pm" aria-hidden="true" />
      </button>
      <div className="qa-a">
        <div>
          <p>{a}</p>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((s) => s.ui.theme);
  const token = useAppSelector((s) => s.auth.token);

  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const machineRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const rolesRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const countersRef = useRef<HTMLDivElement>(null);

  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [splash, setSplash] = useState(() => !reduce && !sessionStorage.getItem('ff_splash'));
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(!splash);
  const [ph, setPh] = useState('');
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [fly, setFly] = useState(0);
  const [countersOn, setCountersOn] = useState(false);
  const typing = useRef<number | undefined>(undefined);

  /* ---------- splash → hero ---------- */
  useEffect(() => {
    if (!splash) return;
    const t1 = window.setTimeout(() => {
      setLeaving(true);
      setReady(true);
    }, SPLASH_MS);
    const t2 = window.setTimeout(() => {
      setSplash(false);
      sessionStorage.setItem('ff_splash', '1');
    }, SPLASH_MS + 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [splash]);

  /* ---------- placeholder types itself once the hero is visible ---------- */
  useEffect(() => {
    if (!ready) return;
    if (reduce) {
      setPh(PLACEHOLDER);
      return;
    }
    let i = 0;
    let id = 0;
    const start = window.setTimeout(() => {
      id = window.setInterval(() => {
        i++;
        setPh(PLACEHOLDER.slice(0, i));
        if (i >= PLACEHOLDER.length) window.clearInterval(id);
      }, 42);
    }, 900);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [ready, reduce]);

  /* ---------- reveal-on-scroll + counters ---------- */
  useReveal(rootRef, '.rv, .step, .laurels');
  useEffect(() => {
    const el = countersRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setCountersOn(true);
        io.disconnect();
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* ---------- scroll-linked (smoothed) values ---------- */
  // page progress bar, sticky nav, background hue
  useScrub(
    () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return window.scrollY / max;
    },
    (p) => {
      cssVar(barRef.current, '--p', p);
      cssVar(rootRef.current, '--h', p * 40);
      navRef.current?.classList.toggle('stuck', window.scrollY > 20);
    },
  );
  // hero: floating cards drift up, the content eases back as you leave
  useScrub(
    () => clamp(window.scrollY / Math.max(1, heroRef.current?.offsetHeight ?? 1)),
    (p) => cssVar(heroRef.current, '--hp', p),
  );
  // dispatch machine: title fills in, lines draw themselves
  useScrub(
    () => {
      const el = machineRef.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return clamp((window.innerHeight * 0.9 - r.top) / (r.height * 0.85));
    },
    (p) => {
      const el = machineRef.current;
      cssVar(el, '--t', clamp(p * 3.2));
      cssVar(el, '--t1', clamp((p - 0.12) * 4));
      cssVar(el, '--t2', clamp((p - 0.62) * 3.4));
    },
  );
  // steps: the green line fills down and lights up each number
  useScrub(
    () => {
      const el = stepsRef.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return clamp((window.innerHeight * 0.62 - r.top) / r.height);
    },
    (p) => {
      const el = stepsRef.current;
      cssVar(el, '--f', p);
      if (!el) return;
      const line = el.getBoundingClientRect().top + el.offsetHeight * p;
      el.querySelectorAll<HTMLElement>('.node').forEach((n) => n.classList.toggle('on', n.getBoundingClientRect().top + 14 <= line + 1));
    },
  );
  // role cards straighten up as they arrive
  useScrub(
    () => enterProgress(rolesRef.current, 1.05, 0.4),
    (p) => cssVar(rolesRef.current, '--p', p),
  );
  // closing line darkens letter by letter
  useScrub(
    () => enterProgress(ghostRef.current, 0.95, 0.45),
    (p) => cssVar(ghostRef.current, '--g', p),
  );

  /* ---------- prompt bar ---------- */
  function launch() {
    setFly((f) => f + 1);
  }
  function ask(key: string) {
    window.clearInterval(typing.current);
    const text = ANSWERS[key][0];
    setAnswer(null);
    if (reduce) {
      setQuery(text);
      setAnswer(key);
      return;
    }
    setQuery('');
    let i = 0;
    typing.current = window.setInterval(() => {
      i++;
      setQuery(text.slice(0, i));
      if (i >= text.length) {
        window.clearInterval(typing.current);
        launch();
        window.setTimeout(() => setAnswer(key), 320);
      }
    }, 34);
  }
  useEffect(() => () => window.clearInterval(typing.current), []);
  function onAsk(e: FormEvent) {
    e.preventDefault();
    const t = query.toLowerCase();
    launch();
    setAnswer(null);
    const key = /licen|driver/.test(t) ? 'license' : /expens|approv|cost|fuel/.test(t) ? 'expenses' : /serv|maint|repair|workshop/.test(t) ? 'service' : /track|where|locat|deliver/.test(t) ? 'track' : 'assign';
    window.setTimeout(() => setAnswer(key), 320);
  }

  function jump(e: RMouseEvent<HTMLAnchorElement>) {
    const id = e.currentTarget.getAttribute('href');
    const el = id ? document.querySelector<HTMLElement>(id) : null;
    if (!el) return;
    e.preventDefault();
    smoothScrollTo(el.getBoundingClientRect().top + window.scrollY - 70);
  }

  const ctaTo = token ? '/dashboard' : '/apply';
  const machineWords = MACHINE_TITLE.split(' ');

  return (
    <div className={`lp ${ready ? 'ready' : ''}`} ref={rootRef}>
      {splash && <Splash leaving={leaving} />}
      <div className="pbar" ref={barRef} aria-hidden="true" />

      <header className="lnav" ref={navRef}>
        <div className="wrap">
          <Brand />
          <nav className="links" aria-label="Page sections">
            <a href="#how" onClick={jump}>How it works</a>
            <a href="#machine" onClick={jump}>Workflow</a>
            <a href="#team" onClick={jump}>Team</a>
            <a href="#faq" onClick={jump}>Questions</a>
          </nav>
          <div className="nav-right">
            <button className="btn plain icon" onClick={() => dispatch(toggleTheme())} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {token ? (
              <Link className="btn" to="/dashboard">Open dashboard <Arrow /></Link>
            ) : (
              <>
                <Link className="btn plain hide-sm" to="/login">Log in</Link>
                <Link className="btn" to="/apply">Apply now</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* ============ Hero ============ */}
        <section className="hero" ref={heroRef}>
          <div className="frags" aria-hidden="true">
            <div className="fl" style={{ left: '5%', top: '26%', ['--s' as string]: 1.4 }}><i style={{ background: '#FFE08A' }} />Your fleet · 50 trucks</div>
            <div className="fl" style={{ right: '6%', top: '22%', ['--s' as string]: 0.8 }}><i style={{ background: '#CFE3F5' }} />FSD-4521 available</div>
            <div className="fl" style={{ left: '9%', bottom: '14%', ['--s' as string]: 1.1 }}><i style={{ background: '#F6D3DF' }} />3 expenses to approve</div>
            <div className="fl" style={{ right: '9%', bottom: '20%', ['--s' as string]: 1.7 }}><i style={{ background: '#BFE6CF' }} />Licence valid</div>
            <div className="fl sm" style={{ left: '24%', top: '14%', ['--s' as string]: 2 }}><i style={{ background: '#BFE6CF' }} />TR-1046</div>
            <div className="fl sm" style={{ right: '26%', bottom: '8%', ['--s' as string]: 0.6 }}><i style={{ background: '#CFE3F5' }} />In transit</div>
          </div>
          <div className="wrap hero-in">
            <h1 aria-label="Dispatch every trip without the phone calls.">
              <span className="l" aria-hidden="true"><span style={{ ['--i' as string]: 0 }}>Dispatch every trip</span></span>
              <span className="l" aria-hidden="true"><span style={{ ['--i' as string]: 1 }}>without the phone calls.</span></span>
            </h1>
            <p className="sub">FleetFlow keeps vehicles, drivers, deliveries, fuel and expenses in one place, with every rule checked on the server.</p>
            <div className="ask">
              <form className="askbar" onSubmit={onAsk} autoComplete="off">
                <input aria-label="Ask FleetFlow" placeholder={ph} value={query} onChange={(e) => setQuery(e.target.value)} />
                <button aria-label="Ask" className={fly ? 'fly' : ''} key={fly}>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </form>
              <div className={`chips ${ph.length === PLACEHOLDER.length ? 'show' : ''}`}>
                {Object.entries(ANSWERS).map(([k, [lbl]], i) => (
                  <button key={k} className={`chip ${answer === k ? 'on' : ''}`} style={{ ['--k' as string]: i }} onClick={() => ask(k)}>{lbl}</button>
                ))}
              </div>
              <div className={`ans-wrap ${answer ? 'open' : ''}`} role="status" aria-live="polite">
                <div>
                  {answer && (
                    <div className="ans" key={answer}>
                      <b>{ANSWERS[answer][0]}</b>
                      <span>{ANSWERS[answer][1]}</span>
                      <small>Sample data</small>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <a className="faces" href="#team" onClick={jump} aria-label="Meet the team">
              <span className="stackf">
                {TEAM.map((m, i) => (
                  <span key={m.name} className="face" style={{ background: m.tint, ['--k' as string]: i }} title={m.name}>
                    {m.photo ? <img src={m.photo} alt="" /> : initials(m.name)}
                  </span>
                ))}
              </span>
              <small>Built by a team of {TEAM.length}</small>
            </a>
          </div>
        </section>

        {/* ============ Trust badges ============ */}
        <section className="trust">
          <div className="wrap">
            <div className="laurels">
              <div className="laurel"><Laurel /><div className="mid"><b>6 roles</b><span>One system</span></div><Laurel flip /></div>
              <div className="laurel featured"><Laurel /><div className="mid"><b>Rules first</b><span>Checked on the server</span><div className="stars">★★★★★</div></div><Laurel flip /></div>
              <div className="laurel"><Laurel /><div className="mid"><b>Phone ready</b><span>Drivers on the go</span></div><Laurel flip /></div>
            </div>
            <p className="fine rv">Badges describe how FleetFlow is built. They are not third-party awards.</p>
          </div>
        </section>

        {/* ============ Statement + pinned phone ============ */}
        <StoryPin />

        {/* ============ Built with ============ */}
        <section className="built rv">
          <p>Built with</p>
          <div className="marquee" aria-label="React, Node.js, Express, PostgreSQL, TypeORM, Redux Toolkit, Vercel">
            <div className="track" aria-hidden="true">
              {[0, 1].map((n) => (
                <span key={n} className="set">
                  {['React', 'Node.js', 'Express', 'PostgreSQL', 'TypeORM', 'Redux Toolkit', 'TanStack Table', 'Vercel'].map((t) => (
                    <b key={t}>{t}</b>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ============ Dispatch machine (branching tree) ============ */}
        <section className="machine" id="machine" ref={machineRef}>
          <div className="wrap">
            <h2 className="fillh" aria-label={MACHINE_TITLE} style={{ ['--n' as string]: machineWords.length }}>
              {machineWords.map((w, i) => (
                <span key={i} className="w" style={{ ['--i' as string]: i }} aria-hidden="true">{w} </span>
              ))}
            </h2>
            <svg className="tree top" viewBox="0 0 760 96" preserveAspectRatio="none" aria-hidden="true">
              <circle cx="380" cy="8" r="8" />
              <path pathLength={1} d="M380 8 V 40 Q 380 52 368 52 H 202 Q 190 52 190 64 V 96" />
              <path pathLength={1} d="M380 8 V 40 Q 380 52 392 52 H 558 Q 570 52 570 64 V 96" />
            </svg>
            <div className="branches">
              <div className="bcard rv" style={{ ['--d' as string]: '0ms' }}>
                <div className="vis v1">
                  <div className="note-card"><b>New order</b><br />Faisalabad → Lahore · 8,000 kg<small>Textile bales for Crescent Textile</small></div>
                </div>
                <span className="num">1</span>
                <h3>Manager creates the order</h3>
                <p>Customer, cargo, weight, route and freight charge go in once. The trip starts as pending.</p>
              </div>
              <div className="bcard rv" style={{ ['--d' as string]: '140ms' }}>
                <div className="vis v2">
                  <div className="pill">FSD-4521 <St c="ok" t="Best match" /></div>
                  <div className="pill">Muhib <St c="ok" t="Licence valid" /></div>
                  <div className="pill">FSD-8812 <St c="warn" t="Blocked" /></div>
                  <span className="cursor" />
                </div>
                <span className="num">2</span>
                <h3>Dispatcher assigns smartly</h3>
                <p>FleetFlow ranks free trucks and licensed drivers. Anything that breaks a rule is blocked.</p>
              </div>
              <div className="bcard rv" style={{ ['--d' as string]: '0ms' }}>
                <div className="vis v3">
                  <div className="road"><em /><span>🚚</span><em /></div>
                  <div className="pill">Sheikhupura bypass <St c="go" t="11:20" /></div>
                </div>
                <span className="num">3</span>
                <h3>Driver delivers</h3>
                <p>The driver moves the trip to in transit and delivered from a phone. Truck and driver are freed automatically.</p>
              </div>
              <div className="bcard rv" style={{ ['--d' as string]: '140ms' }}>
                <div className="vis v4">
                  <div className="bars">{[38, 62, 48, 80, 66].map((h, i) => <i key={i} style={{ ['--h' as string]: `${h}%`, ['--k' as string]: i }} />)}</div>
                  <div className="pill">Trip profit <St c="ok" t="PKR 41,200" /></div>
                </div>
                <span className="num">4</span>
                <h3>Accountant closes the books</h3>
                <p>Approved expenses come off the freight charge. Profit and reports are ready without a spreadsheet.</p>
              </div>
            </div>
            <svg className="tree bottom" viewBox="0 0 760 110" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength={1} d="M190 0 V 40 Q 190 52 202 52 H 368 Q 380 52 380 64 V 102" />
              <path pathLength={1} d="M570 0 V 40 Q 570 52 558 52 H 392 Q 380 52 380 64 V 102" />
              <circle cx="380" cy="102" r="8" />
            </svg>
            <div className="done-pill"><St c="ok" t="Delivered, paid and recorded" /></div>
          </div>
        </section>

        {/* ============ Steps (sticky left, timeline right) ============ */}
        <section className="s steps-sec">
          <div className="wrap steps-grid">
            <div className="steps-head">
              <h2>It’s all built for you.<br /><span>Set it up once,<br />and watch it work.</span></h2>
              <Link className="btn big" to={ctaTo}>{token ? 'Open dashboard' : 'Apply now'} <Arrow /></Link>
            </div>
            <div className="steps" ref={stepsRef}>
              <div className="track" aria-hidden="true"><i /></div>
              {[
                ['Add your fleet', 'Enter trucks, vehicle types and drivers once. Papers and service dates are tracked from day one.', 'tree'],
                ['Set the rules', 'Expired licence? Blocked. Truck in the workshop? Blocked. The server checks before anything is saved.', 'chat'],
                ['Turn on dispatch', 'Dispatchers assign, drivers update from their phones, and every change lands in the audit log.', 'toggle'],
                ['Watch it work', 'Costs, fuel and profit add up on their own. Daily alerts warn you before papers expire.', 'chart'],
              ].map(([h, p, kind], i) => (
                <div className="step" key={h}>
                  <span className="node">{String(i + 1).padStart(2, '0')}</span>
                  <div className="scard">
                    <div className={`ill ${kind}`} aria-hidden="true">
                      {kind === 'tree' && (<><b className="y" /><svg viewBox="0 0 120 40"><path d="M60 0V14Q60 20 54 20H20Q14 20 14 26V40M60 0V40M60 0V14Q60 20 66 20H100Q106 20 106 26V40" /></svg><span><i className="b1" /><i className="b2" /><i className="b3" /></span></>)}
                      {kind === 'chat' && (<><em className="c1">Licence expired? Blocked.</em><em className="c2">Truck in workshop? Blocked.</em></>)}
                      {kind === 'toggle' && (<span className="sw"><i /></span>)}
                      {kind === 'chart' && (<span className="ch">{[30, 46, 40, 64, 78].map((v, k) => <i key={k} style={{ ['--h' as string]: `${v}%`, ['--k' as string]: k }} />)}</span>)}
                    </div>
                    <h3>{h}</h3>
                    <p>{p}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ Counters ============ */}
        <section className="s" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="counters rv" ref={countersRef}>
              <Counter value={50} label="Trucks tracked" run={countersOn} />
              <Counter value={35} label="Drivers" run={countersOn} />
              <Counter value={6} label="Roles" run={countersOn} />
              <Counter value={100} suffix="%" label="Rules checked on server" run={countersOn} />
            </div>
          </div>
        </section>

        {/* ============ Team ============ */}
        <Team />

        {/* ============ Roles (fanned cards) ============ */}
        <section className="s roles-sec" id="roles">
          <div className="wrap">
            <div className="head rv"><h2>Six roles. <span>One system.</span></h2><p>Everyone sees only their own work. The server enforces it.</p></div>
            <div className="roles" ref={rolesRef}>
              {[
                ['S', '#DDF0E8', 'Super Admin', 'Manages users, roles, companies and the audit log.', -7],
                ['F', '#FFE3A8', 'Fleet Manager', 'Creates orders and trips, and keeps vehicle and driver records current.', 4],
                ['D', '#CFE3F5', 'Dispatcher', 'Assigns an eligible vehicle and driver to each trip.', -3],
                ['D', '#FAD5CC', 'Driver', 'Starts the trip, updates the location and submits expenses from a phone.', 6],
                ['M', '#E4DBF5', 'Maintenance Staff', 'Handles service requests and returns vehicles to the road.', -5],
                ['A', '#DDF0E8', 'Accountant', 'Approves or rejects expenses and reads fuel and cost reports.', 3],
              ].map(([l, c, h, p, r], i) => (
                <div key={h as string} className="role" style={{ ['--r' as string]: r, ['--k' as string]: i % 3 }}>
                  <b style={{ ['--c' as string]: c }}>{l}</b>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section className="s" id="faq">
          <div className="wrap">
            <div className="head rv"><h2>Questions, answered.</h2></div>
            <div className="faq rv">
              <Faq q="Does FleetFlow track trucks live with GPS?" a="No. Drivers update the current location from their phone during the trip. Live GPS is outside this version." />
              <Faq q="Who can see what?" a="Each role gets its own menus and actions, and the server rejects anything outside a user’s permissions." />
              <Faq q="What happens when a licence expires?" a="The driver is blocked from new assignments until the licence is renewed, and the dispatcher sees the reason." />
              <Faq q="How is trip profit calculated?" a="Freight charge minus approved expenses (fuel, tolls, allowance, repairs, other). Pending expenses are shown separately." />
              <Faq q="Can drivers use it on a phone?" a="Yes. The driver screens are built for small screens first." />
            </div>
          </div>
        </section>

        {/* ============ Close ============ */}
        <section className="close">
          <div className="wrap">
            <div className="ccard rv">
              <h2>Build your dispatch desk now.<br /><span>Start in minutes.</span></h2>
              <div className="ticks">
                {['Vehicles and drivers in one place', 'Smart, rule-checked assignment', 'Expenses approved before profit', 'Daily alerts before papers expire', 'Works on a phone'].map((t, i) => (
                  <span key={t} style={{ ['--k' as string]: i }}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" /><path d="M6 10.3 8.7 13 14 7.5" /></svg>
                    {t}
                  </span>
                ))}
              </div>
              <Link className="btn big wide" to={ctaTo}>{token ? 'Open dashboard' : 'Apply now'} <Arrow /></Link>
            </div>
          </div>
          <div className="ghost wrap" ref={ghostRef} aria-label={GHOST} style={{ ['--n' as string]: GHOST.length }}>
            {GHOST.split('').map((ch, i) => (
              <span key={i} className="c" style={{ ['--i' as string]: i }} aria-hidden="true">{ch}</span>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          FleetFlow is a Web Engineering (CSWT-378L) course project. All data shown is sample data.
          <p className="fine">Vehicle tracking is manual in this version; live GPS, a separate driver app and multi-company billing are future work.</p>
        </div>
      </footer>
    </div>
  );
}
