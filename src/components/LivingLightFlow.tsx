import React from 'react';

interface EmberParticle {
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
  mobileHidden?: boolean;
  tone: 'orange' | 'peach';
}

const GLOW_EMBERS: EmberParticle[] = [
  { top: '18%', left: '12%', size: 4, delay: '-1.5s', duration: '11s', tone: 'orange' },
  { top: '28%', left: '42%', size: 3, delay: '-6s', duration: '14s', tone: 'peach', mobileHidden: true },
  { top: '12%', left: '74%', size: 4.5, delay: '-3.5s', duration: '13s', tone: 'orange' },
  { top: '48%', left: '84%', size: 3.5, delay: '-8.2s', duration: '12s', tone: 'peach' },
  { top: '62%', left: '24%', size: 4, delay: '-4.4s', duration: '15s', tone: 'orange', mobileHidden: true },
  { top: '76%', left: '66%', size: 3.5, delay: '-10s', duration: '13.5s', tone: 'orange' },
  { top: '82%', left: '16%', size: 3, delay: '-2.8s', duration: '12.5s', tone: 'peach' },
  { top: '38%', left: '62%', size: 3, delay: '-9.1s', duration: '16s', tone: 'peach', mobileHidden: true },
  { top: '54%', left: '8%', size: 3.5, delay: '-5.7s', duration: '14.5s', tone: 'orange', mobileHidden: true },
  { top: '24%', left: '88%', size: 3, delay: '-11.3s', duration: '13s', tone: 'orange' },
];

export const LivingLightFlow: React.FC = () => {
  return (
    <div
      className="living-light-flow pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Cinematic blurred diagonal light reflections (CSS gradients for mobile 60fps) */}
      <div
        className="wansny-reflection-a absolute -top-[18%] -left-[12%] h-[78vh] w-[42vw] min-w-[260px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(255, 228, 204, 0.34) 0%, rgba(245, 130, 32, 0.085) 42%, rgba(255, 255, 255, 0) 72%)',
        }}
      />
      <div
        className="wansny-reflection-b absolute -bottom-[14%] -right-[10%] h-[70vh] w-[46vw] min-w-[280px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(245, 130, 32, 0.095) 0%, rgba(255, 228, 204, 0.28) 46%, rgba(255, 255, 255, 0) 74%)',
        }}
      />

      {/* Occasional soft orange life pulses (life, care, connection) */}
      <div className="absolute top-[19%] right-[14%] h-44 w-44 sm:h-60 sm:w-60">
        <span
          className="wansny-life-pulse absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 130, 32, 0.12) 0%, rgba(255, 228, 204, 0.16) 44%, rgba(255, 255, 255, 0) 72%)',
            animationDelay: '-2s',
            animationDuration: '14s',
          }}
        />
        <span
          className="wansny-life-pulse-ring absolute inset-6 rounded-full border border-[#F58220]/15"
          style={{ animationDelay: '-2s', animationDuration: '14s' }}
        />
      </div>

      <div className="hidden sm:block absolute bottom-[22%] left-[12%] h-56 w-56">
        <span
          className="wansny-life-pulse absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 130, 32, 0.10) 0%, rgba(255, 228, 204, 0.15) 45%, rgba(255, 255, 255, 0) 72%)',
            animationDelay: '-8.5s',
            animationDuration: '18s',
          }}
        />
        <span
          className="wansny-life-pulse-ring absolute inset-7 rounded-full border border-[#F58220]/12"
          style={{ animationDelay: '-8.5s', animationDuration: '18s' }}
        />
      </div>

      <div className="absolute top-[58%] right-[38%] h-36 w-36 sm:h-48 sm:w-48">
        <span
          className="wansny-life-pulse absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 228, 204, 0.30) 0%, rgba(245, 130, 32, 0.08) 46%, rgba(255, 255, 255, 0) 72%)',
            animationDelay: '-12s',
            animationDuration: '21s',
          }}
        />
      </div>

      {/* Subtle curved light waves flowing smoothly in opposite directions */}
      <svg
        className="wansny-curved-wave-1 absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="llf-wave-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F58220" stopOpacity="0" />
            <stop offset="28%" stopColor="#FFE4CC" stopOpacity="0.28" />
            <stop offset="52%" stopColor="#F58220" stopOpacity="0.09" />
            <stop offset="78%" stopColor="#FFF8EF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#F58220" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="llf-wave-grad-2" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#FFE4CC" stopOpacity="0" />
            <stop offset="35%" stopColor="#F58220" stopOpacity="0.065" />
            <stop offset="65%" stopColor="#FFE4CC" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-120,250 C220,120 520,390 880,220 C1160,90 1340,260 1560,180 C1560,260 1350,340 1050,290 C680,228 360,460 -120,315 Z"
          fill="url(#llf-wave-grad-1)"
        />
        <path
          d="M-140,660 C260,520 580,780 940,610 C1210,485 1380,620 1580,560 L1580,635 C1350,695 1140,565 860,675 C520,810 210,610 -140,730 Z"
          fill="url(#llf-wave-grad-2)"
        />
      </svg>

      {/* Soft glowing orange light trails traveling along sweeping curves */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="llf-trail-grad-a" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFE4CC" stopOpacity="0" />
            <stop offset="38%" stopColor="#F58220" stopOpacity="0.45" />
            <stop offset="62%" stopColor="#F58220" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFE4CC" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="llf-trail-grad-b" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#FFE4CC" stopOpacity="0" />
            <stop offset="45%" stopColor="#F58220" stopOpacity="0.42" />
            <stop offset="72%" stopColor="#FFE4CC" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#F58220" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Trail 1 — upper sweeping arc (halo + luminous core) */}
        <path
          d="M-80,210 C280,75 620,330 990,165 C1210,65 1390,170 1520,130"
          stroke="url(#llf-trail-grad-a)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeOpacity="0.18"
          className="wansny-light-trail-1"
          pathLength={1000}
        />
        <path
          d="M-80,210 C280,75 620,330 990,165 C1210,65 1390,170 1520,130"
          stroke="url(#llf-trail-grad-a)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.48"
          className="wansny-light-trail-1"
          pathLength={1000}
        />

        {/* Trail 2 — mid gentle diagonal arc traveling opposite way */}
        <path
          d="M1540,490 C1210,635 880,350 510,520 C240,645 40,485 -90,540"
          stroke="url(#llf-trail-grad-b)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeOpacity="0.14"
          className="wansny-light-trail-2"
          pathLength={1000}
        />
        <path
          d="M1540,490 C1210,635 880,350 510,520 C240,645 40,485 -90,540"
          stroke="url(#llf-trail-grad-b)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.40"
          className="wansny-light-trail-2"
          pathLength={1000}
        />

        {/* Trail 3 — lower delicate horizon ribbon (desktop/tablet) */}
        <path
          d="M-90,760 C250,640 580,840 940,700 C1180,605 1370,745 1530,695"
          stroke="url(#llf-trail-grad-a)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeOpacity="0.14"
          className="wansny-light-trail-3 hidden sm:block"
          pathLength={1000}
        />
        <path
          d="M-90,760 C250,640 580,840 940,700 C1180,605 1370,745 1530,695"
          stroke="url(#llf-trail-grad-a)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.34"
          className="wansny-light-trail-3 hidden sm:block"
          pathLength={1000}
        />
      </svg>

      {/* Tiny glowing particles that gently appear, float, and fade away */}
      {GLOW_EMBERS.map((ember, idx) => (
        <span
          key={idx}
          className={`wansny-glow-ember absolute rounded-full ${ember.mobileHidden ? 'hidden sm:block' : ''}`}
          style={{
            top: ember.top,
            left: ember.left,
            width: `${ember.size}px`,
            height: `${ember.size}px`,
            backgroundColor: ember.tone === 'orange' ? 'rgba(245, 130, 32, 0.72)' : 'rgba(255, 228, 204, 0.95)',
            boxShadow:
              ember.tone === 'orange'
                ? '0 0 10px 2px rgba(245, 130, 32, 0.28), 0 0 20px 5px rgba(255, 228, 204, 0.24)'
                : '0 0 8px 2px rgba(245, 130, 32, 0.16), 0 0 16px 4px rgba(255, 228, 204, 0.35)',
            animationDelay: ember.delay,
            animationDuration: ember.duration,
          }}
        />
      ))}
    </div>
  );
};
