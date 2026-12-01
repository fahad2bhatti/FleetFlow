import { useEffect, useRef, useState } from 'react';
import { cssVar, throughProgress, useScrub } from '../../lib/motion';
import { TEAM, firstName, initials, type Member } from '../../lib/team';

function Face({ m, big }: { m: Member; big?: boolean }) {
  return m.photo ? (
    <img src={m.photo} alt={m.name} loading="lazy" decoding="async" />
  ) : (
    <span className={`ini ${big ? 'big' : ''}`} aria-hidden="true">{initials(m.name)}</span>
  );
}

function PhotoCard({ m, onOpen }: { m: Member; onOpen: () => void }) {
  return (
    <button className="tcard photo rv" style={{ ['--tint' as string]: m.tint }} onClick={onOpen} aria-label={`About ${m.name}, ${m.role}`}>
      <Face m={m} />
      <span className="shade" aria-hidden="true" />
      <span className="q">“{m.quote}”</span>
      <span className="who">{m.name} / {m.role}</span>
      <span className="go" aria-hidden="true">
        <em>See {firstName(m.name)}’s part</em>
        <svg viewBox="0 0 20 20"><path d="M6 14 14 6M8 6h6v6" /></svg>
      </span>
    </button>
  );
}

function TextCard({ m, onOpen }: { m: Member; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <article className={`tcard text rv ${open ? 'open' : ''}`}>
      <div className="tag">
        <span className="dot" style={{ background: m.tint }}>{initials(m.name)}</span>
        {m.name}
      </div>
      <h3>{m.headline}</h3>
      <div className="more">
        <div>
          <ul>
            {m.built.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <p className="files">
            {m.files.map((f) => (
              <code key={f}>{f}</code>
            ))}
          </p>
        </div>
      </div>
      <div className="acts">
        <button className="ghostbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Show less' : 'Read more'}
        </button>
        <button className="linkbtn" onClick={onOpen}>
          Profile <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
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

/** Photo and text cards mixed, spread over four columns that drift at different speeds. */
const ORDER: [number, 'photo' | 'text'][] = [
  [0, 'text'], [0, 'photo'], [1, 'text'], [1, 'photo'],
  [2, 'photo'], [2, 'text'], [3, 'photo'], [3, 'text'],
  [4, 'text'], [4, 'photo'], [5, 'text'], [5, 'photo'],
];
const COUNT: Record<number, string> = { 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven' };
const DRIFT = [-50, 40, -25, 60]; // px of parallax per column

export default function Team() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const cols: [number, 'photo' | 'text'][][] = [[], [], [], []];
  ORDER.forEach((c, i) => cols[i % 4].push(c));

  useScrub(
    () => throughProgress(gridRef.current),
    (p) => cssVar(gridRef.current, '--p', p),
  );

  return (
    <section className="s team" id="team">
      <div className="wrap">
        <div className="head rv">
          <h2>Meet the team behind FleetFlow.</h2>
          <p>{COUNT[TEAM.length] ?? TEAM.length} students, one fleet system. Tap a card to see who built what.</p>
        </div>
        <div className="tgrid" ref={gridRef}>
          {cols.map((col, ci) => (
            <div className="tcol" key={ci} style={{ ['--k' as string]: DRIFT[ci] }}>
              {col.map(([mi, kind]) =>
                kind === 'photo' ? (
                  <PhotoCard key={`p${mi}`} m={TEAM[mi]} onOpen={() => setOpen(mi)} />
                ) : (
                  <TextCard key={`t${mi}`} m={TEAM[mi]} onOpen={() => setOpen(mi)} />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      {open !== null && <Modal m={TEAM[open]} onClose={() => setOpen(null)} />}
    </section>
  );
}
