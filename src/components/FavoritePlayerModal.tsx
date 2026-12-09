import {useMemo, useState} from 'react';
import {Check, Heart, Search, Sparkles, X} from 'lucide-react';
import type {Cricketer} from '../types/cricket';
import {searchCricketers} from '../engine/cricketEngine';
import {FEATURED_FAVORITE_IDS} from '../engine/fanPoints';
import {haptics} from '../engine/haptics';
import {COUNTRY_META} from '../engine/metadata';
import {soundEngine} from '../engine/sound';
import {PlayerAvatar} from './PlayerAvatar';

interface FavoritePlayerModalProps {
  isOpen: boolean;
  isFirstTime: boolean;
  allPlayers: Cricketer[];
  playerMap: Map<string, Cricketer>;
  currentFavoriteId: string | null;
  onSelectFavorite: (playerId: string | null) => void;
  onClose: () => void;
}

export function FavoritePlayerModal({
  isOpen,
  isFirstTime,
  allPlayers,
  playerMap,
  currentFavoriteId,
  onSelectFavorite,
  onClose,
}: FavoritePlayerModalProps) {
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(currentFavoriteId ?? 'virat-kohli');

  const featuredPlayers = useMemo(
    () =>
      FEATURED_FAVORITE_IDS.map((id) => playerMap.get(id)).filter((p): p is Cricketer =>
        Boolean(p),
      ),
    [playerMap],
  );

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return searchCricketers(allPlayers, query, new Set(), 8);
  }, [allPlayers, query]);

  if (!isOpen) return null;

  const previewPlayer = pickedId ? playerMap.get(pickedId) ?? null : null;

  function handleConfirm() {
    haptics.win();
    soundEngine.playWin();
    onSelectFavorite(pickedId);
  }

  function handleUseXp() {
    haptics.tap();
    soundEngine.playSelect();
    onSelectFavorite(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fav-picker-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/70 p-0 sm:p-4"
      onClick={() => {
        if (!isFirstTime) onClose();
      }}
    >
      <div
        className="animate-modal-in w-full sm:max-w-lg bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cobalt Pop Header */}
        <div className="px-5 py-4 bg-[#2553E8] text-white border-b-2 border-[#14121D] flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#FFE44D] uppercase tracking-wide">
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>{isFirstTime ? 'Welcome to Cricket Wordle' : 'Change Your Cricket Icon'}</span>
            </div>
            <h2
              id="fav-picker-title"
              className="mt-1 font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#FFF2B2] leading-tight"
            >
              Who Is Your Favorite Cricketer?
            </h2>
            <p className="mt-1 text-xs text-white/90 leading-snug">
              Every game earns custom Fan Points named after your favorite star — climb from
              Rookie all the way to Elite Immortal!
            </p>
          </div>
          {!isFirstTime && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border-2 border-white/40 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Scrollable Picker Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {/* Live Currency Preview */}
          {previewPlayer && (
            <div className="p-3.5 rounded-2xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] flex items-center gap-3">
              <PlayerAvatar player={previewPlayer} size="md" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-extrabold text-[#2553E8] dark:text-[#FFE44D] uppercase">
                  Your Fan Currency
                </div>
                <div className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#14121D] dark:text-white leading-tight truncate">
                  {previewPlayer.name} Points
                </div>
                <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9] truncate mt-0.5">
                  Climb: Likes You → Loves You → Ultimate Fan → Elite!
                </div>
              </div>
              <Sparkles className="w-5 h-5 text-[#2553E8] dark:text-[#FFE44D] shrink-0" />
            </div>
          )}

          {/* Search ANY of the 1,000 Cricketers */}
          <div>
            <div className="flex items-center gap-2 px-3 min-h-[42px] rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66]">
              <Search className="w-4 h-4 text-[#4B465E] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any of 1,000 cricketers (e.g. Virat, Dhoni, Rohit...)"
                className="w-full bg-transparent text-xs sm:text-sm font-semibold text-[#14121D] dark:text-white placeholder:text-[#6A647E] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-bold text-[#4B465E] hover:text-[#14121D]"
                >
                  Clear
                </button>
              )}
            </div>

            {searchResults.length > 0 && (
              <div className="mt-2 rounded-xl bg-white dark:bg-[#1F1930] border-2 border-[#14121D] divide-y divide-[#14121D]/10 max-h-48 overflow-y-auto">
                {searchResults.map((p) => {
                  const selected = pickedId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setPickedId(p.id);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                        selected
                          ? 'bg-[#E6FAF0] dark:bg-[#1C332B]'
                          : 'hover:bg-[#FFF7CC] dark:hover:bg-[#312948]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar player={p} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#14121D] dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                            {COUNTRY_META[p.country].name} · {p.role}
                          </div>
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#0E7A4B] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick-Pick Iconic Superstars Grid */}
          <div>
            <div className="text-xs font-extrabold text-[#4B465E] dark:text-[#C5BCD9] mb-2">
              Popular Icons
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {featuredPlayers.map((p) => {
                const selected = pickedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      soundEngine.playSelect();
                      setPickedId(p.id);
                    }}
                    className={`p-2 rounded-xl border-2 flex flex-col items-center text-center gap-1 transition-all ${
                      selected
                        ? 'bg-[#3BE09A] text-[#14121D] border-[#14121D] shadow-[2px_2px_0_#14121D] -translate-y-0.5'
                        : 'bg-[#FAF6E8] dark:bg-[#1F1930] text-[#14121D] dark:text-[#F8F4E6] border-[#14121D]/20 dark:border-[#463A66] hover:border-[#14121D]'
                    }`}
                  >
                    <PlayerAvatar player={p} size="sm" />
                    <span className="text-[11px] font-extrabold leading-tight line-clamp-1">
                      {p.name.split(' ').slice(-1)[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF6E8] dark:bg-[#1F1930] border-t-2 border-[#14121D] dark:border-[#463A66] flex flex-col gap-2 shrink-0 pb-safe">
          <button
            type="button"
            disabled={!previewPlayer}
            onClick={handleConfirm}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] disabled:opacity-50 text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
          >
            <Heart className="w-4 h-4 fill-current" />
            <span>
              {previewPlayer
                ? `Lock In ${previewPlayer.name} Points!`
                : 'Select a Cricketer'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleUseXp}
            className="w-full py-1.5 text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9] hover:text-[#14121D] dark:hover:text-white"
          >
            Or use standard XP instead (can change anytime)
          </button>
        </div>
      </div>
    </div>
  );
}
