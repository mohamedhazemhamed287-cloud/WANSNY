import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { OFFICIAL_LOGO_URL } from '../types/wansny';

interface CinematicIntroProps {
  onComplete: () => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onComplete }) => {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'logo' | 'sweep' | 'done'>('logo');

  useEffect(() => {
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(() => {
        setPhase('done');
        onComplete();
      }, 900);
      return () => window.clearTimeout(quickTimer);
    }

    const sweepTimer = window.setTimeout(() => setPhase('sweep'), 2850);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 3650);

    return () => {
      window.clearTimeout(sweepTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete, prefersReducedMotion]);

  const handleSkip = () => {
    setPhase('done');
    onComplete();
  };

  return (
    <AnimatePresence>
      {phase !== 'done' && (
        <motion.div
          role="dialog"
          aria-label="مقدمة ونسني"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#FFF8EF] px-6"
        >
          {/* Warm radial glow behind the official logo */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1.08 }}
            transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-[30rem] w-[30rem] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245,130,32,0.22) 0%, rgba(255,212,171,0.12) 45%, rgba(255,248,239,0) 72%)',
            }}
          />

          {/* Subtle green & orange leaf/heart decorative accents inspired by the logo */}
          {!prefersReducedMotion && (
            <>
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="pointer-events-none absolute top-[18%] right-[14%] h-12 w-12 text-[#27613D]/35 md:right-[22%] md:h-16 md:w-16"
                initial={{ opacity: 0, y: 18, rotate: -18, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                transition={{ delay: 0.55, duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M14 50C14 28 30 14 52 12C50 34 36 50 14 50Z"
                  fill="currentColor"
                />
                <path
                  d="M16 48C26 38 36 26 48 16"
                  stroke="#FFF8EF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </motion.svg>

              <motion.svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="pointer-events-none absolute bottom-[22%] left-[14%] h-10 w-10 text-[#F58220]/45 md:left-[22%] md:h-14 md:w-14"
                initial={{ opacity: 0, y: 14, rotate: 16, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, rotate: -6, scale: 1 }}
                transition={{ delay: 0.75, duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M32 54C32 54 10 39 10 22.5C10 15.6 15.6 10 22.5 10C26.7 10 30.2 12.1 32 15.3C33.8 12.1 37.3 10 41.5 10C48.4 10 54 15.6 54 22.5C54 39 32 54 32 54Z"
                  fill="currentColor"
                />
              </motion.svg>

              <motion.svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="pointer-events-none absolute bottom-[26%] right-[16%] h-9 w-9 text-[#27613D]/25 md:right-[24%]"
                initial={{ opacity: 0, y: -12, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.9, duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M50 50C28 50 14 34 12 12C34 14 50 28 50 50Z"
                  fill="currentColor"
                />
              </motion.svg>

              <motion.svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="pointer-events-none absolute top-[24%] left-[18%] h-7 w-7 text-[#E86A0A]/40 md:left-[26%]"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1.0, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M32 54C32 54 10 39 10 22.5C10 15.6 15.6 10 22.5 10C26.7 10 30.2 12.1 32 15.3C33.8 12.1 37.3 10 41.5 10C48.4 10 54 15.6 54 22.5C54 39 32 54 32 54Z"
                  fill="currentColor"
                />
              </motion.svg>
            </>
          )}

          {/* Center Official WANSNY Logo — intact, never cropped or redrawn */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.86, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex items-center justify-center rounded-3xl p-4"
            >
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={prefersReducedMotion ? { opacity: 0.25 } : { opacity: [0.12, 0.42, 0.22] }}
                transition={{ duration: 2.6, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-4 rounded-full blur-2xl"
                style={{ backgroundColor: 'rgba(245, 130, 32, 0.28)' }}
              />
              <img
                src={OFFICIAL_LOGO_URL}
                alt="شعار ونسني الرسمي - WANSNY"
                referrerPolicy="no-referrer"
                className="wansny-logo-blend relative z-10 h-auto w-[260px] max-w-[78vw] object-contain sm:w-[340px] md:w-[390px]"
              />
            </motion.div>

            {/* Arabic Tagline */}
            <motion.p
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: prefersReducedMotion ? 0 : 0.95, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="mt-3 font-['Cairo'] text-xl font-bold tracking-tight text-[#263329] sm:text-2xl md:text-3xl"
            >
              ونسني.. سلامة وراحة وحياة
            </motion.p>

            {/* Subtle warm progress line */}
            <motion.div
              aria-hidden="true"
              className="mt-6 h-[3px] w-44 overflow-hidden rounded-full bg-[#F58220]/18"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: prefersReducedMotion ? 0 : 1.0, duration: 0.4 }}
            >
              <motion.div
                className="h-full origin-right rounded-full bg-gradient-to-l from-[#E86A0A] to-[#F58220]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: prefersReducedMotion ? 0.8 : 2.2, delay: prefersReducedMotion ? 0 : 0.7, ease: 'easeInOut' }}
              />
            </motion.div>
          </div>

          {/* Warm Orange Light Sweep Transition */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.3 }}
            animate={
              phase === 'sweep'
                ? { opacity: [0, 0.35, 0], scale: [0.4, 2.2, 3.2] }
                : { opacity: 0, scale: 0.3 }
            }
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 m-auto h-[40rem] w-[40rem] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245,130,32,0.55) 0%, rgba(255,248,239,0.2) 55%, transparent 75%)',
            }}
          />

          {/* Non-blocking Skip button */}
          <button
            type="button"
            onClick={handleSkip}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-medium text-[#5A6A5E] transition-colors hover:bg-[#F58220]/10 hover:text-[#263329] min-h-[44px]"
          >
            دخول مباشر إلى التطبيق
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
