import {useEffect, useMemo, useRef, useState} from 'react';
import {CornerDownLeft, Delete, Keyboard, Search, X} from 'lucide-react';
import type {BattingHand, Cricketer, CricketModeId, PlayerRole} from '../types/cricket';
import {getCareerStatus, searchCricketers} from '../engine/cricketEngine';
import {haptics} from '../engine/haptics';
import {CRICKET_MODES} from '../engine/metadata';
import {PlayerAvatar} from './PlayerAvatar';

interface PlayerSearchInputProps {
  cricketMode: CricketModeId;
  players: Cricketer[];
  excludedIds: Set<string>;
  disabled: boolean;
  guessNumber: number;
  maxGuesses: number;
  showStarterHints: boolean;
  roundKey?: string;
  onSelectPlayer: (player: Cricketer) => void;
}

const ROLE_FILTERS: Array<{value: PlayerRole; label: string; shortLabel: string}> = [
  {value: 'Batsman', label: 'Batsman', shortLabel: 'Bat'},
  {value: 'Bowler', label: 'Bowler', shortLabel: 'Bowl'},
  {value: 'All-Rounder', label: 'All-Rounder', shortLabel: 'AR'},
  {value: 'Wicketkeeper', label: 'WK', shortLabel: 'WK'},
];

const HAND_FILTERS: Array<{value: BattingHand; label: string; title: string}> = [
  {value: 'Right', label: 'Right Bat', title: 'Right-hand batter'},
  {value: 'Left', label: 'Left Bat', title: 'Left-hand batter'},
];

type StatusFilter = 'active' | 'retired';

const STATUS_FILTERS: Array<{value: StatusFilter; label: string; title: string}> = [
  {value: 'active', label: 'Active', title: 'Active cricketers'},
  {value: 'retired', label: 'Retired', title: 'Retired & former international cricketers'},
];

const DIFFICULTY_RANK: Record<Cricketer['difficulty'], number> = {
  starter: 0,
  mid: 1,
  watcher: 2,
  knower: 3,
};

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export function PlayerSearchInput({
  cricketMode,
  players,
  excludedIds,
  disabled,
  guessNumber,
  maxGuesses,
  showStarterHints,
  roundKey,
  onSelectPlayer,
}: PlayerSearchInputProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<PlayerRole | null>(null);
  const [handFilter, setHandFilter] = useState<BattingHand | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showTouchKeys, setShowTouchKeys] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const modeMeta = CRICKET_MODES[cricketMode];

  const hasActiveFilter = roleFilter !== null || handFilter !== null || statusFilter !== null;

  // Reset search text & quick filters when switching modes or starting a new round
  useEffect(() => {
    setQuery('');
    setRoleFilter(null);
    setHandFilter(null);
    setStatusFilter(null);
    setIsOpen(false);
    setActiveIndex(0);
  }, [cricketMode, roundKey]);

  // Filter candidate pool strictly by selected role, batting hand, and/or career status
  const filteredPool = useMemo(() => {
    if (!roleFilter && !handFilter && !statusFilter) return players;
    return players.filter((p) => {
      if (roleFilter && p.role !== roleFilter) return false;
      if (handFilter && p.battingHand !== handFilter) return false;
      if (statusFilter) {
        const st = getCareerStatus(p);
        if (statusFilter === 'active' && st !== 'active') return false;
        if (statusFilter === 'retired' && st === 'active') return false;
      }
      return true;
    });
  }, [players, roleFilter, handFilter, statusFilter]);

  const availableFilteredCount = useMemo(() => {
    let count = 0;
    for (const p of filteredPool) {
      if (!excludedIds.has(p.id)) count++;
    }
    return count;
  }, [filteredPool, excludedIds]);

  const results = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed.length > 0) {
      return searchCricketers(filteredPool, trimmed, excludedIds, 8);
    }
    if (!hasActiveFilter) return [];
    // When a quick filter is active with empty query, surface top eligible candidates by prominence
    return filteredPool
      .filter((p) => !excludedIds.has(p.id))
      .sort(
        (a, b) =>
          DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 10);
  }, [filteredPool, query, excludedIds, hasActiveFilter]);

  // Quick-open suggestions strictly respect both the active mode pool and any active quick filters
  const starterPlayers = useMemo(() => {
    if (!showStarterHints || hasActiveFilter) return [];
    const byId = new Map(players.map((p) => [p.id, p]));
    return modeMeta.starterPlayers
      .map((cfg) => {
        const player = byId.get(cfg.id);
        return player && !excludedIds.has(player.id) ? {player, shortName: cfg.shortName} : null;
      })
      .filter((item): item is {player: Cricketer; shortName: string} => item !== null);
  }, [players, excludedIds, showStarterHints, hasActiveFilter, modeMeta.starterPlayers]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, roleFilter, handFilter, statusFilter]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Desktop keyboard shortcut: press "/" anywhere while playing to focus search
  useEffect(() => {
    if (disabled) return;
    function handleGlobalSlash(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener('keydown', handleGlobalSlash);
    return () => window.removeEventListener('keydown', handleGlobalSlash);
  }, [disabled]);

  function toggleRoleFilter(role: PlayerRole) {
    if (disabled) return;
    haptics.tap();
    setRoleFilter((prev) => (prev === role ? null : role));
    if (query.trim().length > 0) {
      setIsOpen(true);
    }
  }

  function toggleHandFilter(hand: BattingHand) {
    if (disabled) return;
    haptics.tap();
    setHandFilter((prev) => (prev === hand ? null : hand));
    if (query.trim().length > 0) {
      setIsOpen(true);
    }
  }

  function toggleStatusFilter(status: StatusFilter) {
    if (disabled) return;
    haptics.tap();
    setStatusFilter((prev) => (prev === status ? null : status));
    if (query.trim().length > 0) {
      setIsOpen(true);
    }
  }

  function clearFilters() {
    haptics.tap();
    setRoleFilter(null);
    setHandFilter(null);
    setStatusFilter(null);
    if (query.trim().length === 0) {
      setIsOpen(false);
    }
  }

  function commitSelection(player: Cricketer) {
    onSelectPlayer(player);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(0);
    if (!showTouchKeys) {
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen && results.length > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0,
      );
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      commitSelection(results[activeIndex] ?? results[0]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  }

  function handleVirtualKey(ch: string) {
    if (disabled) return;
    setQuery((prev) => `${prev}${ch.toLowerCase()}`);
    setIsOpen(true);
  }

  function handleVirtualBackspace() {
    if (disabled) return;
    setQuery((prev) => prev.slice(0, -1));
    setIsOpen(true);
  }

  function getMatchedAlias(player: Cricketer, q: string): string | null {
    const trimmed = q.trim().toLowerCase();
    if (!trimmed || player.name.toLowerCase().includes(trimmed)) return null;
    return player.aliases.find((a) => a.toLowerCase().includes(trimmed)) ?? null;
  }

  const activeFilterSummary = [
    roleFilter,
    handFilter,
    statusFilter === 'active' ? 'Active' : statusFilter === 'retired' ? 'Retired' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const shouldShowDropdown = isOpen && !disabled && (query.trim().length > 0 || hasActiveFilter);

  return (
    <div ref={containerRef} className="w-full">
      {/* Quick Role & Batting-Hand Filter Pills */}
      {!disabled && (
        <div
          role="group"
          aria-label="Filter candidates by role or batting hand"
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {ROLE_FILTERS.map(({value, label}) => {
              const active = roleFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleRoleFilter(value)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-bold border-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2553E8] dark:bg-[#FFE44D] border-[#14121D] text-white dark:text-[#14121D] translate-x-[1px] translate-y-[1px] shadow-none'
                      : 'bg-white dark:bg-[#27203A] border-[#14121D] dark:border-[#463A66] text-[#14121D] dark:text-[#F8F4E6] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611] hover:bg-[#FFF8D9] dark:hover:bg-[#32294A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-0.5 h-4 w-0.5 bg-[#14121D]/25 dark:bg-[#463A66] shrink-0"
            />

            {HAND_FILTERS.map(({value, label, title}) => {
              const active = handFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  title={title}
                  aria-pressed={active}
                  onClick={() => toggleHandFilter(value)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-bold border-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2553E8] dark:bg-[#FFE44D] border-[#14121D] text-white dark:text-[#14121D] translate-x-[1px] translate-y-[1px] shadow-none'
                      : 'bg-white dark:bg-[#27203A] border-[#14121D] dark:border-[#463A66] text-[#14121D] dark:text-[#F8F4E6] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611] hover:bg-[#FFF8D9] dark:hover:bg-[#32294A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-0.5 h-4 w-0.5 bg-[#14121D]/25 dark:bg-[#463A66] shrink-0"
            />

            {STATUS_FILTERS.map(({value, label, title}) => {
              const active = statusFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  title={title}
                  aria-pressed={active}
                  onClick={() => toggleStatusFilter(value)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-bold border-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2553E8] dark:bg-[#FFE44D] border-[#14121D] text-white dark:text-[#14121D] translate-x-[1px] translate-y-[1px] shadow-none'
                      : 'bg-white dark:bg-[#27203A] border-[#14121D] dark:border-[#463A66] text-[#14121D] dark:text-[#F8F4E6] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611] hover:bg-[#FFF8D9] dark:hover:bg-[#32294A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {hasActiveFilter && (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] shrink-0">
              <span className="tabular-nums">{availableFilteredCount} matching</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* Search Bar + Anchored Dropdown Wrapper (inspired by crisp black-bordered white bars on cream) */}
      <div className="relative w-full">
        <div
          className={`flex items-center gap-2.5 bg-white dark:bg-[#27203A] rounded-2xl px-4 h-12 sm:h-[54px] transition-all ${
            disabled
              ? 'border-2 border-[#14121D]/30 dark:border-[#463A66] opacity-70'
              : 'pop-card-sm focus-within:ring-2 focus-within:ring-[#2553E8] dark:focus-within:ring-[#FFE44D]'
          }`}
        >
          <Search
            className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#14121D] dark:text-[#FFE44D] shrink-0"
            aria-hidden="true"
          />

          <input
            ref={inputRef}
            type="text"
            value={query}
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={`Search ${modeMeta.shortLabel} cricketer name`}
            aria-expanded={shouldShowDropdown && results.length > 0}
            aria-autocomplete="list"
            placeholder={
              disabled
                ? 'Round complete'
                : hasActiveFilter
                  ? `Search ${availableFilteredCount} ${activeFilterSummary} players...`
                  : `Attempt ${guessNumber} of ${maxGuesses} — Search ${modeMeta.shortLabel} cricketer (${modeMeta.searchPlaceholderHint})`
            }
            onFocus={() => {
              if (query.trim().length > 0 || hasActiveFilter) setIsOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent text-sm sm:text-[15px] font-medium text-[#14121D] dark:text-white placeholder:text-[#6A647E] dark:placeholder:text-[#A89FC2] focus:outline-none h-full"
          />

          {query.length === 0 && !disabled && (
            <kbd
              aria-hidden="true"
              title="Press / to focus search"
              className="hidden sm:inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-[#FFF3C4] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-[11px] font-extrabold text-[#14121D] dark:text-[#FFE44D] select-none shrink-0"
            >
              /
            </kbd>
          )}

          {query.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                if (!hasActiveFilter) setIsOpen(false);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="w-9 h-9 flex items-center justify-center rounded-xl text-[#4B465E] dark:text-[#C5BCD9] hover:bg-[#FFF3C4] dark:hover:bg-[#342B4D] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {!disabled && (
            <button
              type="button"
              onClick={() => setShowTouchKeys((v) => !v)}
              aria-label={showTouchKeys ? 'Hide on-screen keyboard' : 'Show on-screen keyboard'}
              title={showTouchKeys ? 'Hide on-screen keyboard' : 'On-screen keyboard'}
              className={`w-9 h-9 flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                showTouchKeys
                  ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
                  : 'text-[#14121D] dark:text-[#F8F4E6] hover:bg-[#FFF3C4] dark:hover:bg-[#342B4D]'
              }`}
            >
              <Keyboard className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>

        {/* Autocomplete dropdown (strictly filtered to active mode pool + role/hand filters) */}
        {shouldShowDropdown && (
          <div
            role="listbox"
            className="animate-dropdown-in absolute left-0 right-0 top-[calc(100%+8px)] z-40 bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden max-h-[288px] overflow-y-auto"
          >
            {results.length === 0 ? (
              <div className="px-4 py-4 text-sm font-medium text-[#4B465E] dark:text-[#C5BCD9]">
                {query.trim().length > 0
                  ? `No eligible ${modeMeta.shortLabel} cricketer found for “${query.trim()}”${hasActiveFilter ? ` (${activeFilterSummary})` : ''}`
                  : `No remaining ${modeMeta.shortLabel} cricketers match ${activeFilterSummary}`}
              </div>
            ) : (
              results.map((player, index) => {
                const matchedAlias = getMatchedAlias(player, query);
                const isHighlighted = index === activeIndex;
                return (
                  <button
                    key={player.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitSelection(player);
                    }}
                    className={`w-full text-left px-3.5 min-h-[48px] py-2 flex items-center justify-between gap-3 border-b-2 border-[#14121D]/10 dark:border-white/10 last:border-b-0 transition-colors ${
                      isHighlighted
                        ? 'bg-[#FFE44D] dark:bg-[#3B3159] text-[#14121D] dark:text-[#FFE44D]'
                        : 'bg-white dark:bg-[#27203A] text-[#14121D] dark:text-[#F8F4E6] hover:bg-[#FFF8D9] dark:hover:bg-[#32294A]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        player={player}
                        size="xs"
                        neutralFallback
                        className="rounded-full"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm sm:text-[15px] truncate">
                          {player.name}
                        </div>
                        {matchedAlias && (
                          <div className="text-xs opacity-75 leading-tight">
                            Alias: {matchedAlias}
                          </div>
                        )}
                      </div>
                    </div>
                    <CornerDownLeft
                      className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                        isHighlighted ? 'opacity-90' : 'opacity-0'
                      }`}
                    />
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Mode-Specific Quick Open Chips */}
      {showStarterHints && !disabled && starterPlayers.length > 0 && query.trim().length === 0 && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <span className="text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#FFF3C4] shrink-0">
            Quick open:
          </span>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
            {starterPlayers.map(({player, shortName}) => (
              <button
                key={player.id}
                type="button"
                onClick={() => commitSelection(player)}
                className="min-h-[40px] pl-1.5 pr-3 py-1 rounded-full bg-white dark:bg-[#27203A] hover:bg-[#FFF8D9] dark:hover:bg-[#342B4D] border-2 border-[#14121D] dark:border-[#463A66] shadow-[2px_2px_0_#14121D] dark:shadow-[2px_2px_0_#090611] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none inline-flex items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] transition-all whitespace-nowrap"
              >
                <PlayerAvatar
                  player={player}
                  size="xs"
                  className="w-7 h-7 rounded-full"
                />
                <span className="sm:hidden truncate">{shortName}</span>
                <span className="hidden sm:inline">{player.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional compact on-screen keyboard */}
      {showTouchKeys && !disabled && (
        <div className="mt-3 p-2.5 bg-white dark:bg-[#27203A] pop-card-sm rounded-2xl select-none">
          <div className="flex flex-col gap-1.5">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center justify-center gap-1">
                {row.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleVirtualKey(key)}
                    className="flex-1 max-w-[36px] h-10 rounded-lg bg-[#FFF8D9] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] text-sm font-bold text-[#14121D] dark:text-white active:bg-[#2553E8] active:text-white transition-colors"
                  >
                    {key}
                  </button>
                ))}
                {rIdx === 2 && (
                  <button
                    key="del"
                    type="button"
                    onClick={handleVirtualBackspace}
                    aria-label="Backspace"
                    className="px-3 h-10 rounded-lg bg-[#FFE44D] border-2 border-[#14121D] text-[#14121D] flex items-center justify-center transition-colors"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleVirtualKey(' ')}
                className="flex-1 max-w-[180px] h-9 rounded-lg bg-[#FFF8D9] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-[#F8F4E6] transition-colors"
              >
                Space
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  if (!hasActiveFilter) setIsOpen(false);
                }}
                className="px-4 h-9 rounded-lg bg-[#FF76B8] border-2 border-[#14121D] text-xs font-bold text-[#14121D] transition-colors"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
