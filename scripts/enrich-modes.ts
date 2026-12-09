/**
 * Cricket Wordle — Strict 4-Mode Eligibility & Career Metadata Enricher
 *
 * Usage: npx tsx scripts/enrich-modes.ts
 *
 * Verifies against English Wikipedia Infobox cricketer + official IPL categories for ALL 1,000 players:
 *  - `ipl`: strictly true ONLY if player actually played in IPL (years 2008–2026, never auction-only/future-only)
 *  - `t20`: strictly true ONLY if player played recognised T20 / T20I cricket (never pre-T20 era retirees)
 *  - `india`: strictly true ONLY if country === 'IND'
 *  - `international`: strictly true ONLY if country !== 'IND'
 *  - `bowlingStyle`: clean short bowling style from Infobox
 *  - `leagues`: recognised T20 leagues played (IPL, BBL, PSL, CPL, SA20, BPL, LPL, MLC, ILT20, Hundred, Blast)
 */

import fs from 'fs';
import path from 'path';
import type {Cricketer, CricketModeId, IplTeamCode} from '../src/types/cricket';

const ROOT = process.cwd();
const PLAYERS_PATH = path.join(ROOT, 'src/data/players.generated.json');
const OUT_MODE_META = path.join(ROOT, 'data/raw/mode-metadata.json');

const USER_AGENT = 'CricketWordleModeVerifier/2.0 (https://youtube.com; cricket-trivia-build)';

export interface PlayerModeMetadata {
  modes: CricketModeId[];
  bowlingStyle?: string;
  leagues: string[];
  verifiedIplTeams?: IplTeamCode[];
  verifiedPrimaryIplTeam?: IplTeamCode;
}

const KNOWN_WIKI_TITLES: Record<string, string> = {
  'ms-dhoni': 'MS Dhoni',
  'kl-rahul': 'KL Rahul',
  'ab-de-villiers': 'AB de Villiers',
  'suryakumar-yadav': 'Suryakumar Yadav',
  'mohammed-shami': 'Mohammed Shami',
  'mohammed-siraj': 'Mohammed Siraj',
  'varun-chakravarthy': 'Varun Chakravarthy',
  't-natarajan': 'T. Natarajan',
  'r-ashwin': 'Ravichandran Ashwin',
  'ravichandran-ashwin': 'Ravichandran Ashwin',
  'ck-nayudu': 'C. K. Nayudu',
  'lala-amarnath': 'Lala Amarnath',
  'vvs-laxman': 'VVS Laxman',
  'rp-singh': 'R. P. Singh',
  'dk-karthik': 'Dinesh Karthik',
  'm-muralitharan': 'Muttiah Muralitharan',
  'muttiah-muralitharan': 'Muttiah Muralitharan',
  'faf-du-plessis': 'Faf du Plessis',
  'quinton-de-kock': 'Quinton de Kock',
  'rassie-van-der-dussen': 'Rassie van der Dussen',
  'jp-duminy': 'JP Duminy',
  'bj-watling': 'BJ Watling',
  'k-srikkanth': 'Krishnamachari Srikkanth',
  'krishnamachari-srikkanth': 'Krishnamachari Srikkanth',
};

const IPL_CATEGORIES: Array<{team: IplTeamCode; category: string}> = [
  {team: 'CSK', category: 'Category:Chennai_Super_Kings_cricketers'},
  {team: 'MI', category: 'Category:Mumbai_Indians_cricketers'},
  {team: 'RCB', category: 'Category:Royal_Challengers_Bengaluru_cricketers'},
  {team: 'RCB', category: 'Category:Royal_Challengers_Bangalore_cricketers'},
  {team: 'KKR', category: 'Category:Kolkata_Knight_Riders_cricketers'},
  {team: 'SRH', category: 'Category:Sunrisers_Hyderabad_cricketers'},
  {team: 'RR', category: 'Category:Rajasthan_Royals_cricketers'},
  {team: 'DC', category: 'Category:Delhi_Capitals_cricketers'},
  {team: 'DC', category: 'Category:Delhi_Daredevils_cricketers'},
  {team: 'PBKS', category: 'Category:Punjab_Kings_cricketers'},
  {team: 'PBKS', category: 'Category:Kings_XI_Punjab_cricketers'},
  {team: 'GT', category: 'Category:Gujarat_Titans_cricketers'},
  {team: 'LSG', category: 'Category:Lucknow_Super_Giants_cricketers'},
];

// Defunct IPL franchises also count toward genuine IPL appearances
const DEFUNCT_IPL_CATEGORIES = [
  'Category:Deccan_Chargers_cricketers',
  'Category:Pune_Warriors_India_cricketers',
  'Category:Rising_Pune_Supergiant_cricketers',
  'Category:Gujarat_Lions_cricketers',
  'Category:Kochi_Tuskers_Kerala_cricketers',
];

const IPL_CLUB_MAP: Array<{pattern: RegExp; code: IplTeamCode}> = [
  {pattern: /chennai super kings/i, code: 'CSK'},
  {pattern: /mumbai indians/i, code: 'MI'},
  {pattern: /royal challengers bangalore|royal challengers bengaluru/i, code: 'RCB'},
  {pattern: /kolkata knight riders/i, code: 'KKR'},
  {pattern: /sunrisers hyderabad/i, code: 'SRH'},
  {pattern: /rajasthan royals/i, code: 'RR'},
  {pattern: /delhi capitals|delhi daredevils/i, code: 'DC'},
  {pattern: /punjab kings|kings xi punjab/i, code: 'PBKS'},
  {pattern: /gujarat titans/i, code: 'GT'},
  {pattern: /lucknow super giants/i, code: 'LSG'},
];

const GLOBAL_LEAGUE_PATTERNS: Array<{league: string; pattern: RegExp}> = [
  {
    league: 'BBL',
    pattern:
      /adelaide strikers|brisbane heat|hobart hurricanes|melbourne renegades|melbourne stars|perth scorchers|sydney sixers|sydney thunder/i,
  },
  {
    league: 'PSL',
    pattern:
      /islamabad united|karachi kings|lahore qalandars|multan sultans|peshawar zalmi|quetta gladiators/i,
  },
  {
    league: 'CPL',
    pattern:
      /barbados royals|barbados tridents|guyana amazon warriors|jamaica tallawahs|st kitts|saint kitts|st lucia|saint lucia|trinbago knight riders|trinidad and tobago red steel|antigua/i,
  },
  {
    league: 'SA20',
    pattern:
      /durban's super giants|joburg super kings|mi cape town|paarl royals|pretoria capitals|sunrisers eastern cape/i,
  },
  {
    league: 'Hundred',
    pattern:
      /birmingham phoenix|london spirit|manchester originals|northern superchargers|oval invincibles|southern brave|trent rockets|welsh fire/i,
  },
  {
    league: 'BPL',
    pattern:
      /comilla victorians|dhaka dynamites|dhaka platoons|fortune barishal|khulna tigers|rangpur riders|sylhet strikers|chattogram challengers|chittagong vikings/i,
  },
  {
    league: 'LPL',
    pattern:
      /colombo stars|colombo strikers|dambulla aura|dambulla giants|galle gladiators|galle titans|jaffna kings|jaffna stallions|kandy falcons|b-love kandy/i,
  },
  {
    league: 'ILT20',
    pattern:
      /abu dhabi knight riders|desert vipers|dubai capitals|gulf giants|mi emirates|sharjah warriors/i,
  },
  {
    league: 'MLC',
    pattern:
      /los angeles knight riders|mi new york|san francisco unicorns|seattle orcas|texas super kings|washington freedom/i,
  },
];

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function cleanDisplayName(wikiTitle: string): string {
  return wikiTitle.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJsonWithRetry<T>(url: string, retries = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': USER_AGENT}});
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
      await sleep(350 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function fetchCategoryMembers(category: string): Promise<string[]> {
  const titles: string[] = [];
  let cmcontinue: string | undefined;

  while (true) {
    const params = new URLSearchParams({
      action: 'query',
      list: 'categorymembers',
      cmtitle: category,
      cmlimit: '500',
      cmtype: 'page',
      format: 'json',
      formatversion: '2',
    });
    if (cmcontinue) params.set('cmcontinue', cmcontinue);

    const data = await fetchJsonWithRetry<{
      continue?: {cmcontinue?: string};
      query?: {categorymembers?: Array<{title: string}>};
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);

    for (const m of data.query?.categorymembers ?? []) {
      if (!m.title.startsWith('List of ') && !m.title.includes('cricketers')) {
        titles.push(m.title);
      }
    }
    cmcontinue = data.continue?.cmcontinue;
    if (!cmcontinue) break;
    await sleep(50);
  }
  return titles;
}

function extractField(wikitext: string, fieldName: string): string | null {
  const re = new RegExp(`^\\s*\\|\\s*${fieldName}\\s*=\\s*(.*)$`, 'im');
  const m = wikitext.match(re);
  return m ? m[1].trim() : null;
}

function cleanBowlingStyle(raw: string | null): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/,\s*.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || /^none$|^n\/a$|^-$|^unknown$/i.test(cleaned)) return undefined;
  if (cleaned.length > 34) cleaned = cleaned.slice(0, 34).trim();
  return cleaned;
}

function hasPlayedInSeasonUpTo2026(yearRaw: string | null): boolean {
  if (!yearRaw) return true;
  const years = yearRaw.match(/\b(20\d{2})\b/g)?.map(Number) ?? [];
  if (years.length === 0) return true;
  // Reject future-only signings (e.g. 2027-present before 2027 season is played)
  return years.some((y) => y >= 2008 && y <= 2026);
}

function hasRecognisedT20Stats(wikitext: string): boolean {
  // Check Infobox columns (column1..column4) for T20 or T20I with matches > 0
  for (let i = 1; i <= 4; i++) {
    const col = extractField(wikitext, `column${i}`);
    if (col && /\bT20I?\b/i.test(col)) {
      const matches = extractField(wikitext, `matches${i}`);
      const num = matches ? Number(matches.replace(/[^0-9]/g, '')) : 0;
      if (num > 0) return true;
    }
  }
  // Also check explicit T20I / T20 debut year fields
  if (extractField(wikitext, 't20idebutyear') || extractField(wikitext, 'T20Idebutyear')) {
    return true;
  }
  return false;
}

async function batchFetchWikitext(
  titles: string[],
): Promise<Map<string, {resolvedTitle: string; wikitext: string}>> {
  const result = new Map<string, {resolvedTitle: string; wikitext: string}>();
  const batchSize = 50;

  for (let i = 0; i < titles.length; i += batchSize) {
    const batch = titles.slice(i, i + batchSize);
    const params = new URLSearchParams({
      action: 'query',
      titles: batch.join('|'),
      prop: 'revisions',
      rvprop: 'content',
      rvsection: '0',
      redirects: '1',
      format: 'json',
      formatversion: '2',
    });

    const data = await fetchJsonWithRetry<{
      query?: {
        normalized?: Array<{from: string; to: string}>;
        redirects?: Array<{from: string; to: string}>;
        pages?: Array<{title: string; missing?: boolean; revisions?: Array<{content: string}>}>;
      };
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);

    const normMap = new Map<string, string>();
    for (const n of data.query?.normalized ?? []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of data.query?.redirects ?? []) redirMap.set(r.from, r.to);

    const pageByTitle = new Map<string, string>();
    for (const p of data.query?.pages ?? []) {
      if (!p.missing && p.revisions?.[0]?.content) {
        pageByTitle.set(p.title, p.revisions[0].content);
      }
    }

    for (const original of batch) {
      let cur = normMap.get(original) ?? original;
      cur = redirMap.get(cur) ?? cur;
      const content = pageByTitle.get(cur);
      if (content) result.set(original, {resolvedTitle: cur, wikitext: content});
    }

    if ((i / batchSize) % 5 === 4) {
      process.stdout.write(`  ...verified ${Math.min(i + batchSize, titles.length)}/${titles.length}\n`);
    }
    await sleep(55);
  }

  return result;
}

async function run() {
  const players = JSON.parse(fs.readFileSync(PLAYERS_PATH, 'utf8')) as Cricketer[];
  console.log(`Loaded ${players.length} players for strict 4-mode eligibility verification.`);

  // 1. Fetch official IPL appearance categories (Wikipedia IPL categories list players who actually appeared for each franchise)
  console.log('\n1/3 Fetching official Wikipedia IPL appearance categories...');
  const slugToIplCatTeams = new Map<string, Set<IplTeamCode>>();
  const slugInDefunctIpl = new Set<string>();
  const slugToWikiTitle = new Map<string, string>();

  for (const {team, category} of IPL_CATEGORIES) {
    const members = await fetchCategoryMembers(category);
    for (const title of members) {
      const slug = slugify(cleanDisplayName(title));
      const set = slugToIplCatTeams.get(slug) ?? new Set<IplTeamCode>();
      set.add(team);
      slugToIplCatTeams.set(slug, set);
      if (!slugToWikiTitle.has(slug)) slugToWikiTitle.set(slug, title);
    }
  }
  for (const category of DEFUNCT_IPL_CATEGORIES) {
    const members = await fetchCategoryMembers(category);
    for (const title of members) {
      const slug = slugify(cleanDisplayName(title));
      slugInDefunctIpl.add(slug);
      if (!slugToWikiTitle.has(slug)) slugToWikiTitle.set(slug, title);
    }
  }

  // Also grab disambiguated titles for international categories so every player maps to their exact page
  const intlQuickCats = [
    'Category:India_One_Day_International_cricketers',
    'Category:India_Test_cricketers',
    'Category:Australia_One_Day_International_cricketers',
    'Category:England_One_Day_International_cricketers',
    'Category:South_Africa_One_Day_International_cricketers',
    'Category:New_Zealand_One_Day_International_cricketers',
    'Category:West_Indies_One_Day_International_cricketers',
    'Category:Pakistan_One_Day_International_cricketers',
    'Category:Sri_Lanka_One_Day_International_cricketers',
    'Category:Bangladesh_One_Day_International_cricketers',
    'Category:Afghanistan_One_Day_International_cricketers',
    'Category:Zimbabwe_One_Day_International_cricketers',
    'Category:Ireland_One_Day_International_cricketers',
  ];
  for (const cat of intlQuickCats) {
    const members = await fetchCategoryMembers(cat);
    for (const title of members) {
      const slug = slugify(cleanDisplayName(title));
      if (!slugToWikiTitle.has(slug)) slugToWikiTitle.set(slug, title);
    }
  }

  // 2. Batch-fetch Wikipedia Infoboxes for all 1,000 players
  console.log('\n2/3 Batch-verifying T20 stats, IPL appearances, bowling styles & leagues for all 1,000 players...');
  const titleForPlayer = new Map<string, string>();
  for (const p of players) {
    titleForPlayer.set(p.id, KNOWN_WIKI_TITLES[p.id] ?? slugToWikiTitle.get(p.id) ?? p.name);
  }

  const wikiMap = await batchFetchWikitext(Array.from(titleForPlayer.values()));

  // Second pass for any player whose clean title didn't resolve (try "<Name> (cricketer)")
  const missingPlayers = players.filter((p) => !wikiMap.has(titleForPlayer.get(p.id)!));
  if (missingPlayers.length > 0) {
    const fallbackTitles = missingPlayers.map((p) => `${p.name} (cricketer)`);
    const fallbackMap = await batchFetchWikitext(fallbackTitles);
    for (const p of missingPlayers) {
      const fb = fallbackMap.get(`${p.name} (cricketer)`);
      if (fb) {
        const key = `${p.name} (cricketer)`;
        titleForPlayer.set(p.id, key);
        wikiMap.set(key, fb);
      }
    }
  }

  // 3. Classify strict eligibility for all 4 modes
  console.log('\n3/3 Computing strict eligibility tags for all 1,000 players...');
  const metadataById: Record<string, PlayerModeMetadata> = {};
  const counts: Record<CricketModeId, number> = {ipl: 0, t20: 0, india: 0, international: 0};
  let strippedNonAppearanceIpl = 0;
  let wikiMatched = 0;

  for (const p of players) {
    const fetched = wikiMap.get(titleForPlayer.get(p.id)!);
    const wikitext = fetched?.wikitext ?? '';
    if (wikitext) wikiMatched++;

    const catTeams = slugToIplCatTeams.get(p.id) ?? new Set<IplTeamCode>();
    const inDefunctIpl = slugInDefunctIpl.has(p.id);

    // Parse verified played IPL clubs (strictly years <= 2026) and global T20 leagues from Infobox
    const playedIplFromInfobox = new Set<IplTeamCode>();
    const leaguesSet = new Set<string>();

    if (wikitext) {
      for (let i = 1; i <= 30; i++) {
        const club = extractField(wikitext, `club${i}`);
        if (!club) continue;
        const yr = extractField(wikitext, `year${i}`);

        for (const {pattern, code} of IPL_CLUB_MAP) {
          if (pattern.test(club) && hasPlayedInSeasonUpTo2026(yr)) {
            playedIplFromInfobox.add(code);
          }
        }
        for (const {league, pattern} of GLOBAL_LEAGUE_PATTERNS) {
          if (pattern.test(club)) {
            leaguesSet.add(league);
          }
        }
      }
    }

    const hasT20Stats = wikitext ? hasRecognisedT20Stats(wikitext) : false;

    // Strict IPL eligibility:
    // Must appear in official Wikipedia IPL franchise appearance category (active or defunct)
    // AND have recognised T20 stats (proving actual match participation, not just unused auction pick!)
    // AND must have been born >= 1968 (IPL started 2008)
    const verifiedPlayedIpl =
      p.birthYear >= 1968 &&
      (catTeams.size > 0 || inDefunctIpl) &&
      (hasT20Stats || playedIplFromInfobox.size > 0);

    // Clean IPL team list: keep only franchises actually appeared for (remove future-only 2027 entries!)
    let verifiedIplTeams: IplTeamCode[] | undefined;
    let verifiedPrimaryIplTeam: IplTeamCode | undefined;

    if (verifiedPlayedIpl) {
      leaguesSet.add('IPL');
      // Combine official IPL appearance category teams + played (<=2026) infobox teams
      const cleanSet = new Set<IplTeamCode>();
      for (const t of catTeams) cleanSet.add(t);
      for (const t of playedIplFromInfobox) {
        // Only trust infobox team if also in category OR already on player's historical record (<=2026)
        if (catTeams.has(t) || p.iplTeams.includes(t)) {
          cleanSet.add(t);
        }
      }
      if (cleanSet.size > 0) {
        verifiedIplTeams = Array.from(cleanSet);
        verifiedPrimaryIplTeam = cleanSet.has(p.iplTeam) ? p.iplTeam : verifiedIplTeams[0];
      }
    } else if (p.iplTeam !== 'None') {
      // Player had an IPL tag (e.g. bought in auction / unused squad) but did NOT play an IPL match!
      strippedNonAppearanceIpl++;
      verifiedIplTeams = ['None'];
      verifiedPrimaryIplTeam = 'None';
    }

    // Strict T20 eligibility:
    // Played recognised T20 / T20I matches OR played in IPL / any recognised global T20 league
    const isT20Eligible =
      p.birthYear >= 1965 && (hasT20Stats || verifiedPlayedIpl || leaguesSet.size > 0);

    // Strict India vs International separation (mutually exclusive!)
    const isIndia = p.country === 'IND';
    const isInternational = p.country !== 'IND';

    const modes: CricketModeId[] = [];
    if (verifiedPlayedIpl && verifiedPrimaryIplTeam && verifiedPrimaryIplTeam !== 'None') {
      modes.push('ipl');
    }
    if (isT20Eligible) modes.push('t20');
    if (isIndia) modes.push('india');
    if (isInternational) modes.push('international');

    for (const m of modes) counts[m]++;

    const bowlingStyle = cleanBowlingStyle(extractField(wikitext, 'bowling'));

    metadataById[p.id] = {
      modes,
      ...(bowlingStyle ? {bowlingStyle} : {}),
      leagues: Array.from(leaguesSet),
      ...(verifiedIplTeams ? {verifiedIplTeams} : {}),
      ...(verifiedPrimaryIplTeam ? {verifiedPrimaryIplTeam} : {}),
    };
  }

  fs.writeFileSync(OUT_MODE_META, JSON.stringify(metadataById, null, 2), 'utf8');

  console.log('\n=== STRICT 4-MODE ELIGIBILITY SUMMARY ===');
  console.log(`Wikipedia Infoboxes verified: ${wikiMatched}/${players.length}`);
  console.log(`IPL Mode eligible:            ${counts.ipl} (stripped ${strippedNonAppearanceIpl} non-appearance/unused squad tags)`);
  console.log(`T20 Mode eligible:            ${counts.t20}`);
  console.log(`India Mode eligible:          ${counts.india}`);
  console.log(`International Mode eligible:  ${counts.international}`);
  console.log(`✅ Wrote ${OUT_MODE_META}`);
}

run().catch((err) => {
  console.error('❌ Mode enrichment failed:', err);
  process.exit(1);
});
