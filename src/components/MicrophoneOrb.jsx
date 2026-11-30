import { motion } from 'motion/react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { MagneticButton } from './GlassCard';

const WAVE_BARS = [0.45, 0.8, 1.0, 0.72, 0.92, 0.58, 0.85];

export function MicrophoneOrb({
  isListening,
  isProcessing,
  isSpeaking,
  hasError,
  label,
  onClick,
}) {
  return (
    <div className="relative flex flex-col items-center justify-center py-4">
      <div className="relative w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center">
        {isListening && (
          <>
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-[#38A9F5]/60"
              initial={{ scale: 0.82, opacity: 0.8 }}
              animate={{ scale: 1.24, opacity: 0 }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-[#67E8F9]/75"
              initial={{ scale: 0.82, opacity: 0.85 }}
              animate={{ scale: 1.18, opacity: 0 }}
              transition={{ duration: 1.6, delay: 0.55, repeat: Infinity, ease: 'easeOut' }}
            />
          </>
        )}

        {isProcessing && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-1 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(56,169,245,0.9), rgba(103,232,249,0.95), rgba(255,255,255,0.2), rgba(56,169,245,0.9))',
              padding: 4,
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
          />
        )}

        <span
          aria-hidden="true"
          className={`absolute inset-3 rounded-full transition-all duration-300 ${
            hasError && !isListening
              ? 'bg-gradient-to-tr from-rose-500/45 via-rose-300/35 to-rose-500/45 blur-md'
              : isListening
                ? 'bg-gradient-to-tr from-[#38A9F5]/65 via-[#67E8F9]/75 to-[#72CCFF]/65 blur-lg'
                : isSpeaking
                  ? 'bg-gradient-to-tr from-[#1474C9]/45 via-[#67E8F9]/65 to-[#38A9F5]/55 blur-md'
                  : 'bg-gradient-to-tr from-[#72CCFF]/45 via-[#67E8F9]/35 to-white/60 blur-md'
          }`}
        />

        <MagneticButton
          id="primary-mic-button"
          type="button"
          onClick={onClick}
          ariaPressed={isListening}
          ariaLabel={label}
          strength={8}
          className={`relative w-44 h-44 sm:w-48 sm:h-48 rounded-full flex flex-col items-center justify-center gap-2.5 font-display font-bold border-2 backdrop-blur-xl shadow-xl cursor-pointer ${
            hasError && !isListening
              ? 'bg-rose-50/90 border-rose-500 text-rose-900 shadow-rose-500/20'
              : isListening
                ? 'bg-gradient-to-b from-[#1474C9] to-[#0E5AA0] border-white text-white shadow-[0_18px_45px_rgba(20,116,201,0.45)]'
                : isProcessing
                  ? 'bg-gradient-to-b from-[#1A7FD6] to-[#125FA8] border-[#67E8F9] text-white shadow-[0_16px_40px_rgba(56,169,245,0.38)]'
                  : 'va-glass-strong border-white text-[var(--va-text)] hover:border-[#38A9F5]'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-2.5 h-10 rounded-full bg-gradient-to-b from-white/75 to-transparent"
          />

          <span
            className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
              isListening || isProcessing
                ? 'bg-white/20 text-white'
                : 'bg-gradient-to-br from-[#38A9F5] to-[#1474C9] text-white shadow-[0_8px_22px_rgba(56,169,245,0.45)]'
            }`}
          >
            {isListening ? (
              <MicOff className="w-8 h-8" aria-hidden="true" />
            ) : isSpeaking ? (
              <Volume2 className="w-8 h-8" aria-hidden="true" />
            ) : (
              <Mic className="w-8 h-8" aria-hidden="true" />
            )}
          </span>

          <span className="relative px-4 text-sm sm:text-base leading-snug text-center">
            {label}
          </span>
        </MagneticButton>
      </div>

      <div aria-hidden="true" className="h-7 flex items-center justify-center gap-1.5 mt-1">
        {(isListening || isSpeaking) &&
          WAVE_BARS.map((peak, index) => (
            <motion.span
              key={index}
              className={`w-1.5 rounded-full ${isListening ? 'bg-[#1474C9]' : 'bg-[#38A9F5]'}`}
              animate={{
                height: [6, Math.round(peak * 24), 8],
                opacity: [0.6, 1, 0.6],
              }}
              transition={{
                duration: isListening ? 0.55 : 0.75,
                delay: index * 0.08,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
      </div>
    </div>
  );
}
