import { useEffect, useRef, useState, type MouseEvent as RMouseEvent } from 'react';
import { cssVar, throughProgress, useScrub } from '../../lib/motion';
import { TEAM, firstName, initials, type Member } from '../../lib/team';

function Face({ m, big }: { m: Member; big?: boolean }) {
  return m.photo ? (
    <img src={m.photo} alt="" loading="lazy" decoding="async" />
  ) : (
    <span className={`ini ${big ? 'big' : ''}`} aria-hidden="true">{initials(m.name)}</span>
  );
}

/**
 * One card per member.
 * Hover (or keyboard focus): the card tilts toward the cursor, the photo
 * zooms and drifts the other way, a soft light follows the cursor and the
 * details slide up from the bottom. Click opens the full profile.
 */
function MemberCard({ m, i, onOpen }: { m: Member; i: number; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);

  function move(e: RMouseEvent<HTMLButtonElement>) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5; // -0.5 … 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 9).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 11).toFixed(2)}deg`);
    el.style.setProperty('--px', x.toFixed(3));
    el.style.setProperty('--py', y.toFixed(3));
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
  }
  function leave() {
    const el = ref.current;
    if (!el) return;
    ['--rx', '--ry', '--px', '--py'].forEach((v) => el.style.removeProperty(v));
  }

  return (
    <div className="mwrap rv" style={{ ['--d' as string]: `${(i % 3) * 110 + Math.floor(i / 3) * 80}ms` }}>
      <button
        ref={ref}
        className="mcard"
        style={{ ['--tint' as string]: m.tint }}
        onMouseMove={move}
        onMouseLeave={leave}
        onClick={onOpen}
        aria-label={`${m.name}, ${m.role}. Open profile`}
      >
        <span className="mimg"><Face m={m} /></span>
        <span className="glare" aria-hidden="true" />
        <span className="shade" aria-hidden="true" />
        {i === 0 && <span className="badge">Admin</span>}
        <span className="go" aria-hidden="true">
          <svg viewBox="0 0 20 20"><path d="M6 14 14 6M8 6h6v6" /></svg>
        </span>
        <span className="minfo">
          <span className="mrole">{m.role}</span>
          <b className="mname">{m.name}</b>
          <span className="mmore">
            <span>
              <span className="mhead">{m.headline}</span>
              <span className="mlist">
                {m.built.slice(0, 4).map((b, k) => (
                  <span key={b} style={{ ['--k' as string]: k }}>{b}</span>
                ))}
              </span>
              <span className="mopen">See {firstName(m.name)}’s full profile <em>→</em></span>
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}

function Modal({ m, onClose }: { m: Member; onClose: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setLeaving(true);
    window.setTimeout(onClose, 320);
  };
  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`tmodal ${leaving ? 'leave' : ''}`} role="dialog" aria-modal="true" aria-label={m.name} onClick={close}>
      <div className="tm-card" onClick={(e) => e.stopPropagation()}>
        <div className="tm-photo" style={{ ['--tint' as string]: m.tint }}>
          <Face m={m} big />
        </div>
        <div className="tm-body">
          <button className="tm-x" ref={closeRef} onClick={close} aria-label="Close">
            <svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15" /></svg>
          </button>
          <span className="tm-role">{m.role}</span>
          <h3>{m.name}</h3>
          <p className="tm-q">“{m.quote}”</p>
          <h4>What {firstName(m.name)} built</h4>
          <ul>
            {m.built.map((b, i) => (
              <li key={b} style={{ ['--k' as string]: i }}>{b}</li>
            ))}
          </ul>
          <h4>Where to find it in the code</h4>
          <p className="files">
            {m.files.map((f) => (
              <code key={f}>{f}</code>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

const COUNT: Record<number, string> = { 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven' };

export default function Team() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  // the middle column floats a little slower than the others while scrolling
  useScrub(
    () => throughProgress(gridRef.current),
    (p) => cssVar(gridRef.current, '--p', p),
  );

  return (
    <section className="s team" id="team">
      <div className="wrap">
        <div className="head rv">
          <h2>Meet the team behind <span>FleetFlow.</span></h2>
          <p>{COUNT[TEAM.length] ?? TEAM.length} students, one fleet system. Point at a card to see who built what.</p>
        </div>
        <div className="mgrid" ref={gridRef}>
          {TEAM.map((m, i) => (
            <MemberCard key={m.name} m={m} i={i} onOpen={() => setOpen(i)} />
          ))}
        </div>
      </div>
      {open !== null && <Modal m={TEAM[open]} onClose={() => setOpen(null)} />}
    </section>
  );
}
