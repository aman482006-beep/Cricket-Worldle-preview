/**
 * Cricket Wordle — Automated 4-Mode Final Acceptance Test Suite
 *
 * Usage: npx tsx scripts/test-modes.ts
 */

import fs from 'fs';
import path from 'path';
import type {Cricketer, CricketModeId, LegacyPersistedGameDataV1} from '../src/types/cricket';
import {
  computeOverallStats,
  createInitialPersistedData,
  getAverageAttempts,
  getDailyTarget,
  getPlayersForMode,
  getRandomEndlessTarget,
  isPlayerEligibleForMode,
  normalizePersistedData,
  searchCricketers,
} from '../src/engine/cricketEngine';
import {CRICKET_MODES, CRICKET_MODE_ORDER} from '../src/engine/metadata';

const PLAYERS_PATH = path.join(process.cwd(), 'src/data/players.generated.json');
const ALL_PLAYERS = JSON.parse(fs.readFileSync(PLAYERS_PATH, 'utf8')) as Cricketer[];

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function runTests() {
  console.log('Running Cricket Wordle 4-Mode Acceptance Tests...\n');

  const pools: Record<CricketModeId, Cricketer[]> = {
    ipl: getPlayersForMode(ALL_PLAYERS, 'ipl'),
    t20: getPlayersForMode(ALL_PLAYERS, 't20'),
    india: getPlayersForMode(ALL_PLAYERS, 'india'),
    international: getPlayersForMode(ALL_PLAYERS, 'international'),
  };

  // 1. Strict IPL Mode pool checks
  assert(pools.ipl.length >= 600, `IPL pool too small: ${pools.ipl.length}`);
  assert(
    pools.ipl.every((p) => p.iplTeam !== 'None' && p.modes.includes('ipl')),
    'IPL pool contains a player with iplTeam === None',
  );
  assert(
    pools.ipl.some((p) => p.country === 'IND') && pools.ipl.some((p) => p.country !== 'IND'),
    'IPL pool must contain both Indian and overseas players',
  );
  console.log(`✅ 1. IPL Mode strict pool verified (${pools.ipl.length} players, Indian + overseas, zero non-IPL)`);

  // 2. Strict T20 Mode pool checks
  assert(pools.t20.length >= 750, `T20 pool too small: ${pools.t20.length}`);
  assert(
    pools.t20.some((p) => p.iplTeam === 'None' && p.modes.includes('t20')),
    'T20 pool must include global T20 players beyond just the IPL',
  );
  const nonIplGlobalLeagues = new Set(
    pools.t20.flatMap((p) => p.leagues ?? []).filter((l) => l !== 'IPL'),
  );
  assert(
    nonIplGlobalLeagues.size >= 5,
    `Expected >= 5 non-IPL global T20 leagues, got: ${Array.from(nonIplGlobalLeagues).join(', ')}`,
  );
  assert(
    !pools.t20.some((p) => p.id === 'sunil-gavaskar' || p.id === 'kapil-dev'),
    'Pre-T20 era legends (Gavaskar/Kapil Dev) must NOT appear in T20 Mode',
  );
  console.log(
    `✅ 2. T20 Mode strict pool verified (${pools.t20.length} players, ${nonIplGlobalLeagues.size} non-IPL global leagues: ${Array.from(nonIplGlobalLeagues).join(', ')})`,
  );

  // 3. Strict India Mode pool checks
  assert(pools.india.length >= 400, `India pool too small: ${pools.india.length}`);
  assert(
    pools.india.every((p) => p.country === 'IND'),
    'India Mode accidentally included a non-Indian player!',
  );
  const indiaRoles = new Set(pools.india.map((p) => p.role));
  assert(indiaRoles.size === 4, 'India Mode must cover all 4 roles');
  console.log(`✅ 3. India Mode strict pool verified (${pools.india.length} Indian players, all 4 roles, zero overseas)`);

  // 4. Strict International Mode pool checks
  assert(pools.international.length >= 450, `International pool too small: ${pools.international.length}`);
  assert(
    pools.international.every((p) => p.country !== 'IND'),
    'International Mode accidentally included an Indian player!',
  );
  const intlCountries = new Set(pools.international.map((p) => p.country));
  assert(intlCountries.size === 11, `Expected 11 non-India Full Member nations, got ${intlCountries.size}`);
  assert(
    pools.india.length + pools.international.length === ALL_PLAYERS.length,
    'India + International pools must partition the entire dataset cleanly',
  );
  console.log(
    `✅ 4. International Mode strict pool verified (${pools.international.length} non-Indian players across ${intlCountries.size} nations, zero Indian)`,
  );

  // 5. Starter hints strictly valid for their respective modes
  for (const m of CRICKET_MODE_ORDER) {
    for (const starter of CRICKET_MODES[m].starterPlayers) {
      const found = pools[m].find((p) => p.id === starter.id);
      assert(Boolean(found), `Starter "${starter.id}" is NOT eligible for mode "${m}"!`);
    }
  }
  console.log('✅ 5. Quick-open starter players verified 100% eligible per mode');

  // 6. Search / autocomplete strict isolation checks
  const viratInIntl = searchCricketers(pools.international, 'Virat Kohli', new Set());
  assert(viratInIntl.length === 0, 'Virat Kohli must NOT appear in International Mode search');

  const cumminsInIndia = searchCricketers(pools.india, 'Pat Cummins', new Set());
  assert(cumminsInIndia.length === 0, 'Pat Cummins must NOT appear in India Mode search');

  const gavaskarInIpl = searchCricketers(pools.ipl, 'Sunil Gavaskar', new Set());
  assert(gavaskarInIpl.length === 0, 'Sunil Gavaskar must NOT appear in IPL Mode search');

  const gavaskarInT20 = searchCricketers(pools.t20, 'Sunil Gavaskar', new Set());
  assert(gavaskarInT20.length === 0, 'Sunil Gavaskar must NOT appear in T20 Mode search');
  console.log('✅ 6. Search autocomplete strict mode isolation verified');

  // 7. Deterministic daily targets & independence across 30 dates + 200 random Endless pulls per mode × 3 difficulties
  for (const m of CRICKET_MODE_ORDER) {
    for (const diff of ['starter', 'mid', 'knower'] as const) {
      const t1 = getDailyTarget(ALL_PLAYERS, '2026-12-08', diff, m);
      const t2 = getDailyTarget(ALL_PLAYERS, '2026-12-08', diff, m);
      assert(t1.id === t2.id, `Daily target changed on refresh for ${m}/${diff}`);
      assert(
        isPlayerEligibleForMode(t1, m) && t1.difficulty === diff,
        `Daily target ${t1.name} invalid for ${m}/${diff}`,
      );

      for (let day = 1; day <= 30; day++) {
        const dKey = `2026-11-${String(day).padStart(2, '0')}`;
        const pick = getDailyTarget(ALL_PLAYERS, dKey, diff, m);
        assert(
          isPlayerEligibleForMode(pick, m) && pick.difficulty === diff,
          `Daily target ${pick.name} on ${dKey} invalid for ${m}/${diff}`,
        );
      }

      for (let i = 0; i < 200; i++) {
        const rand = getRandomEndlessTarget(ALL_PLAYERS, diff, [], m);
        assert(
          isPlayerEligibleForMode(rand, m) && rand.difficulty === diff,
          `Endless target ${rand.name} invalid for ${m}/${diff}`,
        );
      }
    }
  }

  const todayStarterIds = CRICKET_MODE_ORDER.map(
    (m) => getDailyTarget(ALL_PLAYERS, '2026-12-08', 'starter', m).name,
  );
  console.log(
    `✅ 7. Daily determinism & Endless eligibility verified across 4 modes × 3 tiers (2026-12-08 Starter: IPL=${todayStarterIds[0]}, T20=${todayStarterIds[1]}, India=${todayStarterIds[2]}, Intl=${todayStarterIds[3]})`,
  );

  // 8. Verified data accuracy checks (official Dec 2026 / IPL 2027 current teams & trades, zero unplayed leaks)
  const byId = new Map(ALL_PLAYERS.map((p) => [p.id, p]));
  assert(byId.get('hardik-pandya')?.iplTeam === 'PBKS', 'Hardik Pandya current IPL team must be PBKS (traded from MI)');
  assert(byId.get('hardik-pandya')?.iplTeams.includes('MI') === true, 'Hardik Pandya former teams must include MI');
  assert(byId.get('arshdeep-singh')?.iplTeam === 'MI', 'Arshdeep Singh current IPL team must be MI (traded from PBKS)');
  assert(byId.get('arshdeep-singh')?.iplTeams.includes('PBKS') === true, 'Arshdeep Singh former teams must include PBKS');
  assert(byId.get('rishabh-pant')?.iplTeam === 'DC', 'Rishabh Pant current IPL team must be DC (traded from LSG)');
  assert(byId.get('kuldeep-yadav')?.iplTeam === 'LSG', 'Kuldeep Yadav current IPL team must be LSG (traded from DC)');
  assert(byId.get('harshal-patel')?.iplTeam === 'GT', 'Harshal Patel current IPL team must be GT (traded from SRH)');
  assert(byId.get('mohammed-shami')?.iplTeam === 'RR', 'Mohammed Shami current IPL team must be RR (traded from LSG)');
  assert(byId.get('sam-curran')?.iplTeam === 'LSG', 'Sam Curran current IPL team must be LSG (traded from RR)');
  assert(byId.get('liam-livingstone')?.iplTeam === 'CSK', 'Liam Livingstone current IPL team must be CSK (traded from SRH)');
  assert(byId.get('tim-david')?.iplTeam === 'RCB', 'Tim David current IPL team must be RCB');
  assert(byId.get('kl-rahul')?.iplTeam === 'DC', 'KL Rahul current IPL team must be DC');
  assert(byId.get('jos-buttler')?.iplTeam === 'GT', 'Jos Buttler current IPL team must be GT');
  assert(byId.get('shreyas-iyer')?.iplTeam === 'PBKS', 'Shreyas Iyer current IPL team must be PBKS');
  assert(byId.get('brydon-carse')?.modes.includes('ipl') === false, 'Brydon Carse (0 IPL matches) must NOT be in IPL Mode');
  assert(byId.get('eoin-morgan')?.country === 'ENG', 'Eoin Morgan country must be ENG');
  assert(byId.get('ruturaj-gaikwad')?.role === 'Batsman', 'Ruturaj Gaikwad role must be Batsman');
  assert(byId.get('mithali-raj')?.modes.includes('t20') === true, 'Mithali Raj must be in T20 Mode');
  console.log('✅ 8. Verified cricket fact & official IPL 2027 roster accuracy checks passed');

  // 9. Independent stats, overall aggregation & legacy v1/v2 -> v3 migration
  const v3 = createInitialPersistedData();
  v3.statsByMode.ipl.dailyPlayed = 3;
  v3.statsByMode.ipl.dailyWon = 2;
  v3.statsByMode.ipl.totalWinGuesses = 7;
  v3.statsByMode.india.dailyPlayed = 2;
  v3.statsByMode.india.dailyWon = 2;
  v3.statsByMode.india.totalWinGuesses = 5;

  const overall = computeOverallStats(v3.statsByMode);
  assert(overall.dailyPlayed === 5 && overall.dailyWon === 4, 'Overall aggregation mismatch');
  assert(getAverageAttempts(overall) === '3.0', `Expected overall avg 3.0, got ${getAverageAttempts(overall)}`);
  assert(v3.statsByMode.t20.dailyPlayed === 0, 'T20 stats must remain independent');

  const legacyV1: LegacyPersistedGameDataV1 = {
    version: 1,
    difficulty: 'hard',
    daily: {easy: null, hard: null},
    stats: {
      dailyPlayed: 10,
      dailyWon: 8,
      currentDailyStreak: 4,
      maxDailyStreak: 6,
      lastDailyWinDate: '2026-12-07',
      guessDistribution: {'1': 1, '2': 2, '3': 3, '4': 1, '5': 1, '6': 0, '7': 0},
      endlessPlayed: 5,
      endlessWon: 4,
      endlessCurrentStreak: 2,
      endlessBestStreak: 3,
    },
  };
  const migrated = normalizePersistedData(legacyV1, ALL_PLAYERS, '2026-12-08');
  assert(migrated.version === 3, 'Migration must upgrade to v3');
  assert(migrated.difficulty === 'knower', 'Legacy hard difficulty must migrate to knower');
  assert(migrated.statsByMode.ipl.dailyWon === 8, 'Migration must preserve legacy stats');
  assert(migrated.statsByMode.international.dailyWon === 0, 'Other modes start clean on migration');
  console.log('✅ 9. Independent per-mode stats, overall aggregation & v1->v3 migration verified');

  console.log('\n🎉 ALL 4-MODE & 3-DIFFICULTY ACCEPTANCE TESTS PASSED 100%!');
}

runTests();
