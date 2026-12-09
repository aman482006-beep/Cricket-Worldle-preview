import {Crown, Sparkles, Zap} from 'lucide-react';
import type {CSSProperties} from 'react';
import type {Cricketer} from '../types/cricket';
import {
  formatPoints,
  getCurrencyLabel,
  type PointAwardEvent,
} from '../engine/fanPoints';

interface PointsBurstOverlayProps {
  events: PointAwardEvent[];
  favoritePlayer: Cricketer | null;
}

const SPARKLE_VECTORS: Array<{tx: string; ty: string; color: string; delay: string}> = [
  {tx: '-88px', ty: '-44px', color: '#FFE44D', delay: '0ms'},
  {tx: '92px', ty: '-38px', color: '#3BE09A', delay: '40ms'},
  {tx: '-62px', ty: '48px', color: '#FF76B8', delay: '70ms'},
  {tx: '70px', ty: '44px', color: '#7BD7FF', delay: '90ms'},
  {tx: '0px', ty: '-68px', color: '#FFE44D', delay: '20ms'},
  {tx: '-105px', ty: '6px', color: '#C4B5FD', delay: '60ms'},
  {tx: '108px', ty: '4px', color: '#FFB478', delay: '50ms'},
];

export function PointsBurstOverlay({events, favoritePlayer}: PointsBurstOverlayProps) {
  if (events.length === 0) return null;

  const shortCurrency = getCurrencyLabel(favoritePlayer, true);
  const fullCurrency = getCurrencyLabel(favoritePlayer, false);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {events.map((ev) => {
        if (ev.size === 'mini') {
          return (
            <div
              key={ev.id}
              className="animate-points-float fixed top-20 sm:top-24 left-1/2 px-3.5 py-1.5 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] shadow-[3px_3px_0_#14121D] inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="tabular-nums">+{formatPoints(ev.totalPoints)}</span>
              <span>{shortCurrency}</span>
              {ev.multiplierBadges && ev.multiplierBadges.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#2553E8] text-white text-[10px] font-extrabold">
                  {ev.multiplierBadges[0]}
                </span>
              )}
            </div>
          );
        }

        return (
          <div
            key={ev.id}
            className="animate-points-major fixed top-[15%] sm:top-[18%] left-1/2 w-[90vw] max-w-sm"
          >
            {/* Bursting Pop 4-Point Stars */}
            <div className="relative">
              {SPARKLE_VECTORS.map((sp, i) => (
                <svg
                  key={i}
                  viewBox="0 0 24 24"
                  style={
                    {
                      '--tx': sp.tx,
                      '--ty': sp.ty,
                      animationDelay: sp.delay,
                    } as CSSProperties
                  }
                  className="animate-star-fly absolute left-1/2 top-1/2 -ml-3 -mt-3 w-6 h-6"
                  aria-hidden="true"
                >
                  <path
                    d="M12 1 C13 9.5 13 9.5 23 11.5 C13 13 13 13 12 23 C11 13 11 13 1 11.5 C11 9.5 11 9.5 12 1 Z"
                    fill={sp.color}
                    stroke="#14121D"
                    strokeWidth="2"
                  />
                </svg>
              ))}

              {/* Main Celebration Pop Card */}
              <div className="relative rounded-2xl bg-[#2553E8] text-white border-2 border-[#14121D] shadow-[5px_5px_0_#14121D] p-4 text-center">
                {ev.rankUpTier && (
                  <div className="mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-[11px] font-extrabold">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>RANK UP · {ev.rankUpTier.title}!</span>
                  </div>
                )}

                {ev.multiplierBadges && ev.multiplierBadges.length > 0 && (
                  <div className="mb-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                    {ev.multiplierBadges.map((badge, idx) => (
                      <span
                        key={`${badge}-${idx}`}
                        className="px-2 py-0.5 rounded-md bg-[#FFE44D] text-[#14121D] border border-[#14121D] text-[10px] font-extrabold uppercase"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                )}

                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFE44D] inline-flex items-center justify-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{ev.title}</span>
                </div>

                <div className="mt-1 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-extrabold text-[#FFF2B2] leading-none tabular-nums">
                  +{formatPoints(ev.totalPoints)}
                </div>
                <div className="mt-1 text-xs sm:text-sm font-extrabold text-[#FFE44D]">
                  {fullCurrency}
                </div>

                {ev.breakdown.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                    {ev.breakdown.slice(0, 5).map((b, idx) => (
                      <span
                        key={`${b.label}-${idx}`}
                        className="px-2 py-0.5 rounded-lg bg-white/15 border border-white/25 text-[10px] font-bold text-white tabular-nums"
                      >
                        {b.label} +{b.points}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
