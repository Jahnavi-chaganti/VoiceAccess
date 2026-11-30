import { motion } from 'motion/react';

const PARTICLES = [
  { id: 1, left: '8%', top: '18%', size: 6, duration: 13, delay: 0 },
  { id: 2, left: '19%', top: '72%', size: 8, duration: 16, delay: 1.5 },
  { id: 3, left: '31%', top: '34%', size: 5, duration: 11, delay: 0.8 },
  { id: 4, left: '44%', top: '82%', size: 7, duration: 15, delay: 2.2 },
  { id: 5, left: '58%', top: '22%', size: 9, duration: 17, delay: 0.4 },
  { id: 6, left: '69%', top: '64%', size: 6, duration: 14, delay: 1.8 },
  { id: 7, left: '82%', top: '28%', size: 8, duration: 12, delay: 2.7 },
  { id: 8, left: '91%', top: '76%', size: 5, duration: 15, delay: 1.1 },
  { id: 9, left: '14%', top: '48%', size: 4, duration: 14, delay: 3.1 },
  { id: 10, left: '75%', top: '46%', size: 6, duration: 16, delay: 0.9 },
];

export function GlassBackdrop({ reducedMotion, highContrast }) {
  if (highContrast) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-black pointer-events-none"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
      style={{
        background:
          'linear-gradient(155deg, #EAF6FF 0%, #D8EEFF 52%, #E5F4FF 100%)',
      }}
    >
      <motion.div
        className="absolute -inset-[20%] opacity-70"
        style={{
          background:
            'radial-gradient(circle at 22% 24%, rgba(114, 204, 255, 0.35), transparent 44%), radial-gradient(circle at 78% 28%, rgba(103, 232, 249, 0.34), transparent 42%), radial-gradient(circle at 52% 82%, rgba(56, 169, 245, 0.25), transparent 46%)',
        }}
        animate={
          reducedMotion
            ? undefined
            : {
                transform: [
                  'translate3d(0px, 0px, 0px) scale(1)',
                  'translate3d(18px, -14px, 0px) scale(1.03)',
                  'translate3d(-14px, 16px, 0px) scale(0.99)',
                  'translate3d(0px, 0px, 0px) scale(1)',
                ],
              }
        }
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute -top-28 -left-24 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(56,169,245,0.52) 0%, rgba(114,204,255,0.18) 65%, transparent 100%)',
        }}
        animate={
          reducedMotion
            ? undefined
            : {
                x: [0, 42, -16, 0],
                y: [0, 28, 48, 0],
              }
        }
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute top-[22%] -right-24 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-50"
        style={{
          background: 'radial-gradient(circle, rgba(103,232,249,0.55) 0%, rgba(114,204,255,0.22) 60%, transparent 100%)',
        }}
        animate={
          reducedMotion
            ? undefined
            : {
                x: [0, -36, 18, 0],
                y: [0, -30, 26, 0],
              }
        }
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute -bottom-32 left-[28%] w-[34rem] h-[26rem] rounded-full blur-3xl opacity-45"
        style={{
          background: 'radial-gradient(circle, rgba(114,204,255,0.5) 0%, rgba(56,169,245,0.16) 70%, transparent 100%)',
        }}
        animate={
          reducedMotion
            ? undefined
            : {
                x: [0, 30, -25, 0],
                y: [0, -24, 14, 0],
              }
        }
        transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div
        className="absolute inset-0 opacity-50"
        style={{
          background:
            'linear-gradient(125deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.1) 36%, transparent 62%, rgba(255,255,255,0.35) 100%)',
        }}
      />

      {!reducedMotion &&
        PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            className="absolute rounded-full bg-white/75 shadow-[0_0_12px_rgba(103,232,249,0.75)]"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
            }}
            animate={{
              y: [0, -26, 0],
              x: [0, 10, -8, 0],
              opacity: [0.35, 0.85, 0.35],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
    </div>
  );
}
