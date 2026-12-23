import { useRef } from 'react';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The content tilts and leans toward the mouse with a soft glow, then springs back when the mouse leaves.
// Mouse only: touch screens and people who turned motion off in their system settings see a still card.
// The outer box keeps its place, so measuring it stays steady while the inside moves.
export default function Tilt({ className = '', glow = 'rgba(10,62,204,0.11)', base = '#fff', children }) {
  const inner = useRef(null);

  function move(event) {
    if (event.pointerType !== 'mouse' || still()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const dx = x - 0.5;
    const dy = y - 0.5;
    const f = Math.min(1, 300 / box.width); // wide cards move less
    Object.assign(inner.current.style, {
      transform: `perspective(700px) rotateX(${-dy * 14 * f}deg) rotateY(${dx * 14 * f}deg) translate(${dx * 8 * f}px, ${dy * 8}px) scale(${1 + 0.04 * f})`,
      transition: 'transform 140ms ease-out, box-shadow 200ms ease-out',
      background: `radial-gradient(circle 130px at ${x * 100}% ${y * 100}%, ${glow}, transparent 70%) ${base}`,
      boxShadow: '0 14px 30px -12px rgba(10,62,204,0.38)',
      borderRadius: '14px',
      zIndex: 1,
    });
  }

  function leave() {
    Object.assign(inner.current.style, {
      transform: '', background: '', boxShadow: '', borderRadius: '', zIndex: '',
      transition: 'transform 700ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 300ms ease-out',
    });
  }

  return (
    <div className={className} onPointerMove={move} onPointerLeave={leave}>
      <div ref={inner} className="relative h-full">{children}</div>
    </div>
  );
}
