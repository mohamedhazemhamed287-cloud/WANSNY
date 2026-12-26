import React from 'react';
import { LivingLightFlow } from './LivingLightFlow';

interface ParticleSpec {
  top: string;
  right: string;
  size: number;
  delay: string;
  duration: string;
  color: string;
  variant: 'a' | 'b';
}

const PARTICLES: ParticleSpec[] = [
  { top: '9%', right: '8%', size: 5, delay: '-1s', duration: '16s', color: 'rgba(245, 130, 32, 0.34)', variant: 'a' },
  { top: '16%', right: '34%', size: 3.5, delay: '-6s', duration: '19s', color: 'rgba(39, 97, 61, 0.22)', variant: 'b' },
  { top: '13%', right: '72%', size: 6, delay: '-3s', duration: '22s', color: 'rgba(255, 228, 204, 0.85)', variant: 'a' },
  { top: '24%', right: '91%', size: 4, delay: '-8s', duration: '17s', color: 'rgba(245, 130, 32, 0.26)', variant: 'b' },
  { top: '31%', right: '18%', size: 3, delay: '-4s', duration: '15s', color: 'rgba(245, 130, 32, 0.24)', variant: 'b' },
  { top: '37%', right: '54%', size: 4.5, delay: '-11s', duration: '23s', color: 'rgba(39, 97, 61, 0.16)', variant: 'a' },
  { top: '44%', right: '83%', size: 5, delay: '-2s', duration: '18s', color: 'rgba(245, 130, 32, 0.28)', variant: 'a' },
  { top: '53%', right: '6%', size: 4, delay: '-9s', duration: '21s', color: 'rgba(39, 97, 61, 0.18)', variant: 'b' },
  { top: '58%', right: '39%', size: 3, delay: '-5s', duration: '14s', color: 'rgba(245, 130, 32, 0.22)', variant: 'a' },
  { top: '66%', right: '67%', size: 5.5, delay: '-12s', duration: '24s', color: 'rgba(255, 228, 204, 0.9)', variant: 'b' },
  { top: '71%', right: '22%', size: 4, delay: '-7s', duration: '19s', color: 'rgba(245, 130, 32, 0.30)', variant: 'a' },
  { top: '79%', right: '88%', size: 4.5, delay: '-3.5s', duration: '20s', color: 'rgba(39, 97, 61, 0.20)', variant: 'b' },
  { top: '84%', right: '48%', size: 3.5, delay: '-10s', duration: '16s', color: 'rgba(245, 130, 32, 0.22)', variant: 'a' },
  { top: '89%', right: '14%', size: 5, delay: '-1.5s', duration: '21s', color: 'rgba(232, 106, 10, 0.18)', variant: 'b' },
];

export const AmbientBackground: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FFFFFF] select-none"
      aria-hidden="true"
    >
      {/* Layer 0: Luminous pure-white dominant base with whisper-warm cream & peach undertones */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 86% 6%, rgba(255, 228, 204, 0.36), transparent 64%), radial-gradient(ellipse 70% 50% at 10% 94%, rgba(255, 248, 239, 0.85), transparent 68%), linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 46%, #FFFBF5 100%)',
        }}
      />

      {/* Layer 1: Animated flowing gradient waves (horizontal & diagonal) */}
      <div
        className="wansny-wave-layer-1 absolute -inset-[12%]"
        style={{
          background:
            'linear-gradient(115deg, rgba(255, 255, 255, 0) 12%, rgba(255, 248, 239, 0.72) 38%, rgba(255, 228, 204, 0.28) 54%, rgba(255, 255, 255, 0) 78%)',
        }}
      />
      <div
        className="wansny-wave-layer-2 absolute -inset-[14%]"
        style={{
          background:
            'linear-gradient(242deg, rgba(255, 255, 255, 0) 18%, rgba(255, 228, 204, 0.22) 45%, rgba(255, 248, 239, 0.65) 62%, rgba(39, 97, 61, 0.03) 76%, rgba(255, 255, 255, 0) 90%)',
        }}
      />

      {/* Subtle undulating SVG gradient horizon ribbons */}
      <svg
        className="wansny-ribbon-1 absolute -bottom-10 -right-[8%] h-[42vh] min-h-[260px] w-[118%] opacity-75"
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="wansny-ribbon-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFF8EF" stopOpacity="0" />
            <stop offset="32%" stopColor="#FFE4CC" stopOpacity="0.42" />
            <stop offset="68%" stopColor="#FFF8EF" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,180 C240,115 480,245 760,170 C1020,100 1240,210 1440,150 L1440,360 L0,360 Z"
          fill="url(#wansny-ribbon-grad-1)"
        />
      </svg>

      <svg
        className="wansny-ribbon-2 absolute -bottom-12 -left-[8%] h-[34vh] min-h-[210px] w-[118%] opacity-70"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="wansny-ribbon-grad-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="38%" stopColor="#FFF8EF" stopOpacity="0.58" />
            <stop offset="66%" stopColor="#F58220" stopOpacity="0.065" />
            <stop offset="100%" stopColor="#27613D" stopOpacity="0.035" />
          </linearGradient>
        </defs>
        <path
          d="M0,150 C310,235 580,85 880,175 C1120,245 1290,120 1440,165 L1440,320 L0,320 Z"
          fill="url(#wansny-ribbon-grad-2)"
        />
      </svg>

      {/* Layer 2: Large soft floating ambient orbs */}
      <div
        className="wansny-orb-a absolute -top-28 -right-24 h-[30rem] w-[30rem] rounded-full blur-3xl sm:h-[36rem] sm:w-[36rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 130, 32, 0.14) 0%, rgba(255, 228, 204, 0.32) 38%, rgba(255, 255, 255, 0) 72%)',
        }}
      />
      <div
        className="wansny-orb-b absolute -bottom-36 -left-24 h-[32rem] w-[32rem] rounded-full blur-3xl sm:h-[40rem] sm:w-[40rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 228, 204, 0.56) 0%, rgba(255, 248, 239, 0.42) 45%, rgba(255, 255, 255, 0) 74%)',
        }}
      />
      <div
        className="wansny-orb-c absolute top-[34%] -left-28 h-[24rem] w-[24rem] rounded-full blur-3xl sm:h-[30rem] sm:w-[30rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(39, 97, 61, 0.085) 0%, rgba(255, 248, 239, 0.16) 46%, rgba(255, 255, 255, 0) 72%)',
        }}
      />
      <div
        className="wansny-orb-d absolute top-[18%] right-[32%] h-[22rem] w-[22rem] rounded-full blur-3xl sm:h-[28rem] sm:w-[28rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 248, 239, 0.85) 0%, rgba(245, 130, 32, 0.075) 48%, rgba(255, 255, 255, 0) 74%)',
        }}
      />

      {/* Layer 3: Soft ambient light reflections */}
      <div
        className="wansny-light-glow absolute -top-16 left-1/2 h-[22rem] w-[min(86vw,64rem)] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(255, 228, 204, 0.34) 0%, rgba(245, 130, 32, 0.07) 42%, rgba(255, 255, 255, 0) 72%)',
        }}
      />
      <div
        className="wansny-light-sweep absolute top-0 left-0 h-[140%] w-[52%] -translate-y-[20%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 248, 239, 0.5) 42%, rgba(255, 228, 204, 0.22) 55%, rgba(255, 255, 255, 0) 100%)',
        }}
      />

      {/* Layer 4: Delicate floating organic botanical/leaf shapes */}
      {/* Top-left leaf contour */}
      <svg
        className="wansny-leaf-a absolute top-[14%] left-[4%] h-24 w-24 text-[#27613D] opacity-[0.075] sm:h-32 sm:w-32"
        viewBox="0 0 120 120"
        fill="none"
        style={{ animationDelay: '-2s' }}
      >
        <path
          d="M18 96 C20 48, 56 22, 102 18 C98 66, 70 98, 18 96 Z"
          fill="currentColor"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M22 92 C48 66, 72 44, 96 24"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      {/* Mid-right soft orange organic leaf */}
      <svg
        className="wansny-leaf-b absolute top-[46%] right-[2.5%] h-28 w-28 text-[#F58220] opacity-[0.08] sm:h-36 sm:w-36"
        viewBox="0 0 120 120"
        fill="none"
        style={{ animationDelay: '-9s' }}
      >
        <path
          d="M96 98 C92 50, 58 22, 14 20 C18 68, 48 98, 96 98 Z"
          fill="#FFE4CC"
          fillOpacity="0.7"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M91 93 C68 68, 44 46, 20 26"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
      </svg>

      {/* Upper-right delicate twin leaf outline */}
      <svg
        className="wansny-leaf-a absolute top-[22%] right-[16%] h-16 w-16 text-[#27613D] opacity-[0.06] sm:h-20 sm:w-20"
        viewBox="0 0 100 100"
        fill="none"
        style={{ animationDelay: '-14s', animationDuration: '26s' }}
      >
        <path
          d="M20 76 C22 40, 48 22, 82 20 C78 56, 54 78, 20 76 Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M26 70 C44 52, 60 38, 76 26"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-right peach organic pebble/petal */}
      <svg
        className="wansny-leaf-b absolute bottom-[12%] right-[12%] h-24 w-28 text-[#F58220] opacity-[0.07] sm:h-32 sm:w-36"
        viewBox="0 0 140 120"
        fill="none"
        style={{ animationDelay: '-5s', animationDuration: '32s' }}
      >
        <path
          d="M22 68 C14 34, 52 10, 88 22 C122 34, 134 74, 108 98 C82 120, 30 104, 22 68 Z"
          fill="#FFE4CC"
          fillOpacity="0.75"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.6"
        />
      </svg>

      {/* Bottom-left subtle green leaf accent */}
      <svg
        className="wansny-leaf-a absolute bottom-[16%] left-[14%] h-16 w-16 text-[#27613D] opacity-[0.065] sm:h-20 sm:w-20"
        viewBox="0 0 100 100"
        fill="none"
        style={{ animationDelay: '-11s', animationDuration: '29s' }}
      >
        <path
          d="M78 24 C42 22, 20 48, 22 82 C56 80, 80 56, 78 24 Z"
          fill="currentColor"
          fillOpacity="0.32"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>

      {/* Layer 5: Limited tiny drifting particles echoing WANSNY brand tones */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={p.variant === 'a' ? 'wansny-particle-a absolute rounded-full' : 'wansny-particle-b absolute rounded-full'}
          style={{
            top: p.top,
            right: p.right,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
      {/* Layer 6: Living Light Flow — glowing trails, curved waves, embers & soft life pulses */}
      <LivingLightFlow />
    </div>
  );
};
