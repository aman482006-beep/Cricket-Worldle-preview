import {ArrowUp, Check, X} from 'lucide-react';
import {CLUE_ICONS} from './GuessBoard';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RulesModal({isOpen, onClose}: RulesModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/65 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FFE44D] text-[#14121D] flex items-center justify-between border-b-2 border-[#14121D]">
          <h2
            id="rules-title"
            className="text-lg font-extrabold text-[#14121D]"
          >
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/80 hover:bg-white border-2 border-[#14121D] text-[#14121D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-[#14121D] dark:text-[#F8F4E6] pb-safe">
          <p className="leading-relaxed text-[#4B465E] dark:text-[#C5BCD9]">
            Guess the hidden cricketer in{' '}
            <strong className="text-[#14121D] dark:text-[#FFF3C4]">6 attempts</strong>. Search any
            cricketer by name or nickname and select from the list to compare five attributes.
          </p>

          {/* Clean example card: Virat Kohli vs MS Dhoni */}
          <div className="p-4 rounded-xl bg-[#FAF6E8] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
            <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] mb-3">
              Example: guessing <strong className="text-[#14121D] dark:text-white">Virat Kohli</strong>{' '}
              when the target is <strong className="text-[#14121D] dark:text-white">MS Dhoni</strong>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#3BE09A] border-2 border-[#14121D] text-[#14121D] px-3 py-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#14121D]/75">
                  <img src={CLUE_ICONS.Country} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-contain opacity-85 shrink-0 select-none pointer-events-none" />
                  <span>Country</span>
                </span>
                <span className="inline-flex items-center gap-1 font-extrabold">
                  IND <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </span>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#312948] border-2 border-[#14121D]/25 dark:border-[#4D416E] text-[#14121D] dark:text-[#F8F4E6] px-3 py-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[#6A647E] dark:text-[#B4ABC9]">
                  <img src={CLUE_ICONS.IPL} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-contain opacity-75 dark:invert shrink-0 select-none pointer-events-none" />
                  <span>IPL</span>
                </span>
                <span className="font-bold">RCB</span>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#312948] border-2 border-[#14121D]/25 dark:border-[#4D416E] text-[#14121D] dark:text-[#F8F4E6] px-3 py-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[#6A647E] dark:text-[#B4ABC9]">
                  <img src={CLUE_ICONS.Role} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-contain opacity-75 dark:invert shrink-0 select-none pointer-events-none" />
                  <span>Role</span>
                </span>
                <span className="font-bold">Batsman</span>
              </div>
              <div className="rounded-lg bg-[#3BE09A] border-2 border-[#14121D] text-[#14121D] px-3 py-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#14121D]/75">
                  <img src={CLUE_ICONS.Bat} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-contain opacity-85 shrink-0 select-none pointer-events-none" />
                  <span>Bat</span>
                </span>
                <span className="inline-flex items-center gap-1 font-extrabold">
                  Right <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </span>
              </div>
              <div className="col-span-2 rounded-lg bg-white dark:bg-[#312948] border-2 border-[#14121D]/25 dark:border-[#4D416E] text-[#14121D] dark:text-[#F8F4E6] px-3 py-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[#6A647E] dark:text-[#B4ABC9]">
                  <img src={CLUE_ICONS.Age} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-contain opacity-75 dark:invert shrink-0 select-none pointer-events-none" />
                  <span>Age</span>
                </span>
                <span className="inline-flex items-center gap-2 font-bold tabular-nums">
                  <span>38</span>
                  <span className="inline-flex items-center gap-1 text-[#4B465E] dark:text-[#C5BCD9]">
                    <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" /> Higher
                  </span>
                </span>
              </div>
            </div>
          </div>

          <ul className="space-y-2.5 text-xs sm:text-sm text-[#4B465E] dark:text-[#C5BCD9] leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="w-3.5 h-3.5 mt-0.5 rounded-[4px] bg-[#3BE09A] border-2 border-[#14121D] shrink-0" />
              <span>
                <strong className="text-[#14121D] dark:text-white">Mint Green</strong> indicates an exact
                match.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-3.5 h-3.5 mt-0.5 rounded-[4px] bg-[#FFE44D] border-2 border-[#14121D] shrink-0" />
              <span>
                <strong className="text-[#14121D] dark:text-white">Sunny Yellow</strong> indicates a former
                shared IPL team or an age within 3 years.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-3.5 h-3.5 mt-0.5 rounded-[4px] bg-[#FAF6E8] dark:bg-[#312948] border-2 border-[#14121D]/40 dark:border-[#5D5082] shrink-0" />
              <span>
                <strong className="text-[#14121D] dark:text-white">Cream</strong> indicates no match.{' '}
                <strong className="text-[#14121D] dark:text-white">↑</strong> means the hidden
                player is older;{' '}
                <strong className="text-[#14121D] dark:text-white">↓</strong> means younger.
              </span>
            </li>
          </ul>

          <p className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] pt-3 border-t-2 border-[#14121D]/10 dark:border-white/10 leading-relaxed">
            Choose from <strong className="text-[#14121D] dark:text-white">Starter</strong>{' '}
            (household icons), <strong className="text-[#14121D] dark:text-white">Mid</strong>{' '}
            (regular stars), <strong className="text-[#14121D] dark:text-white">Watcher</strong>{' '}
            (squad depth), or <strong className="text-[#14121D] dark:text-white">Ball Knower</strong>{' '}
            (elite deep cuts). Daily puzzles reset at midnight IST.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm pop-btn"
          >
            Back to match
          </button>
        </div>
      </div>
    </div>
  );
}
