import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Moon, Sun } from 'lucide-react';
import { Brand } from '../components/Logo';
import { useAppDispatch, useAppSelector } from '../store';
import { toggleTheme } from '../store/appSlices';
import '../styles/landing.css';

/* ------------------------------------------------------------------
   Sample answers for the prompt bar (static marketing data)
------------------------------------------------------------------ */
const ANSWERS: Record<string, [string, string]> = {
  assign: ['Assign a trip', 'FSD-4521 and Imran Butt are free and licensed. Assign them to TR-1049. Vehicles in maintenance and drivers with expired licenses are left out.'],
  license: ['Check a license', 'Zahid Mehmood’s license expired on 12 Oct 2026. He can’t be assigned until it is renewed.'],
  expenses: ['Approve expenses', '3 expenses are waiting for approval. Only approved expenses count toward trip profit.'],
  service: ['Service due', 'FSD-7310 and LEA-2290 are due for service soon. FSD-8812 is already in the workshop.'],
};

const STATEMENT = 'We don’t just list your trucks. We make every dispatch happen, by the rules.';
const GHOST = 'Powered by rules, not reminders.';

function St({ c, t }: { c: 'ok' | 'go' | 'warn'; t: string }) {
  return (
    <span className={`st ${c}`}>
      <i />
      {t}
    </span>
  );
}

/** The four phone screens of the pinned section. */
const SCREENS = [
  <div key="0">
    <h4>New trip TR-1049</h4>
    <div className="prow sel"><b>FSD-4521</b><St c="ok" t="Available" /></div>
    <div className="prow"><b>FSD-8812</b><St c="warn" t="In maintenance" /></div>
    <div className="prow sel"><b>Imran Butt</b><St c="ok" t="License valid" /></div>
    <div className="prow"><b>Zahid Mehmood</b><St c="warn" t="Expired" /></div>
    <div className="pbtn">Assign to trip</div>
  </div>,
  <div key="1">
    <h4>TR-1046 to Lahore</h4>
    <div className="route"><em style={{ left: 0 }} /><span className="tr">🚚</span><em style={{ right: 0 }} /></div>
    <div className="prow"><span>Status</span><St c="go" t="In transit" /></div>
    <div className="prow"><span>Location</span><b>Sheikhupura bypass</b></div>
    <div className="pbtn">Update location</div>
  </div>,
  <div key="2">
    <h4>Expenses</h4>
    <div className="prow"><span><b>Toll</b><br />TR-1045</span><b>PKR 1,850</b></div>
    <div className="prow"><span><b>Fuel</b><br />TR-1046</span><b>PKR 32,400</b></div>
    <div className="prow"><span><b>Tyre repair</b><br />TR-1044</span><b>PKR 6,200</b></div>
    <div className="pbtn">Approve all 3</div>
  </div>,
  <div key="3">
    <h4>Maintenance</h4>
    {[
      ['FSD-8812', 'warn', 'In workshop', 100],
      ['FSD-7310', 'warn', 'Due soon', 92],
      ['FSD-4521', 'ok', 'On schedule', 46],
    ].map(([reg, c, t, w]) => (
      <div className="prow block" key={reg as string}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{reg}</b><St c={c as 'ok' | 'warn'} t={t as string} /></div>
        <div className="bar2" style={{ marginTop: '.4rem' }}><i style={{ width: `${w}%` }} /></div>
      </div>
    ))}
  </div>,
];

/** Laurel branch drawn as SVG (for the trust badges). */
function Laurel({ flip }: { flip?: boolean }) {
  const leaves = [0, 1, 2, 3, 4, 5];
  return (
    <svg viewBox="0 0 44 96" aria-hidden="true" style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
      <path d="M32 92 C 14 78, 10 46, 24 8" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {leaves.map((i) => {
        const y = 16 + i * 13;
        const x = 24 - Math.sin((i / 5) * Math.PI) * 9 + i * 0.6;
        return (
          <g key={i}>
            <ellipse cx={x - 8} cy={y} rx="9" ry="4" fill="currentColor" transform={`rotate(${-40 + i * 6} ${x - 8} ${y})`} />
            <ellipse cx={x + 6} cy={y - 4} rx="6.5" ry="3" fill="currentColor" transform={`rotate(${35 - i * 4} ${x + 6} ${y - 4})`} />
          </g>
        );
      })}
    </svg>
  );
}

function useCountUp(target: number, run: boolean, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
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

export default function Landing() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((s) => s.ui.theme);
  const token = useAppSelector((s) => s.auth.token);

  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const stmtRef = useRef<HTMLHeadingElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const machineRef = useRef<HTMLElement>(null);
  const countersRef = useRef<HTMLDivElement>(null);

  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [splash, setSplash] = useState(() => !reduce && !sessionStorage.getItem('ff_splash'));
  const [screen, setScreen] = useState(0);
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [countersOn, setCountersOn] = useState(false);
  const typing = useRef<number | undefined>(undefined);
  const screenRef = useRef(0);

  // Splash loader: once per browser session
  useEffect(() => {
    if (!splash) return;
    const t = window.setTimeout(() => {
      setSplash(false);
      sessionStorage.setItem('ff_splash', '1');
    }, 2100);
    return () => window.clearTimeout(t);
  }, [splash]);

  // Scroll reveal for .rv elements, the tree and the counters
  useEffect(() => {
    document.documentElement.classList.add('js-ready');
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('in');
          if (e.target === countersRef.current) setCountersOn(true);
          io.unobserve(e.target);
        }),
      { threshold: 0.15 },
    );
    rootRef.current?.querySelectorAll('.rv, .machine').forEach((el) => io.observe(el));
    if (countersRef.current) io.observe(countersRef.current);
    return () => {
      io.disconnect();
      document.documentElement.classList.remove('js-ready');
    };
  }, []);

  // Prompt bar: types the question, then shows the answer
  function show(key: string) {
    setAnswer(key);
  }
  function ask(key: string) {
    window.clearInterval(typing.current);
    const text = ANSWERS[key][0];
    if (reduce) {
      setQuery(text);
      show(key);
      return;
    }
    setQuery('');
    setAnswer(null);
    let i = 0;
    typing.current = window.setInterval(() => {
      i++;
      setQuery(text.slice(0, i));
      if (i >= text.length) {
        window.clearInterval(typing.current);
        window.setTimeout(() => show(key), 250);
      }
    }, 38);
  }
  useEffect(() => {
    const t = window.setTimeout(() => ask('assign'), splash ? 3200 : 1400);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(typing.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function onAsk(e: FormEvent) {
    e.preventDefault();
    const t = query.toLowerCase();
    show(/licen|driver/.test(t) ? 'license' : /expens|approv|cost|fuel/.test(t) ? 'expenses' : /serv|maint|repair/.test(t) ? 'service' : 'assign');
  }

  // One scroll handler for: sticky nav, hue shift, statement words, pinned phone, ghost line
  useEffect(() => {
    let raf = 0;
    const words = () => Array.from(stmtRef.current?.querySelectorAll<HTMLElement>('.w') ?? []);
    const letters = () => Array.from(ghostRef.current?.querySelectorAll<HTMLElement>('.c') ?? []);
    const fill = (el: HTMLElement | null, items: HTMLElement[]) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.45)));
      const n = Math.floor(p * items.length);
      items.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    const frame = () => {
      raf = 0;
      navRef.current?.classList.toggle('stuck', scrollY > 20);
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      rootRef.current?.style.setProperty('--h', ((scrollY / max) * 40).toFixed(1));
      fill(stmtRef.current, words());
      fill(ghostRef.current, letters());
      if (innerWidth > 900 && pinRef.current && stickRef.current) {
        const b = pinRef.current.getBoundingClientRect();
        const span = b.height - stickRef.current.offsetHeight;
        if (span > 0) {
          const pr = Math.min(0.999, Math.max(0, -b.top / span));
          const idx = Math.floor(pr * SCREENS.length);
          if (idx !== screenRef.current) {
            screenRef.current = idx;
            setScreen(idx);
          }
          const e = Math.min(1, pr * 6);
          phoneRef.current?.style.setProperty('--ps', (0.86 + 0.14 * e).toFixed(3));
          phoneRef.current?.style.setProperty('--pr', ((1 - e) * -4).toFixed(2) + 'deg');
        }
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', frame);
    frame();
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', frame);
      cancelAnimationFrame(raf);
    };
  }, []);

  function pickScreen(i: number) {
    if (innerWidth <= 900 || !pinRef.current || !stickRef.current) {
      screenRef.current = i;
      setScreen(i);
      return;
    }
    const r = pinRef.current.getBoundingClientRect();
    const span = r.height - stickRef.current.offsetHeight;
    scrollTo({ top: scrollY + r.top + ((i + 0.5) / SCREENS.length) * span, behavior: reduce ? 'auto' : 'smooth' });
  }

  const ctaTo = token ? '/dashboard' : '/register';

  return (
    <div className="lp" ref={rootRef}>
      {/* Splash loader */}
      <div className={`splash ${splash ? '' : 'done'}`} aria-hidden="true">
        <div className="splash-inner">
          <svg width="220" height="150" viewBox="0 0 220 150">
            <path className="road" d="M20 110 C 70 110, 80 40, 130 40 S 190 70, 200 70" stroke="#5DBB72" strokeWidth="10" fill="none" strokeLinecap="round" />
            <circle className="dot1" cx="20" cy="110" r="14" fill="#fff" stroke="#5DBB72" strokeWidth="8" />
            <circle className="dot2" cx="200" cy="70" r="14" fill="#5DBB72" />
            <g className="truck" transform="translate(96 4)">
              <rect x="0" y="8" width="34" height="22" rx="4" fill="#1F8A52" />
              <path d="M34 14h10l6 8v8H34z" fill="#1F8A52" />
              <circle cx="9" cy="32" r="5" fill="#0D1B18" /><circle cx="42" cy="32" r="5" fill="#0D1B18" />
            </g>
          </svg>
          <span className="pill">🚚 Dispatch ready</span>
        </div>
      </div>

      <header className="lnav" ref={navRef}>
        <div className="wrap">
          <Brand />
          <nav className="links" aria-label="Page sections">
            <a href="#how">How it works</a>
            <a href="#machine">Workflow</a>
            <a href="#roles">Roles</a>
            <a href="#faq">Questions</a>
          </nav>
          <div className="nav-right">
            <button className="btn plain icon" onClick={() => dispatch(toggleTheme())} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {token ? (
              <Link className="btn" to="/dashboard">Open dashboard</Link>
            ) : (
              <>
                <Link className="btn plain hide-sm" to="/login">Log in</Link>
                <Link className="btn" to="/register">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="hero">
          <div className="fl" style={{ left: '6%', top: '30%' }}>TR-1046 <span style={{ color: 'var(--info)' }}>In transit</span></div>
          <div className="fl" style={{ right: '7%', top: '24%' }}>FSD-4521 available</div>
          <div className="fl" style={{ left: '12%', bottom: '12%' }}>3 expenses to approve</div>
          <div className="fl" style={{ right: '10%', bottom: '16%' }}>License valid</div>
          <div className="wrap">
            <h1 aria-label="Dispatch every trip without the phone calls.">
              <span className="l" aria-hidden="true"><span style={{ ['--i' as string]: 0 }}>Dispatch every trip</span></span>
              <span className="l" aria-hidden="true"><span style={{ ['--i' as string]: 1 }}>without the phone calls.</span></span>
            </h1>
            <p className="sub">FleetFlow keeps vehicles, drivers, deliveries, fuel and expenses in one place for transport companies in Faisalabad.</p>
            <div className="ask">
              <form className="askbar" onSubmit={onAsk} autoComplete="off">
                <input aria-label="Ask FleetFlow" placeholder="What do you need to dispatch today?" value={query} onChange={(e) => setQuery(e.target.value)} />
                <button aria-label="Ask">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </form>
              <div className="chips">
                {Object.entries(ANSWERS).map(([k, [lbl]]) => (
                  <button key={k} className="chip" onClick={() => ask(k)}>{lbl}</button>
                ))}
              </div>
              {answer && (
                <div className="ans" role="status" aria-live="polite" key={answer}>
                  <b>{ANSWERS[answer][0]}</b>
                  <span>{ANSWERS[answer][1]}</span>
                  <small>Sample data</small>
                </div>
              )}
            </div>
            <div className="faces" aria-hidden="true">
              {[['IB', '#DDF0E8'], ['AK', '#FFE3A8'], ['HS', '#CFE3F5'], ['SJ', '#FAD5CC'], ['RM', '#E4DBF5']].map(([t, c]) => (
                <span key={t} style={{ background: c }}>{t}</span>
              ))}
            </div>
            <p className="note">Built for transport companies in Faisalabad, Pakistan. Answers shown are sample data.</p>
          </div>
        </section>

        {/* Trust badges */}
        <section className="trust">
          <div className="wrap rv">
            <p className="kicker">Built to the course brief</p>
            <div className="laurels">
              <div className="laurel"><Laurel /><div className="mid"><b>6 roles</b><span>One system</span></div><Laurel flip /></div>
              <div className="laurel featured"><Laurel /><div className="mid"><b>Rules first</b><span>Checked on the server</span><div className="stars">★★★★★</div></div><Laurel flip /></div>
              <div className="laurel"><Laurel /><div className="mid"><b>Phone ready</b><span>Drivers on the go</span></div><Laurel flip /></div>
            </div>
            <p className="fine">Badges describe how FleetFlow is built. They are not third-party awards.</p>
          </div>
        </section>

        {/* Statement */}
        <section className="statement">
          <div className="wrap">
            <h2 ref={stmtRef}>
              {STATEMENT.split(' ').map((w, i) => (
                <span key={i}><span className="w">{w}</span> </span>
              ))}
            </h2>
          </div>
        </section>

        {/* Pinned phone */}
        <section className="pin2" id="how" ref={pinRef}>
          <div className="stick2" ref={stickRef}>
            <div className="wrap pgrid">
              <div className="copy">
                <h2>Never chase a driver again.</h2>
                <p>Every vehicle, driver and trip has a status, and every change has an owner. Pick a job to see how it looks on a phone.</p>
                <div className="opts" role="group" aria-label="Jobs">
                  {['Assign trips', 'Track delivery', 'Approve expenses', 'Service on time'].map((t, i) => (
                    <button key={t} className="opt" aria-pressed={screen === i} onClick={() => pickScreen(i)}>
                      <i>{i + 1}</i>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="phonewrap">
                <div className="phone" ref={phoneRef}>
                  <div className="screen">{SCREENS[screen]}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Branching workflow ("dispatch machine") */}
        <section className="machine" id="machine" ref={machineRef}>
          <div className="wrap">
            <h2>This is your dispatch machine.</h2>
            <svg className="tree" viewBox="0 0 760 120" preserveAspectRatio="none" aria-hidden="true">
              <circle cx="380" cy="8" r="8" />
              <path pathLength={1} d="M380 8 V 50 Q 380 60 370 60 H 140 Q 127 60 127 73 V 118" />
              <path pathLength={1} d="M380 8 V 118" />
              <path pathLength={1} d="M380 8 V 50 Q 380 60 390 60 H 620 Q 633 60 633 73 V 118" />
            </svg>
            <div className="branches">
              <div className="bcard" style={{ ['--d' as string]: '300ms' }}>
                <div className="vis">
                  <div className="note-card"><b>New order</b><br />Faisalabad → Lahore · 8,000 kg<small>Textile bales for Crescent Textile</small></div>
                </div>
                <span className="num">1</span>
                <h3>Manager creates the order</h3>
                <p>Customer, cargo, weight, route and freight charge go in once. The trip starts as pending.</p>
              </div>
              <div className="bcard" style={{ ['--d' as string]: '500ms' }}>
                <div className="vis">
                  <div className="pill">FSD-4521 <St c="ok" t="Best match" /></div>
                  <div className="pill">Imran Butt <St c="ok" t="Licence valid" /></div>
                  <div className="pill">FSD-8812 <St c="warn" t="Blocked" /></div>
                </div>
                <span className="num">2</span>
                <h3>Dispatcher assigns smartly</h3>
                <p>FleetFlow ranks free trucks and licensed drivers. Anything that breaks a rule is blocked.</p>
              </div>
              <div className="bcard" style={{ ['--d' as string]: '700ms' }}>
                <div className="vis">
                  <div className="pill">Started <St c="go" t="08:10" /></div>
                  <div className="pill">Sheikhupura <St c="go" t="11:20" /></div>
                  <div className="pill">Delivered <St c="ok" t="14:05" /></div>
                </div>
                <span className="num">3</span>
                <h3>Driver delivers, report is ready</h3>
                <p>The driver updates status from a phone. Costs, profit and the full timeline are calculated automatically.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Rules */}
        <section className="s">
          <div className="wrap">
            <div className="head rv"><h2>Built to enforce the rules.</h2></div>
            <div className="two">
              <div className="big rv">
                <div className="vis">
                  <div className="pill">FSD-8812 <St c="warn" t="In maintenance" /></div>
                  <div className="pill">Zahid Mehmood <St c="warn" t="License expired" /></div>
                </div>
                <h3>Rules, not reminders</h3>
                <p>A truck in the workshop or a driver with an expired license never reaches dispatch. The server checks again before anything is saved.</p>
              </div>
              <div className="big rv" style={{ ['--d' as string]: '120ms' }}>
                <div className="vis">
                  <div className="pill">Assigned <St c="ok" t="08:10" /></div>
                  <div className="pill">In transit <St c="go" t="11:20" /></div>
                  <div className="pill">Delivered <St c="ok" t="14:05" /></div>
                </div>
                <h3>Every status recorded</h3>
                <p>From order to approved expenses, each change has a time and an owner, so nobody has to ask what happened.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Counters */}
        <section className="s" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="head rv"><h2>Made for a real fleet.</h2><p>A Faisalabad company with 50 trucks and 35 drivers (example numbers).</p></div>
            <div className="counters" ref={countersRef}>
              <Counter value={50} label="Trucks tracked" run={countersOn} />
              <Counter value={35} label="Drivers" run={countersOn} />
              <Counter value={6} label="Roles" run={countersOn} />
              <Counter value={100} suffix="%" label="Rules checked on server" run={countersOn} />
            </div>
          </div>
        </section>

        {/* Roles */}
        <section className="s" id="roles" style={{ background: 'var(--soft)' }}>
          <div className="wrap">
            <div className="head rv"><h2>Six roles, one system.</h2><p>Everyone sees only their own work. The server enforces it.</p></div>
            <div className="roles">
              {[
                ['S', '#DDF0E8', 'Super Admin', 'Manages users, roles, companies and the audit log.', '-2deg', 0],
                ['F', '#FFE3A8', 'Fleet Manager', 'Creates orders and trips, and keeps vehicle and driver records current.', '1.5deg', 80],
                ['D', '#CFE3F5', 'Dispatcher', 'Assigns an eligible vehicle and driver to each trip.', '-1deg', 160],
                ['D', '#FAD5CC', 'Driver', 'Starts the trip, updates the location and submits expenses from a phone.', '2deg', 0],
                ['M', '#E4DBF5', 'Maintenance Staff', 'Handles service requests and returns vehicles to the road.', '-1.5deg', 80],
                ['A', '#DDF0E8', 'Accountant', 'Approves or rejects expenses and reads fuel and cost reports.', '1deg', 160],
              ].map(([l, c, h, p, r, d]) => (
                <div key={h as string} className="role rv" style={{ ['--r' as string]: r, ['--d' as string]: `${d}ms` }}>
                  <b style={{ ['--c' as string]: c }}>{l}</b>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="s" id="faq">
          <div className="wrap">
            <div className="head rv"><h2>Questions, answered.</h2></div>
            <div className="faq rv">
              <details><summary>Does FleetFlow track trucks live with GPS?</summary><p>No. Drivers update the current location from their phone during the trip. Live GPS is outside this version.</p></details>
              <details><summary>Who can see what?</summary><p>Each role gets its own menus and actions, and the server rejects anything outside a user’s permissions.</p></details>
              <details><summary>What happens when a license expires?</summary><p>The driver is blocked from new assignments until the license is renewed, and the dispatcher sees the reason.</p></details>
              <details><summary>How is trip profit calculated?</summary><p>Freight charge minus approved expenses (fuel, tolls, allowance, repairs, other). Pending expenses are shown separately.</p></details>
              <details><summary>Can drivers use it on a phone?</summary><p>Yes. The driver screens are built for small screens first.</p></details>
            </div>
          </div>
        </section>

        {/* Close */}
        <section className="close">
          <div className="wrap rv">
            <h2>Build your dispatch desk now.<br /><span>Sign in and start.</span></h2>
            <div className="ticks">
              <span><Check size={18} /> Vehicles and drivers in one place</span>
              <span><Check size={18} /> Rules checked on the server</span>
              <span><Check size={18} /> Works on a phone</span>
            </div>
            <Link className="btn" to={ctaTo} style={{ minHeight: 54, padding: '0 2rem', fontSize: '1.05rem' }}>Get started</Link>
          </div>
          <div className="ghost wrap" ref={ghostRef} aria-label={GHOST}>
            {GHOST.split('').map((ch, i) => (
              <span key={i} className="c" aria-hidden="true">{ch}</span>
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
