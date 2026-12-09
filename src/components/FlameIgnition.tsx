import type {CSSProperties} from 'react';

interface IgnitedFlameIconProps {
  ignited: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
};

/**
 * Custom Pop Neo-Brutalist dual-tone SVG flame with CSS ignition burst & organic flicker.
 * Strictly GPU-compositor animated (transform/opacity/filter) and reduced-motion safe.
 */
export function IgnitedFlameIcon({
  ignited,
  size = 'sm',
  className = '',
}: IgnitedFlameIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_MAP[size]} ${
        ignited ? 'animate-flame-ignite' : ''
      } ${className}`}
    >
      {ignited && (
        <span className="animate-flame-aura pointer-events-none absolute -inset-1.5 rounded-full bg-[#FF6B1A]/45 blur-[4px]" />
      )}
      <svg
        viewBox="0 0 28 28"
        className={`relative w-full h-full overflow-visible ${
          ignited ? 'animate-flame-flicker' : ''
        }`}
      >
        {/* Outer blazing flame tongue */}
        <path
          d="M14.6 2.5C15.4 7.2 19.8 9.2 21.1 13.7C22.4 18.1 19.6 24.4 14 25C8.2 25.5 5.4 19.9 6.8 14.5C7.6 11.4 9.7 9.6 10.6 7.4C11.1 9.1 12.1 10.2 12.7 10.6C12.2 7.5 12.9 4.7 14.6 2.5Z"
          fill={ignited ? '#FF5A1F' : '#F59E0B'}
          stroke="#14121D"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Inner golden core */}
        <path
          className={ignited ? 'animate-flame-core' : ''}
          d="M14.2 11.5C15.1 14 17.5 15.6 17.6 18.3C17.7 20.9 16 22.8 13.9 22.8C11.7 22.8 10.3 20.7 10.6 18.3C10.9 16.2 12.8 14.2 14.2 11.5Z"
          fill={ignited ? '#FFE44D' : '#FFF2B2'}
          stroke="#14121D"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

const EMBER_SPECS: Array<{
  left: string;
  ex: string;
  ey: string;
  delay: string;
  duration: string;
  color: string;
  size: string;
}> = [
  {left: '16%', ex: '-8px', ey: '-24px', delay: '0ms', duration: '1550ms', color: '#FF5A1F', size: 'w-2 h-2'},
  {left: '38%', ex: '6px', ey: '-30px', delay: '380ms', duration: '1750ms', color: '#FFE44D', size: 'w-1.5 h-1.5'},
  {left: '64%', ex: '-6px', ey: '-26px', delay: '760ms', duration: '1600ms', color: '#FF8A00', size: 'w-2 h-2'},
  {left: '84%', ex: '8px', ey: '-22px', delay: '1120ms', duration: '1850ms', color: '#FFE44D', size: 'w-1.5 h-1.5'},
];

interface FlameEmbersProps {
  active: boolean;
  className?: string;
}

/**
 * Rising geometric spark embers layered inside ignited Login Streak & Powerplay cards.
 */
export function FlameEmbers({active, className = ''}: FlameEmbersProps) {
  if (!active) return null;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
    >
      {EMBER_SPECS.map((ember, i) => (
        <span
          key={i}
          style={
            {
              left: ember.left,
              bottom: '6px',
              backgroundColor: ember.color,
              '--ex': ember.ex,
              '--ey': ember.ey,
              animationDelay: ember.delay,
              animationDuration: ember.duration,
            } as CSSProperties
          }
          className={`animate-flame-ember absolute ${ember.size} rotate-45 rounded-[2px] border border-[#14121D]/70`}
        />
      ))}
    </div>
  );
}
