const BALLOONS = [
  { left: '4%', top: '18%', bg: '#ff4f8b', delay: '0s', scale: 1 },
  { left: '14%', top: '58%', bg: '#ffc531', delay: '-2s', scale: .8 },
  { left: '82%', top: '12%', bg: '#7a4fe0', delay: '-1s', scale: 1.1 },
  { left: '91%', top: '52%', bg: '#17b3a8', delay: '-3s', scale: .85 },
  { left: '72%', top: '66%', bg: '#4fb3ff', delay: '-4s', scale: .7 },
];

export function Balloons() {
  return (
    <div className="bd-balloons" aria-hidden="true">
      {BALLOONS.map((b, i) => (
        <span key={i} className="bd-balloon" style={{ left: b.left, top: b.top, background: b.bg, borderBottomColor: b.bg, animationDelay: b.delay, transform: `scale(${b.scale})` }}>
          <span className="bd-shine" />
        </span>
      ))}
    </div>
  );
}
