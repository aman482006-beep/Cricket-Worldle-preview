import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  Filter,
  Globe,
  Layers,
  Lock,
  Search,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {CountryCode, Cricketer, IplTeamCode, PlayerRole} from '../types/cricket';
import {
  getCareerStatus,
  getCareerStatusShortLabel,
  getCleanBowlingStyleForRole,
  getPlayerAge,
} from '../engine/cricketEngine';
import {COUNTRY_META, IPL_TEAM_NAMES} from '../engine/metadata';
import {PlayerAvatar} from './PlayerAvatar';

interface CollectionViewProps {
  allPlayers: Cricketer[];
  collectedIds: string[];
  collectedAt: Record<string, string>;
  onBackToModes: () => void;
}

type EraFilter = 'all' | 'active' | 'retired' | 'classic';
type OwnedFilter = 'all' | 'collected' | 'locked';

const IPL_TEAMS: IplTeamCode[] = [
  'CSK',
  'MI',
  'RCB',
  'KKR',
  'SRH',
  'RR',
  'DC',
  'PBKS',
  'GT',
  'LSG',
  'None',
];

const COUNTRIES: CountryCode[] = [
  'IND',
  'AUS',
  'ENG',
  'SA',
  'NZ',
  'WI',
  'PAK',
  'SL',
  'BAN',
  'AFG',
  'ZIM',
  'IRE',
];

const ROLES: PlayerRole[] = ['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper'];

const PAGE_SIZE = 24;

function getPlayerEra(p: Cricketer): 'active' | 'retired' | 'classic' {
  if (p.birthYear < 1980 || Boolean(p.deceasedYear)) return 'classic';
  return getCareerStatus(p) === 'active' ? 'active' : 'retired';
}

function getEraLabel(era: 'active' | 'retired' | 'classic'): string {
  if (era === 'classic') return 'Classic Legend';
  if (era === 'retired') return 'Retired Icon';
  return 'Modern Star';
}

function getRarityMeta(p: Cricketer): {label: string; cardBg: string; pillBg: string} {
  if (p.difficulty === 'starter') {
    return {
      label: 'Icon',
      cardBg: 'bg-[#FFF7CC] dark:bg-[#2E253D]',
      pillBg: 'bg-[#FFE44D] text-[#14121D]',
    };
  }
  if (p.difficulty === 'mid') {
    return {
      label: 'Star',
      cardBg: 'bg-[#E5F6FF] dark:bg-[#232A42]',
      pillBg: 'bg-[#7BD7FF] text-[#14121D]',
    };
  }
  if (p.difficulty === 'watcher') {
    return {
      label: 'Pro',
      cardBg: 'bg-[#E6FAF0] dark:bg-[#1E312B]',
      pillBg: 'bg-[#3BE09A] text-[#14121D]',
    };
  }
  return {
    label: 'Elite',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#33223A]',
    pillBg: 'bg-[#FF76B8] text-[#14121D]',
  };
}

export function CollectionView({
  allPlayers,
  collectedIds,
  collectedAt,
  onBackToModes,
}: CollectionViewProps) {
  const [query, setQuery] = useState('');
  const [ownedFilter, setOwnedFilter] = useState<OwnedFilter>('all');
  const [teamFilter, setTeamFilter] = useState<IplTeamCode | 'all'>('all');
  const [countryFilter, setCountryFilter] = useState<CountryCode | 'all'>('all');
  const [eraFilter, setEraFilter] = useState<EraFilter>('all');
  const [roleFilter, setRoleFilter] = useState<PlayerRole | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [inspected, setInspected] = useState<Cricketer | null>(null);

  const collectedSet = useMemo(() => new Set(collectedIds), [collectedIds]);

  const collectedPlayers = useMemo(
    () => allPlayers.filter((p) => collectedSet.has(p.id)),
    [allPlayers, collectedSet],
  );

  // Category completion stats (Teams, Countries, Eras, Roles)
  const categoryStats = useMemo(() => {
    const teams = new Set(
      collectedPlayers.filter((p) => p.iplTeam !== 'None').map((p) => p.iplTeam),
    );
    const countries = new Set(collectedPlayers.map((p) => p.country));
    const eras = new Set(collectedPlayers.map(getPlayerEra));
    const roles = new Set(collectedPlayers.map((p) => p.role));
    return {
      teams: teams.size,
      countries: countries.size,
      eras: eras.size,
      roles: roles.size,
    };
  }, [collectedPlayers]);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allPlayers.filter((p) => {
      const isOwned = collectedSet.has(p.id);
      if (ownedFilter === 'collected' && !isOwned) return false;
      if (ownedFilter === 'locked' && isOwned) return false;
      if (teamFilter !== 'all') {
        if (teamFilter === 'None') {
          if (p.iplTeam !== 'None') return false;
        } else if (p.iplTeam !== teamFilter && !p.iplTeams.includes(teamFilter)) {
          return false;
        }
      }
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (eraFilter !== 'all' && getPlayerEra(p) !== eraFilter) return false;
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;

      if (q) {
        if (!isOwned) {
          // Don't spoil locked player names via search; match only on country/team/role
          const metaHit =
            COUNTRY_META[p.country].name.toLowerCase().includes(q) ||
            p.iplTeam.toLowerCase().includes(q) ||
            p.role.toLowerCase().includes(q);
          if (!metaHit) return false;
        } else {
          const nameHit =
            p.name.toLowerCase().includes(q) ||
            p.aliases.some((a) => a.toLowerCase().includes(q)) ||
            COUNTRY_META[p.country].name.toLowerCase().includes(q) ||
            p.iplTeam.toLowerCase().includes(q);
          if (!nameHit) return false;
        }
      }
      return true;
    });

    // Sort collected cards first, then Icons -> Stars -> Pros -> Elites
    const rank: Record<Cricketer['difficulty'], number> = {
      starter: 0,
      mid: 1,
      watcher: 2,
      knower: 3,
    };
    return list.sort((a, b) => {
      const ao = collectedSet.has(a.id) ? 0 : 1;
      const bo = collectedSet.has(b.id) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      if (rank[a.difficulty] !== rank[b.difficulty]) return rank[a.difficulty] - rank[b.difficulty];
      return a.name.localeCompare(b.name);
    });
  }, [allPlayers, collectedSet, countryFilter, eraFilter, ownedFilter, query, roleFilter, teamFilter]);

  const displayedPlayers = filteredPlayers.slice(0, visibleCount);
  const completionPct =
    allPlayers.length > 0 ? Math.round((collectedIds.length / allPlayers.length) * 100) : 0;

  function resetFilters() {
    setQuery('');
    setOwnedFilter('all');
    setTeamFilter('all');
    setCountryFilter('all');
    setEraFilter('all');
    setRoleFilter('all');
    setVisibleCount(PAGE_SIZE);
  }

  const hasActiveFilters =
    Boolean(query.trim()) ||
    ownedFilter !== 'all' ||
    teamFilter !== 'all' ||
    countryFilter !== 'all' ||
    eraFilter !== 'all' ||
    roleFilter !== 'all';

  return (
    <section aria-labelledby="collection-title" className="flex flex-col gap-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="collection-title"
            className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14121D] dark:text-[#FFF3C4]"
          >
            Cricketer Collection
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
            Solve cricketers in any mode to unlock their trading cards across teams, countries, eras &amp; roles
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToModes}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Modes</span>
        </button>
      </div>

      {/* Binder Summary Banner */}
      <div className="hero-stadium-banner pop-card rounded-2xl p-4 sm:p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-[#FFE44D] flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              <span>PLAYER CARD BINDER</span>
            </div>
            <div className="mt-1 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] tabular-nums">
              {collectedIds.length} / {allPlayers.length} Cards Collected
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] font-[family-name:var(--font-display)] text-lg font-extrabold tabular-nums">
            {completionPct}%
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 h-3 w-full rounded-full bg-white/15 border-2 border-[#14121D] overflow-hidden">
          <div
            style={{width: `${Math.max(collectedIds.length > 0 ? 3 : 0, completionPct)}%`}}
            className="h-full bg-[#FFE44D] transition-all"
          />
        </div>

        {/* 4 Category Mini-Counters */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-white/12 border border-white/20 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#FFE44D] shrink-0" />
            <div>
              <div className="font-extrabold tabular-nums">{categoryStats.teams}/10</div>
              <div className="text-[11px] text-white/80">IPL Teams</div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/12 border border-white/20 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#7BD7FF] shrink-0" />
            <div>
              <div className="font-extrabold tabular-nums">{categoryStats.countries}/12</div>
              <div className="text-[11px] text-white/80">Countries</div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/12 border border-white/20 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#FF76B8] shrink-0" />
            <div>
              <div className="font-extrabold tabular-nums">{categoryStats.eras}/3</div>
              <div className="text-[11px] text-white/80">Eras</div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/12 border border-white/20 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#3BE09A] shrink-0" />
            <div>
              <div className="font-extrabold tabular-nums">{categoryStats.roles}/4</div>
              <div className="text-[11px] text-white/80">Roles</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar (Teams, Countries, Eras, Roles, Search) */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 min-h-[40px] rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66]">
            <Search className="w-4 h-4 text-[#4B465E] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search collected player, country, or team..."
              className="w-full bg-transparent text-xs sm:text-sm font-semibold text-[#14121D] dark:text-white placeholder:text-[#6A647E] focus:outline-none"
            />
          </div>

          {/* Owned Status Segmented Control */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FFF3C4] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] shrink-0">
            {(
              [
                {id: 'all', label: 'All'},
                {id: 'collected', label: `Owned (${collectedIds.length})`},
                {id: 'locked', label: 'Locked'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setOwnedFilter(opt.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                  ownedFilter === opt.id
                    ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
                    : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dropdowns: Team + Country + Era + Role */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            aria-label="Filter by IPL team"
            value={teamFilter}
            onChange={(e) => {
              setTeamFilter(e.target.value as IplTeamCode | 'all');
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-white"
          >
            <option value="all">All IPL Teams</option>
            {IPL_TEAMS.map((t) => (
              <option key={t} value={t}>
                {t === 'None' ? 'No IPL Team' : `${t} — ${IPL_TEAM_NAMES[t]}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value as CountryCode | 'all');
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-white"
          >
            <option value="all">All Countries</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {COUNTRY_META[c].name} ({c})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by era"
            value={eraFilter}
            onChange={(e) => {
              setEraFilter(e.target.value as EraFilter);
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-white"
          >
            <option value="all">All Eras</option>
            <option value="active">Modern Active</option>
            <option value="retired">Retired Icons</option>
            <option value="classic">Classic Legends (&lt;1980)</option>
          </select>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as PlayerRole | 'all');
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-white"
          >
            <option value="all">All Roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>
              Showing <strong className="text-[#14121D] dark:text-white">{filteredPlayers.length}</strong>{' '}
              cards
            </span>
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Trading Card Grid */}
      {displayedPlayers.length === 0 ? (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-8 text-center">
          <p className="text-sm font-bold text-[#14121D] dark:text-[#FFF3C4]">
            No cricketer cards match your current filters.
          </p>
          <p className="text-xs text-[#4B465E] dark:text-[#C5BCD9] mt-1">
            {ownedFilter === 'collected' && collectedIds.length === 0
              ? 'Solve your first cricketer in Daily, Endless, Speed Round, Mystery, or Legend Mode to unlock cards!'
              : 'Try broadening your team, country, era, or role filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {displayedPlayers.map((player) => {
            const isOwned = collectedSet.has(player.id);
            const rarity = getRarityMeta(player);
            const era = getPlayerEra(player);

            if (!isOwned) {
              return (
                <div
                  key={player.id}
                  className="rounded-2xl bg-[#FAF6E8] dark:bg-[#1F1930] border-2 border-dashed border-[#14121D]/30 dark:border-[#463A66] p-3.5 flex flex-col justify-between gap-2.5 opacity-85"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#27203A] border border-[#14121D]/20 text-[10px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9]">
                      {rarity.label}
                    </span>
                    <Lock className="w-3.5 h-3.5 text-[#6A647E]" />
                  </div>
                  <div className="my-1 flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full bg-[#14121D]/10 dark:bg-white/10 border-2 border-[#14121D]/20 flex items-center justify-center">
                      <Lock className="w-5 h-5 text-[#6A647E] dark:text-[#9D93B8]" />
                    </div>
                    <div className="mt-2 text-xs font-extrabold text-[#4B465E] dark:text-[#C5BCD9]">
                      Locked Card
                    </div>
                    <div className="text-[11px] font-semibold text-[#6A647E] dark:text-[#9D93B8] mt-0.5">
                      {COUNTRY_META[player.country].name} · {player.role}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#6A647E] dark:text-[#9D93B8] pt-2 border-t border-[#14121D]/10 dark:border-white/10">
                    <span>{player.iplTeam === 'None' ? 'No IPL' : player.iplTeam}</span>
                    <span>{getEraLabel(era)}</span>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setInspected(player)}
                className={`${rarity.cardBg} pop-card-sm rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2.5 transition-transform hover:-translate-y-0.5`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full border-2 border-[#14121D] text-[10px] font-extrabold inline-flex items-center gap-1 ${rarity.pillBg}`}
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>{rarity.label}</span>
                  </span>
                  <span className="text-[10px] font-extrabold text-[#14121D] dark:text-[#FFE44D]">
                    {player.country}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center">
                  <PlayerAvatar player={player} size="md" />
                  <div className="mt-2 font-[family-name:var(--font-display)] text-sm sm:text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight line-clamp-1">
                    {player.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
                    {player.role} · {player.battingHand[0]}HB
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] pt-2 border-t-2 border-[#14121D]/10 dark:border-white/10">
                  <span>{player.iplTeam === 'None' ? 'Intl' : player.iplTeam}</span>
                  <span>{getEraLabel(era)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination Load More */}
      {filteredPlayers.length > visibleCount && (
        <button
          type="button"
          onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm pop-btn self-center"
        >
          Load More Cards ({filteredPlayers.length - visibleCount} remaining)
        </button>
      )}

      {/* Collected Card Inspector Modal */}
      {inspected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${inspected.name} card details`}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/65 p-0 sm:p-4"
          onClick={() => setInspected(null)}
        >
          <div
            className="animate-modal-in w-full sm:max-w-md bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#2553E8] text-white border-b-2 border-[#14121D] flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold text-[#FFE44D] uppercase tracking-wide">
                  {getRarityMeta(inspected).label} Card · {getEraLabel(getPlayerEra(inspected))}
                </div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#FFF2B2]">
                  {inspected.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close card"
                className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border-2 border-white/40 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-start gap-4">
                <PlayerAvatar player={inspected} size="lg" />
                <dl className="flex-1 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Country</dt>
                    <dd className="font-extrabold text-[#14121D] dark:text-white">
                      {COUNTRY_META[inspected.country].name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Role</dt>
                    <dd className="font-extrabold text-[#14121D] dark:text-white">
                      {inspected.role}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">IPL Team</dt>
                    <dd className="font-extrabold text-[#14121D] dark:text-white">
                      {inspected.iplTeam === 'None' ? 'No IPL' : IPL_TEAM_NAMES[inspected.iplTeam]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Bat · Age</dt>
                    <dd className="font-extrabold text-[#14121D] dark:text-white tabular-nums">
                      {inspected.battingHand} · {getPlayerAge(inspected)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Status</dt>
                    <dd className="font-extrabold text-[#14121D] dark:text-white">
                      {getCareerStatusShortLabel(inspected)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Unlocked</dt>
                    <dd className="font-extrabold text-[#2553E8] dark:text-[#FFE44D] tabular-nums">
                      {collectedAt[inspected.id] ?? 'Collected'}
                    </dd>
                  </div>
                </dl>
              </div>

              {getCleanBowlingStyleForRole(inspected) && (
                <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                  <strong className="text-[#14121D] dark:text-white">Bowling:</strong>{' '}
                  {getCleanBowlingStyleForRole(inspected)}
                </div>
              )}

              {inspected.leagues && inspected.leagues.length > 0 && (
                <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                  <strong className="text-[#14121D] dark:text-white">Leagues:</strong>{' '}
                  {inspected.leagues.join(' · ')}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] text-xs sm:text-sm font-medium text-[#14121D] dark:text-[#F8F4E6] leading-relaxed">
                {inspected.fact}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
