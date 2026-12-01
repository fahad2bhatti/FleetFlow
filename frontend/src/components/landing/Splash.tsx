import { LogoMark } from '../Logo';

/**
 * Intro animation (once per browser session):
 * logo pops in → "Your fleet" pill → the pill branches into three
 * cards → the whole thing dissolves into the hero.
 */
export default function Splash({ leaving }: { leaving: boolean }) {
  return (
    <div className={`splash ${leaving ? 'leave' : ''}`} aria-hidden="true">
      <div className="sp-stack">
        <div className="sp-logo">
          <LogoMark size={86} />
        </div>
        <div className="sp-pill">
          <span>🚚</span> Your fleet · 50 trucks
        </div>
        <svg className="sp-lines" viewBox="0 0 360 70" fill="none">
          <path pathLength={1} d="M180 0 V 22 Q 180 34 168 34 H 72 Q 60 34 60 46 V 70" />
          <path pathLength={1} d="M180 0 V 70" />
          <path pathLength={1} d="M180 0 V 22 Q 180 34 192 34 H 288 Q 300 34 300 46 V 70" />
        </svg>
        <div className="sp-cards">
          <div style={{ ['--d' as string]: '0ms' }}>
            <i style={{ background: '#CFE3F5' }} />
            Vehicles<b>50</b>
          </div>
          <div style={{ ['--d' as string]: '90ms' }}>
            <i style={{ background: '#BFE6CF' }} />
            Drivers<b>35</b>
          </div>
          <div style={{ ['--d' as string]: '180ms' }}>
            <i style={{ background: '#F6D3DF' }} />
            Trips today<b>12</b>
          </div>
        </div>
      </div>
    </div>
  );
}
