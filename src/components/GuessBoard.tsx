import {useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowUp, Check} from 'lucide-react';
import type {CellMatchState, GuessEvaluation} from '../types/cricket';
import {ROLE_SHORT_LABELS} from '../engine/metadata';
import {PlayerAvatar} from './PlayerAvatar';

interface GuessBoardProps {
  evaluations: GuessEvaluation[];
  maxGuesses: number;
  roundKey?: string;
}

// Stagger timing aligned 1:1 with soundEngine.playGuessReveal (70ms start, 95ms step)
const CELL_REVEAL_START_MS = 70;
const CELL_STAGGER_STEP_MS = 95;
const WIN_WAVE_START_MS = CELL_REVEAL_START_MS + CELL_STAGGER_STEP_MS * 4 + 170;

export const CLUE_ICONS = {
  Country: './assets/clue-icons/country.png',
  IPL: './assets/clue-icons/ipl.png',
  Role: './assets/clue-icons/role.png',
  Bat: './assets/clue-icons/bat.png',
  Age: './assets/clue-icons/age.png',
} as const;

const ATTRIBUTE_ITEMS = [
  {key: 'Country', iconSrc: CLUE_ICONS.Country, tint: 'bg-[#FFF7CC] dark:bg-[#312948]'},
  {key: 'IPL', iconSrc: CLUE_ICONS.IPL, tint: 'bg-[#E6FAF0] dark:bg-[#312948]'},
  {key: 'Role', iconSrc: CLUE_ICONS.Role, tint: 'bg-[#E5F6FF] dark:bg-[#312948]'},
  {key: 'Bat', iconSrc: CLUE_ICONS.Bat, tint: 'bg-[#FFEBF5] dark:bg-[#312948]'},
  {key: 'Age', iconSrc: CLUE_ICONS.Age, tint: 'bg-[#F3ECFF] dark:bg-[#312948]'},
] as const;

interface CellToneClasses {
  box: string;
  label: string;
  value: string;
  sub: string;
}

const PENDING_TONE: CellToneClasses = {
  box: 'bg-[#FAF6E8] dark:bg-[#2F2745] border-2 border-[#14121D]/20 dark:border-[#463A66] text-[#4B465E] dark:text-[#C5BCD9]',
  label: 'text-[#6A647E] dark:text-[#9D93B8]',
  value: 'text-[#4B465E] dark:text-[#C5BCD9] font-semibold',
  sub: 'text-[#6A647E] dark:text-[#9D93B8]',
};

function cellTone(state: CellMatchState, revealed: boolean): CellToneClasses {
  if (!revealed) {
    return PENDING_TONE;
  }
  if (state === 'exact') {
    return {
      box: 'bg-[#3BE09A] border-2 border-[#14121D] text-[#14121D] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611]',
      label: 'text-[#14121D]/75 font-semibold',
      value: 'text-[#14121D] font-extrabold',
      sub: 'text-[#14121D]/85 font-bold',
    };
  }
  if (state === 'close') {
    return {
      box: 'bg-[#FFE44D] border-2 border-[#14121D] text-[#14121D] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611]',
      label: 'text-[#14121D]/75 font-semibold',
      value: 'text-[#14121D] font-extrabold',
      sub: 'text-[#14121D]/85 font-bold',
    };
  }
  return {
    box: 'bg-[#FBF6E6] dark:bg-[#312948] border-2 border-[#14121D]/25 dark:border-[#4D416E] text-[#14121D] dark:text-[#F1ECE0]',
    label: 'text-[#6A647E] dark:text-[#B4ABC9]',
    value: 'text-[#14121D] dark:text-[#F8F4E6] font-semibold',
    sub: 'text-[#4B465E] dark:text-[#C5BCD9]',
  };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getCellAnimationClass(
  isFreshRow: boolean,
  isRevealed: boolean,
  isWinWaveActive: boolean,
): string {
  const baseTransition = 'transition-[background-color,border-color,color,box-shadow] duration-300 ease-out';
  if (!isFreshRow) return baseTransition;
  if (isWinWaveActive) return `${baseTransition} animate-cell-win-wave`;
  if (isRevealed) return `${baseTransition} animate-cell-flip`;
  return baseTransition;
}

interface GuessRowProps {
  ev: GuessEvaluation;
  attempt: number;
  maxGuesses: number;
  animateOnMount: boolean;
}

function useStaggeredCellReveal(animateOnMount: boolean, isWin: boolean) {
  // Capture mount-time intent so unrelated parent re-renders (e.g. 1s IST countdown ticks)
  // never cancel an in-flight 5-cell stagger reveal.
  const [shouldAnimate] = useState<boolean>(() => animateOnMount && !prefersReducedMotion());
  const [revealedCount, setRevealedCount] = useState<number>(() => (shouldAnimate ? 0 : 5));
  const [winWaveActive, setWinWaveActive] = useState(false);

  useEffect(() => {
    if (!shouldAnimate) return;

    const timers: number[] = [];
    for (let i = 0; i < 5; i++) {
      const id = window.setTimeout(() => {
        setRevealedCount((prev) => Math.max(prev, i + 1));
      }, CELL_REVEAL_START_MS + i * CELL_STAGGER_STEP_MS);
      timers.push(id);
    }

    if (isWin) {
      const winId = window.setTimeout(() => {
        setWinWaveActive(true);
      }, WIN_WAVE_START_MS);
      timers.push(winId);
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [shouldAnimate, isWin]);

  return {revealedCount, winWaveActive, shouldAnimate};
}

function MobileGuessCard({ev, attempt, maxGuesses, animateOnMount}: GuessRowProps) {
  const {revealedCount, winWaveActive, shouldAnimate} = useStaggeredCellReveal(
    animateOnMount,
    ev.isWin,
  );

  const r0 = revealedCount >= 1;
  const r1 = revealedCount >= 2;
  const r2 = revealedCount >= 3;
  const r3 = revealedCount >= 4;
  const r4 = revealedCount >= 5;

  const countryTone = cellTone(ev.country, r0);
  const iplTone = cellTone(ev.iplTeam, r1);
  const roleTone = cellTone(ev.role, r2);
  const handTone = cellTone(ev.battingHand, r3);
  const ageTone = cellTone(ev.age.state, r4);

  return (
    <article
      className={`rounded-2xl p-3.5 pop-card transition-[border-color,background-color] duration-300 ease-out ${
        shouldAnimate ? 'animate-guess-row-in' : ''
      } ${
        ev.isWin && r4
          ? 'bg-[#E6FAF0] dark:bg-[#19332A]'
          : 'bg-white dark:bg-[#27203A]'
      }`}
    >
      {/* Player identity header */}
      <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b-2 border-[#14121D]/10 dark:border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <PlayerAvatar player={ev.player} size="xs" />
          <h3 className="text-sm font-extrabold text-[#14121D] dark:text-white truncate">
            {ev.player.name}
          </h3>
        </div>
        <span className="text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums shrink-0">
          {attempt}/{maxGuesses}
        </span>
      </div>

      {/* 2+2+1 Responsive Attribute Grid */}
      <div className="grid grid-cols-2 gap-2">
        {/* 1. Country */}
        <div
          style={winWaveActive ? {animationDelay: '0ms'} : undefined}
          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${countryTone.box} ${getCellAnimationClass(shouldAnimate, r0, winWaveActive)}`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs transition-colors duration-300 ${countryTone.label}`}>
            <img
              src={CLUE_ICONS.Country}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-3.5 h-3.5 object-contain shrink-0 select-none pointer-events-none ${
                r0 && (ev.country === 'exact' || ev.country === 'close') ? 'opacity-85' : 'opacity-70 dark:invert'
              }`}
            />
            <span>Country</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className={`text-sm tabular-nums transition-colors duration-300 ${countryTone.value}`}>
              {ev.player.country}
            </span>
            {r0 && ev.country === 'exact' && (
              <Check
                className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
                aria-label="Exact match"
              />
            )}
          </span>
        </div>

        {/* 2. IPL */}
        <div
          style={winWaveActive ? {animationDelay: '35ms'} : undefined}
          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${iplTone.box} ${getCellAnimationClass(shouldAnimate, r1, winWaveActive)}`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs transition-colors duration-300 ${iplTone.label}`}>
            <img
              src={CLUE_ICONS.IPL}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-3.5 h-3.5 object-contain shrink-0 select-none pointer-events-none ${
                r1 && (ev.iplTeam === 'exact' || ev.iplTeam === 'close') ? 'opacity-85' : 'opacity-70 dark:invert'
              }`}
            />
            <span>IPL</span>
          </span>
          <span className="inline-flex items-center gap-1 min-w-0">
            <span className={`text-sm truncate transition-colors duration-300 ${iplTone.value}`}>
              {ev.player.iplTeam === 'None' ? 'None' : ev.player.iplTeam}
            </span>
            {r1 && ev.iplTeam === 'close' && (
              <span
                className={`text-[11px] shrink-0 ${iplTone.sub} ${shouldAnimate ? 'animate-icon-pop' : ''}`}
              >
                (Ex)
              </span>
            )}
            {r1 && ev.iplTeam === 'exact' && (
              <Check
                className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
                aria-label="Exact match"
              />
            )}
          </span>
        </div>

        {/* 3. Role */}
        <div
          style={winWaveActive ? {animationDelay: '70ms'} : undefined}
          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${roleTone.box} ${getCellAnimationClass(shouldAnimate, r2, winWaveActive)}`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs shrink-0 transition-colors duration-300 ${roleTone.label}`}>
            <img
              src={CLUE_ICONS.Role}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-3.5 h-3.5 object-contain shrink-0 select-none pointer-events-none ${
                r2 && (ev.role === 'exact' || ev.role === 'close') ? 'opacity-85' : 'opacity-70 dark:invert'
              }`}
            />
            <span>Role</span>
          </span>
          <span className="inline-flex items-center gap-1 min-w-0">
            <span className={`text-xs truncate transition-colors duration-300 ${roleTone.value}`}>
              {ev.player.role}
            </span>
            {r2 && ev.role === 'exact' && (
              <Check
                className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
                aria-label="Exact match"
              />
            )}
          </span>
        </div>

        {/* 4. Bat */}
        <div
          style={winWaveActive ? {animationDelay: '105ms'} : undefined}
          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${handTone.box} ${getCellAnimationClass(shouldAnimate, r3, winWaveActive)}`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs transition-colors duration-300 ${handTone.label}`}>
            <img
              src={CLUE_ICONS.Bat}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-3.5 h-3.5 object-contain shrink-0 select-none pointer-events-none ${
                r3 && (ev.battingHand === 'exact' || ev.battingHand === 'close') ? 'opacity-85' : 'opacity-70 dark:invert'
              }`}
            />
            <span>Bat</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className={`text-sm transition-colors duration-300 ${handTone.value}`}>
              {ev.player.battingHand}
            </span>
            {r3 && ev.battingHand === 'exact' && (
              <Check
                className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
                aria-label="Exact match"
              />
            )}
          </span>
        </div>

        {/* 5. Age (full-width clean comparison bar) */}
        <div
          style={winWaveActive ? {animationDelay: '140ms'} : undefined}
          className={`col-span-2 rounded-xl px-3 py-2 flex items-center justify-between gap-3 ${ageTone.box} ${getCellAnimationClass(shouldAnimate, r4, winWaveActive)}`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs transition-colors duration-300 ${ageTone.label}`}>
            <img
              src={CLUE_ICONS.Age}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-3.5 h-3.5 object-contain shrink-0 select-none pointer-events-none ${
                r4 && (ev.age.state === 'exact' || ev.age.state === 'close') ? 'opacity-85' : 'opacity-70 dark:invert'
              }`}
            />
            <span>Age</span>
          </span>
          <div className="inline-flex items-center gap-2">
            <span className={`text-sm tabular-nums transition-colors duration-300 ${ageTone.value}`}>
              {ev.age.value}
            </span>
            {r4 && ev.age.direction === 'older' && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${ageTone.sub} ${shouldAnimate ? 'animate-icon-pop' : ''}`}
              >
                <ArrowUp className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" aria-hidden="true" />
                <span>Higher</span>
              </span>
            )}
            {r4 && ev.age.direction === 'younger' && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${ageTone.sub} ${shouldAnimate ? 'animate-icon-pop' : ''}`}
              >
                <ArrowDown className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" aria-hidden="true" />
                <span>Lower</span>
              </span>
            )}
            {r4 && ev.age.direction === 'equal' && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-extrabold text-[#14121D] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
              >
                <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.6]" aria-hidden="true" />
                <span>Exact</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function DesktopGuessRow({ev, attempt, animateOnMount}: Omit<GuessRowProps, 'maxGuesses'>) {
  const {revealedCount, winWaveActive, shouldAnimate} = useStaggeredCellReveal(
    animateOnMount,
    ev.isWin,
  );

  const r0 = revealedCount >= 1;
  const r1 = revealedCount >= 2;
  const r2 = revealedCount >= 3;
  const r3 = revealedCount >= 4;
  const r4 = revealedCount >= 5;

  const countryTone = cellTone(ev.country, r0);
  const iplTone = cellTone(ev.iplTeam, r1);
  const roleTone = cellTone(ev.role, r2);
  const handTone = cellTone(ev.battingHand, r3);
  const ageTone = cellTone(ev.age.state, r4);

  return (
    <div
      className={`grid grid-cols-[minmax(168px,1.55fr)_repeat(5,minmax(0,1fr))] gap-2.5 items-center px-4 py-3 transition-colors duration-300 ease-out ${
        shouldAnimate ? 'animate-guess-row-in' : ''
      } ${
        ev.isWin && r4
          ? 'bg-[#E6FAF0] dark:bg-[#19332A]'
          : 'bg-white dark:bg-[#27203A]'
      }`}
    >
      {/* Player Identity Cell */}
      <div className="flex items-center gap-3 min-w-0 pr-1">
        <PlayerAvatar player={ev.player} size="xs" />
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-[#14121D] dark:text-white truncate leading-snug">
            {ev.player.name}
          </div>
          <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] tabular-nums leading-tight">
            Attempt {attempt}
          </div>
        </div>
      </div>

      {/* 1. Country */}
      <div
        style={winWaveActive ? {animationDelay: '0ms'} : undefined}
        className={`h-11 rounded-xl px-2 flex items-center justify-center gap-1 ${countryTone.box} ${getCellAnimationClass(shouldAnimate, r0, winWaveActive)}`}
      >
        <span className={`text-sm transition-colors duration-300 ${countryTone.value}`}>
          {ev.player.country}
        </span>
        {r0 && ev.country === 'exact' && (
          <Check
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Exact match"
          />
        )}
      </div>

      {/* 2. IPL */}
      <div
        style={winWaveActive ? {animationDelay: '35ms'} : undefined}
        className={`h-11 rounded-xl px-2 flex flex-col items-center justify-center leading-tight ${iplTone.box} ${getCellAnimationClass(shouldAnimate, r1, winWaveActive)}`}
      >
        <span className="inline-flex items-center gap-1">
          <span className={`text-sm transition-colors duration-300 ${iplTone.value}`}>
            {ev.player.iplTeam === 'None' ? 'None' : ev.player.iplTeam}
          </span>
          {r1 && ev.iplTeam === 'exact' && (
            <Check
              className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
              aria-label="Exact match"
            />
          )}
        </span>
        {r1 && ev.iplTeam === 'close' && (
          <span
            className={`text-[10px] ${iplTone.sub} ${shouldAnimate ? 'animate-icon-pop' : ''}`}
          >
            Ex-team
          </span>
        )}
      </div>

      {/* 3. Role */}
      <div
        style={winWaveActive ? {animationDelay: '70ms'} : undefined}
        className={`h-11 rounded-xl px-2 flex items-center justify-center gap-1 text-center ${roleTone.box} ${getCellAnimationClass(shouldAnimate, r2, winWaveActive)}`}
      >
        <span className={`text-xs truncate transition-colors duration-300 ${roleTone.value}`}>
          {ROLE_SHORT_LABELS[ev.player.role]}
        </span>
        {r2 && ev.role === 'exact' && (
          <Check
            className={`w-3 h-3 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Exact match"
          />
        )}
      </div>

      {/* 4. Bat */}
      <div
        style={winWaveActive ? {animationDelay: '105ms'} : undefined}
        className={`h-11 rounded-xl px-2 flex items-center justify-center gap-1 ${handTone.box} ${getCellAnimationClass(shouldAnimate, r3, winWaveActive)}`}
      >
        <span className={`text-sm transition-colors duration-300 ${handTone.value}`}>
          {ev.player.battingHand}
        </span>
        {r3 && ev.battingHand === 'exact' && (
          <Check
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Exact match"
          />
        )}
      </div>

      {/* 5. Age + Direction */}
      <div
        style={winWaveActive ? {animationDelay: '140ms'} : undefined}
        className={`h-11 rounded-xl px-2 flex items-center justify-center gap-1 ${ageTone.box} ${getCellAnimationClass(shouldAnimate, r4, winWaveActive)}`}
        title={
          ev.age.direction === 'older'
            ? 'Hidden player is older'
            : ev.age.direction === 'younger'
              ? 'Hidden player is younger'
              : 'Exact age match'
        }
      >
        <span className={`text-sm tabular-nums transition-colors duration-300 ${ageTone.value}`}>
          {ev.age.value}
        </span>
        {r4 && ev.age.direction === 'older' && (
          <ArrowUp
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.5] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Higher age"
          />
        )}
        {r4 && ev.age.direction === 'younger' && (
          <ArrowDown
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.5] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Lower age"
          />
        )}
        {r4 && ev.age.direction === 'equal' && (
          <Check
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.6] ${shouldAnimate ? 'animate-icon-pop' : ''}`}
            aria-label="Exact age"
          />
        )}
      </div>
    </div>
  );
}

export function GuessBoard({evaluations, maxGuesses, roundKey = 'default'}: GuessBoardProps) {
  // Track which guess rows belong to the initial load/mode switch vs newly submitted guesses
  const prevStateRef = useRef<{roundKey: string; count: number}>({
    roundKey,
    count: evaluations.length,
  });

  // Compute synchronously during render whether the latest guess was just appended in this round
  let newlyAddedAttempt: number | null = null;
  if (prevStateRef.current.roundKey === roundKey) {
    if (evaluations.length > prevStateRef.current.count) {
      newlyAddedAttempt = evaluations.length;
    }
  }

  useEffect(() => {
    prevStateRef.current = {roundKey, count: evaluations.length};
  }, [roundKey, evaluations.length]);

  if (evaluations.length === 0) {
    return (
      <section
        aria-label="Attribute guide"
        className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5"
      >
        <h2 className="text-sm sm:text-[15px] font-extrabold text-[#14121D] dark:text-[#FFF3C4] mb-3.5">
          Each guess compares five attributes
        </h2>

        <div className="grid grid-cols-5 gap-2 sm:gap-3 mb-4">
          {ATTRIBUTE_ITEMS.map(({key, iconSrc, tint}) => (
            <div
              key={key}
              className={`flex flex-col items-center justify-center gap-1.5 py-2.5 sm:py-3.5 px-1 sm:px-2 rounded-xl border-2 border-[#14121D] dark:border-[#463A66] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611] text-[#14121D] dark:text-[#F8F4E6] ${tint}`}
            >
              <img
                src={iconSrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-11 sm:h-11 object-contain dark:invert shrink-0 select-none pointer-events-none"
              />
              <span className="text-[11px] sm:text-xs font-extrabold text-center leading-tight">
                {key}
              </span>
            </div>
          ))}
        </div>

        {/* Stacked vertically on mobile (<640px), single clean row on tablet & desktop */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-y-2 sm:gap-x-5 text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9]">
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-[#3BE09A] border-2 border-[#14121D] shrink-0" />
            <span>Exact match</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-[#FFE44D] border-2 border-[#14121D] shrink-0" />
            <span>Former IPL team or age within 3 years</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-[4px] bg-[#FBF6E6] dark:bg-[#312948] border-2 border-[#14121D]/40 dark:border-[#5D5082] shrink-0" />
            <span>No match · ↑ higher age · ↓ lower age</span>
          </span>
        </div>
      </section>
    );
  }

  // Newest guess first so players see their latest result immediately without scrolling
  const ordered = [...evaluations].map((ev, idx) => ({ev, attempt: idx + 1})).reverse();

  return (
    <section aria-label="Guess history and attribute comparisons" className="w-full">
      {/* MOBILE (<640px): Crisp 2-column attribute cards inside each guess */}
      <div className="flex flex-col gap-3 sm:hidden">
        {ordered.map(({ev, attempt}) => (
          <MobileGuessCard
            key={`${roundKey}-${ev.player.id}-${attempt}`}
            ev={ev}
            attempt={attempt}
            maxGuesses={maxGuesses}
            animateOnMount={attempt === newlyAddedAttempt}
          />
        ))}
      </div>

      {/* TABLET & DESKTOP (>=640px): Aligned Cricket Statistics Comparison Table */}
      <div className="hidden sm:block bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
        {/* Aligned Column Header */}
        <div className="grid grid-cols-[minmax(168px,1.55fr)_repeat(5,minmax(0,1fr))] gap-2.5 items-center px-4 py-3 bg-[#FFF8D9] dark:bg-[#1F1930] border-b-2 border-[#14121D] dark:border-[#463A66] text-xs font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
          <div>Player</div>
          {ATTRIBUTE_ITEMS.map(({key, iconSrc}) => (
            <div key={key} className="flex items-center justify-center gap-1.5">
              <img
                src={iconSrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain dark:invert shrink-0 select-none pointer-events-none"
              />
              <span>{key}</span>
            </div>
          ))}
        </div>

        {/* Comparison Rows */}
        <div className="divide-y-2 divide-[#14121D]/10 dark:divide-white/10">
          {ordered.map(({ev, attempt}) => (
            <DesktopGuessRow
              key={`${roundKey}-${ev.player.id}-${attempt}`}
              ev={ev}
              attempt={attempt}
              animateOnMount={attempt === newlyAddedAttempt}
            />
          ))}
        </div>
      </div>

      {/* Color & Arrow Reference Footer */}
      <div className="mt-3 px-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-[4px] bg-[#3BE09A] border-2 border-[#14121D]" />
          <span>Exact</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-[4px] bg-[#FFE44D] border-2 border-[#14121D]" />
          <span>Ex-team / ±3 yrs</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-[4px] bg-[#FBF6E6] dark:bg-[#312948] border-2 border-[#14121D]/40 dark:border-[#5D5082]" />
          <span>No match</span>
        </span>
        <span>↑ Target older · ↓ Target younger</span>
      </div>
    </section>
  );
}
