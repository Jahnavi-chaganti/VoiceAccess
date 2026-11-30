import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

function useDesktopHoverEnabled(disabled) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      setEnabled(false);
      return;
    }
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(mq.matches && !rm.matches);
    sync();
    mq.addEventListener('change', sync);
    rm.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      rm.removeEventListener('change', sync);
    };
  }, [disabled]);
  return enabled;
}

export function GlassCard({
  children,
  className = '',
  interactive = true,
  delay = 0,
  ariaLabel,
  ariaLabelledBy,
  as = 'div',
  role,
}) {
  const ref = useRef(null);
  const canHover = useDesktopHoverEnabled(!interactive);

  const handleMouseMove = (e) => {
    if (!canHover || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    ref.current.style.setProperty('--spot-x', `${x}px`);
    ref.current.style.setProperty('--spot-y', `${y}px`);
    ref.current.style.setProperty('--spot-opacity', '1');

    const rx = (((y / rect.height) - 0.5) * -3.5).toFixed(2);
    const ry = (((x / rect.width) - 0.5) * 3.5).toFixed(2);
    ref.current.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
  };

  const handleMouseLeave = () => {
    if (!ref.current) return;
    ref.current.style.setProperty('--spot-opacity', '0');
    ref.current.style.transform = '';
  };

  const MotionTag =
    as === 'section'
      ? motion.section
      : as === 'article'
        ? motion.article
        : as === 'aside'
          ? motion.aside
          : motion.div;

  return (
    <MotionTag
      ref={ref}
      role={role}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`va-glass va-glass-interactive rounded-2xl ${className}`}
    >
      {children}
    </MotionTag>
  );
}

export function MagneticButton({
  children,
  className = '',
  onClick,
  type = 'button',
  disabled = false,
  id,
  ariaLabel,
  ariaPressed,
  strength = 6,
}) {
  const btnRef = useRef(null);
  const canHover = useDesktopHoverEnabled(disabled);

  const handleMouseMove = (e) => {
    if (!canHover || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    btnRef.current.style.transform = `translate3d(${(dx * strength).toFixed(1)}px, ${(dy * strength).toFixed(1)}px, 0)`;
  };

  const handleMouseLeave = () => {
    if (!btnRef.current) return;
    btnRef.current.style.transform = '';
  };

  return (
    <button
      ref={btnRef}
      id={id}
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`transition-transform duration-200 ease-out active:scale-[0.97] ${className}`}
    >
      {children}
    </button>
  );
}
