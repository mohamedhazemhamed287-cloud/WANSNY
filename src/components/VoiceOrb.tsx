import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2, Mic, MicOff, Volume2, PauseCircle } from 'lucide-react';
import type { VoiceState } from '../types/wansny';

interface VoiceOrbProps {
  state: VoiceState;
  inputLevel: number;
  outputLevel: number;
  isMuted: boolean;
  onPrimaryClick: () => void;
  size?: 'lg' | 'md';
}

const BAR_COUNT = 28;

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  state,
  inputLevel,
  outputLevel,
  isMuted,
  onPrimaryClick,
  size = 'lg',
}) => {
  const isListening = state === 'listening' && !isMuted;
  const isSpeaking = state === 'speaking';
  const isBusy =
    state === 'connecting' ||
    state === 'processing' ||
    state === 'thinking' ||
    state === 'generating';
  const isError = state === 'error';
  const isInterrupted = state === 'interrupted';

  const activeEnergy = isSpeaking ? outputLevel : isListening ? inputLevel : 0;
  const dynamicScale = 1 + Math.min(0.18, activeEnergy * 0.22);

  const outerDimension = size === 'lg' ? 'h-64 w-64 sm:h-72 sm:w-72' : 'h-48 w-48 sm:h-56 sm:w-56';
  const coreDimension = size === 'lg' ? 'h-36 w-36 sm:h-40 sm:w-40' : 'h-28 w-28 sm:h-32 sm:w-32';

  const ringColor = isError
    ? '#DC2626'
    : isSpeaking
    ? '#27613D'
    : isInterrupted
    ? '#E86A0A'
    : '#F58220';

  const coreBackground = isError
    ? 'linear-gradient(145deg, #EF4444 0%, #B91C1C 100%)'
    : isSpeaking
    ? 'linear-gradient(145deg, #2D7247 0%, #1F5132 100%)'
    : isListening
    ? 'linear-gradient(145deg, #F58220 0%, #E86A0A 100%)'
    : isMuted && state === 'listening'
    ? 'linear-gradient(145deg, #6B7B6F 0%, #4C5A50 100%)'
    : 'linear-gradient(145deg, #F7943E 0%, #E86A0A 100%)';

  return (
    <div className={`relative flex items-center justify-center ${outerDimension} select-none`}>
      {/* Ambient pulsing halo tied to real state */}
      {(isListening || isSpeaking || state === 'idle') && (
        <motion.div
          aria-hidden="true"
          animate={{
            scale: state === 'idle' ? [1, 1.07, 1] : dynamicScale + 0.12,
            opacity: state === 'idle' ? [0.24, 0.38, 0.24] : 0.28 + activeEnergy * 0.35,
          }}
          transition={
            state === 'idle'
              ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.12, ease: 'easeOut' }
          }
          className="pointer-events-none absolute inset-3 rounded-full blur-2xl"
          style={{ backgroundColor: ringColor }}
        />
      )}

      {/* Expanding ripple rings strictly when genuinely listening */}
      {isListening && (
        <>
          <span
            aria-hidden="true"
            className="orb-ripple pointer-events-none absolute h-44 w-44 rounded-full border-2 border-[#F58220]/45"
          />
          <span
            aria-hidden="true"
            className="orb-ripple pointer-events-none absolute h-44 w-44 rounded-full border border-[#F58220]/30"
            style={{ animationDelay: '1.05s' }}
          />
        </>
      )}

      {/* Radial waveform bars strictly responsive to real audio energy */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 260"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle
          cx="130"
          cy="130"
          r="92"
          fill="none"
          stroke={isSpeaking ? 'rgba(39,97,61,0.16)' : 'rgba(245,130,32,0.16)'}
          strokeWidth="1.5"
        />

        {isBusy && (
          <motion.circle
            cx="130"
            cy="130"
            r="96"
            fill="none"
            stroke="#F58220"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="110 490"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '130px 130px' }}
          />
        )}

        {(isSpeaking || isListening) &&
          Array.from({ length: BAR_COUNT }).map((_, i) => {
            const angle = (i / BAR_COUNT) * Math.PI * 2;
            const harmonic = Math.abs(Math.sin(i * 1.45 + (isSpeaking ? 1.1 : 0.4)));
            const baseLen = isSpeaking ? 6 : 4;
            const barLen = baseLen + activeEnergy * (isSpeaking ? 32 : 24) * (0.45 + harmonic * 0.55);
            const r1 = 94;
            const r2 = r1 + barLen;
            const x1 = 130 + Math.cos(angle) * r1;
            const y1 = 130 + Math.sin(angle) * r1;
            const x2 = 130 + Math.cos(angle) * r2;
            const y2 = 130 + Math.sin(angle) * r2;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isSpeaking ? '#27613D' : '#F58220'}
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity={0.35 + activeEnergy * 0.65}
              />
            );
          })}
      </svg>

      {/* Main interactive circular voice button */}
      <motion.button
        type="button"
        onClick={onPrimaryClick}
        aria-label={
          state === 'idle' || state === 'disconnected' || state === 'error'
            ? 'ابدأ المحادثة الصوتية مع ونسني'
            : isSpeaking
            ? 'اضغط لمقاطعة ونسني والتحدث'
            : 'إنهاء أو التحكم في المحادثة الصوتية'
        }
        animate={{
          scale: isListening || isSpeaking ? dynamicScale : isInterrupted ? [1, 1.08, 0.96, 1] : 1,
        }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-10 flex ${coreDimension} cursor-pointer flex-col items-center justify-center rounded-full text-white shadow-[0_18px_45px_rgba(232,106,10,0.28)] transition-shadow hover:shadow-[0_22px_52px_rgba(232,106,10,0.36)]`}
        style={{ background: coreBackground }}
      >
        {isBusy ? (
          <Loader2 className="h-12 w-12 animate-spin" />
        ) : isError ? (
          <AlertCircle className="h-12 w-12" />
        ) : isSpeaking ? (
          <Volume2 className="h-12 w-12" />
        ) : isInterrupted ? (
          <PauseCircle className="h-12 w-12" />
        ) : isMuted && state === 'listening' ? (
          <MicOff className="h-12 w-12" />
        ) : (
          <Mic className="h-12 w-12" />
        )}

        <span className="mt-2 font-['Cairo'] text-sm font-bold whitespace-nowrap">
          {state === 'idle' || state === 'disconnected'
            ? 'اتكلم مع ونسني'
            : state === 'error'
            ? 'جرّب تاني'
            : state === 'connecting'
            ? 'جاري الاتصال'
            : state === 'listening'
            ? isMuted
              ? 'مكتوم'
              : 'سامعك'
            : state === 'speaking'
            ? 'بيتحدث'
            : state === 'interrupted'
            ? 'وقفت أسمعك'
            : 'لحظة واحدة'}
        </span>
      </motion.button>
    </div>
  );
};
