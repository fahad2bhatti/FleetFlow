import { useEffect, useRef, useState } from 'react';
import { clamp, cssVar, pinProgress, smoothScrollTo, useScrub } from '../../lib/motion';

const STATEMENT = 'We don’t just list your trucks. We make every dispatch happen.';

function St({ c, t }: { c: 'ok' | 'go' | 'warn'; t: string }) {
  return (
    <span className={`st ${c}`}>
      <i />
      {t}
    </span>
  );
}

const JOBS = ['Assign trips', 'Track delivery', 'Approve expenses', 'Service on time'];

/** Phone screens. Each child with className "row" slides in one after another. */
const SCREENS = [
  {
    title: 'Give every trip the right truck',
    sub: 'TR-1049 · Faisalabad → Lahore',
    body: (
      <>
        <div className="row hl" style={{ ['--k' as string]: 0 }}><span>Cargo</span><b>8,000 kg</b></div>
        <div className="row sel" style={{ ['--k' as string]: 1 }}><b>FSD-4521</b><St c="ok" t="Best match" /></div>
        <div className="row" style={{ ['--k' as string]: 2 }}><b>FSD-8812</b><St c="warn" t="In workshop" /></div>
        <div className="row sel" style={{ ['--k' as string]: 3 }}><b>Imran Butt</b><St c="ok" t="Licence valid" /></div>
        <div className="row" style={{ ['--k' as string]: 4 }}><b>Zahid Mehmood</b><St c="warn" t="Expired" /></div>
        <div className="row pbtn" style={{ ['--k' as string]: 5 }}>Assign to trip</div>
      </>
    ),
  },
  {
    title: 'Know where every load is',
    sub: 'TR-1046 · in transit',
    body: (
      <>
        <div className="row route" style={{ ['--k' as string]: 0 }}>
          <em className="a" /><span className="tr">🚚</span><em className="b" />
          <small className="l">Faisalabad</small><small className="r">Lahore</small>
        </div>
        <div className="row" style={{ ['--k' as string]: 1 }}><span>Status</span><St c="go" t="In transit" /></div>
        <div className="row" style={{ ['--k' as string]: 2 }}><span>Last seen</span><b>Sheikhupura bypass</b></div>
        <div className="row" style={{ ['--k' as string]: 3 }}><span>ETA</span><b>14:05</b></div>
        <div className="row pbtn" style={{ ['--k' as string]: 4 }}>Update location</div>
      </>
    ),
  },
  {
    title: 'Approve costs in one tap',
    sub: '3 expenses waiting',
    body: (
      <>
        <div className="row" style={{ ['--k' as string]: 0 }}><span><b>Toll</b><br />TR-1045</span><b>PKR 1,850</b></div>
        <div className="row" style={{ ['--k' as string]: 1 }}><span><b>Fuel</b><br />TR-1046</span><b>PKR 32,400</b></div>
        <div className="row" style={{ ['--k' as string]: 2 }}><span><b>Tyre repair</b><br />TR-1044</span><b>PKR 6,200</b></div>
        <div className="row total" style={{ ['--k' as string]: 3 }}><span>Trip profit after approval</span><b>PKR 41,200</b></div>
        <div className="row pbtn" style={{ ['--k' as string]: 4 }}>Approve all 3</div>
      </>
    ),
  },
  {
    title: 'Never miss a service',
    sub: 'Workshop plan',
    body: (
      <>
        {[
          ['FSD-8812', 'warn', 'In workshop', 100],
          ['FSD-7310', 'warn', 'Due in 400 km', 92],
          ['LEA-2290', 'warn', 'Due in 9 days', 81],
          ['FSD-4521', 'ok', 'On schedule', 46],
        ].map(([reg, c, t, w], k) => (
          <div className="row block" key={reg as string} style={{ ['--k' as string]: k, ['--w' as string]: `${w}%` }}>
            <div className="sp"><b>{reg}</b><St c={c as 'ok' | 'warn'} t={t as string} /></div>
            <div className="bar"><i /></div>
          </div>
        ))}
        <div className="row pbtn" style={{ ['--k' as string]: 4 }}>Book service</div>
      </>
    ),
  },
];

// How the pinned scroll is split up:  A = phone rises, B = phone moves right, C = the four jobs
const A_END = 0.16;
const B_START = 0.17;
const B_END = 0.3;

export default function StoryPin() {
  const secRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState(0);
  const screenRef = useRef(0);
  const words = STATEMENT.split(' ');

  // How far the phone has to travel from the centre of the screen to its slot on the right
  useEffect(() => {
    const measure = () => {
      const stage = stageRef.current;
      const slot = slotRef.current;
      if (!stage || !slot) return;
      const s = slot.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      stage.style.setProperty('--dx', `${st.left + st.width / 2 - (s.left + s.width / 2)}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useScrub(
    () => (window.innerWidth > 900 ? pinProgress(secRef.current) : 1),
    (p) => {
      const stage = stageRef.current;
      const a = clamp(p / A_END);
      const b = clamp((p - B_START) / (B_END - B_START));
      const c = clamp((p - B_END) / (1 - B_END));
      cssVar(stage, '--a', a);
      cssVar(stage, '--b', b);
      cssVar(stage, '--c', c);
      if (window.innerWidth <= 900) return;
      const idx = Math.min(JOBS.length - 1, Math.floor(c * JOBS.length));
      cssVar(stage, '--sp', clamp(c * JOBS.length - idx));
      if (idx !== screenRef.current) {
        screenRef.current = idx;
        setScreen(idx);
      }
    },
  );

  function pick(i: number) {
    const sec = secRef.current;
    if (window.innerWidth <= 900 || !sec) {
      screenRef.current = i;
      setScreen(i);
      return;
    }
    const top = sec.getBoundingClientRect().top + window.scrollY;
    const span = sec.offsetHeight - window.innerHeight;
    const at = B_END + (1 - B_END) * ((i + 0.5) / JOBS.length);
    smoothScrollTo(top + span * at, 1000);
  }

  return (
    <section className="story" id="how" ref={secRef}>
      <div className="story-stage" ref={stageRef}>
        <h2 className="stmt" aria-label={STATEMENT} style={{ ['--n' as string]: words.length }}>
          {words.map((w, i) => (
            <span key={i} className="w" style={{ ['--i' as string]: i }} aria-hidden="true">
              {w}{' '}
            </span>
          ))}
        </h2>

        <div className="wrap pgrid">
          <div className="copy">
            <span className="line" aria-hidden="true" />
            <h2>Never chase a driver again.</h2>
            <p>Every vehicle, driver and trip has a status, and every change has an owner. Pick a job to see it on a phone.</p>
            <div className="jobs">
              <b>Made for your fleet.</b>
              <span>Real jobs. Rules checked on the server.</span>
              <div className="opts" role="group" aria-label="Jobs">
                {JOBS.map((t, i) => (
                  <button key={t} className="opt" aria-pressed={screen === i} onClick={() => pick(i)}>
                    <i aria-hidden="true">{i + 1}</i>
                    {t}
                    <svg className="tick" viewBox="0 0 20 20" aria-hidden="true">
                      <circle cx="10" cy="10" r="8.5" />
                      <path d="M6 10.4 8.7 13 14 7.6" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
            <p className="keep" aria-hidden="true">Keep scrolling <span>↓</span></p>
          </div>

          <div className="slot" ref={slotRef}>
            <div className="phone">
              <div className="screen">
                <div className="notch" />
                {SCREENS.map((s, i) => (
                  <div key={i} className={`scr ${i === screen ? 'on' : i < screen ? 'past' : ''}`} aria-hidden={i !== screen}>
                    <div className="ptitle">{s.title}</div>
                    <div className="psub">{s.sub}</div>
                    {s.body}
                  </div>
                ))}
              </div>
            </div>
            <small className="illus">Sample data shown for illustration.</small>
          </div>
        </div>
      </div>
    </section>
  );
}
