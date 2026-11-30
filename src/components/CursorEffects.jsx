import { useEffect, useRef, useState } from 'react';

export function CursorEffects({ reducedMotion, highContrast }) {
  const [enabled, setEnabled] = useState(false);
  const glowRef = useRef(null);
  const [trail, setTrail] = useState([]);
  const lastTrailTime = useRef(0);
  const idCounter = useRef(0);

  useEffect(() => {
    if (reducedMotion || highContrast || typeof window === 'undefined') {
      setEnabled(false);
      return;
    }
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setEnabled(finePointer.matches);
    update();
    finePointer.addEventListener('change', update);
    return () => finePointer.removeEventListener('change', update);
  }, [highContrast, reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let targetX = -400;
    let targetY = -400;
    let currentX = -400;
    let currentY = -400;

    const tick = () => {
      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${currentX - 180}px, ${currentY - 180}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      targetX = e.clientX;
      targetY = e.clientY;

      const now = performance.now();
      if (now - lastTrailTime.current > 45) {
        lastTrailTime.current = now;
        idCounter.current += 1;
        const dotId = idCounter.current;
        setTrail((prev) => [
          ...prev.slice(-7),
          { id: dotId, x: e.clientX, y: e.clientY, createdAt: now },
        ]);
      }
    };

    const cleanupInterval = window.setInterval(() => {
      const now = performance.now();
      setTrail((prev) => prev.filter((d) => now - d.createdAt < 460));
    }, 120);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(cleanupInterval);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-30 overflow-hidden">
      <div
        ref={glowRef}
        className="w-[360px] h-[360px] rounded-full opacity-55 will-change-transform"
        style={{
          transform: 'translate3d(-400px, -400px, 0)',
          background:
            'radial-gradient(circle, rgba(56, 169, 245, 0.24) 0%, rgba(103, 232, 249, 0.14) 38%, transparent 72%)',
        }}
      />

      {trail.map((dot, idx) => {
        const ratio = (idx + 1) / Math.max(1, trail.length);
        return (
          <span
            key={dot.id}
            className="fixed rounded-full transition-opacity duration-300"
            style={{
              left: dot.x - 4,
              top: dot.y - 4,
              width: 8,
              height: 8,
              opacity: ratio * 0.42,
              transform: `scale(${0.5 + ratio * 0.5})`,
              background: 'radial-gradient(circle, rgba(103,232,249,0.95), rgba(56,169,245,0.4))',
            }}
          />
        );
      })}
    </div>
  );
}
