/**
 * Cricket Wordle — Wikipedia-Verified 1,000-Player Dataset Builder & Fact Auditor
 *
 * Usage: npx tsx scripts/expand-and-verify.ts
 *
 * What it does:
 *  1. Discovers official cricketers from English Wikipedia's IPL franchise & Full-Member
 *     international (Test / ODI / T20I) categories.
 *  2. Batch-fetches English Wikipedia section-0 wikitext (`Infobox cricketer`) for all
 *     264 existing players + top ~1,200 new candidates.
 *  3. Cross-audits all 264 existing players against Wikipedia ground truth and emits
 *     `data/raw/verified-overrides.json` with any factual corrections (birthYear,
 *     deceasedYear, battingHand, role, iplTeams).
 *  4. Strictly verifies new candidates (requires explicit Wikipedia birthYear, battingHand,
 *     role, and Full-Member country) and selects the top 736 to reach EXACTLY 1,000
 *     verified cricketers, fetching clean 1-sentence Wikipedia factual bios.
 *  5. Writes `data/raw/verified-expansion.json` and `src/data/verification-report.json`.
 */

import fs from 'fs';
import path from 'path';
import type {
  BattingHand,
  CountryCode,
  Difficulty,
  IplTeamCode,
  PlayerRole,
} from '../src/types/cricket';
import {INDIA_STARS, type RawCricketer} from '../data/raw/india-stars';
import {INDIA_IPL_AND_LEGENDS} from '../data/raw/india-ipl-legends';
import {INTERNATIONAL_STARS} from '../data/raw/international';

const ROOT = process.cwd();
const OUT_EXPANSION = path.join(ROOT, 'data/raw/verified-expansion.json');
const OUT_OVERRIDES = path.join(ROOT, 'data/raw/verified-overrides.json');
const OUT_VERIFY_REPORT = path.join(ROOT, 'src/data/verification-report.json');

const TARGET_TOTAL = 1000;
const USER_AGENT = 'CricketWordleDataVerifier/2.0 (https://youtube.com; cricket-trivia-build)';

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

const COUNTRY_CATEGORIES: Array<{
  country: CountryCode;
  format: 't20i' | 'odi' | 'test';
  category: string;
}> = [
  // India
  {country: 'IND', format: 't20i', category: 'Category:India_Twenty20_International_cricketers'},
  {country: 'IND', format: 'odi', category: 'Category:India_One_Day_International_cricketers'},
  {country: 'IND', format: 'test', category: 'Category:India_Test_cricketers'},
  // Australia
  {country: 'AUS', format: 't20i', category: 'Category:Australia_Twenty20_International_cricketers'},
  {country: 'AUS', format: 'odi', category: 'Category:Australia_One_Day_International_cricketers'},
  {country: 'AUS', format: 'test', category: 'Category:Australia_Test_cricketers'},
  // England
  {country: 'ENG', format: 't20i', category: 'Category:England_Twenty20_International_cricketers'},
  {country: 'ENG', format: 'odi', category: 'Category:England_One_Day_International_cricketers'},
  {country: 'ENG', format: 'test', category: 'Category:England_Test_cricketers'},
  // South Africa
  {country: 'SA', format: 't20i', category: 'Category:South_Africa_Twenty20_International_cricketers'},
  {country: 'SA', format: 'odi', category: 'Category:South_Africa_One_Day_International_cricketers'},
  {country: 'SA', format: 'test', category: 'Category:South_Africa_Test_cricketers'},
  // New Zealand
  {country: 'NZ', format: 't20i', category: 'Category:New_Zealand_Twenty20_International_cricketers'},
  {country: 'NZ', format: 'odi', category: 'Category:New_Zealand_One_Day_International_cricketers'},
  {country: 'NZ', format: 'test', category: 'Category:New_Zealand_Test_cricketers'},
  // West Indies
  {country: 'WI', format: 't20i', category: 'Category:West_Indies_Twenty20_International_cricketers'},
  {country: 'WI', format: 'odi', category: 'Category:West_Indies_One_Day_International_cricketers'},
  {country: 'WI', format: 'test', category: 'Category:West_Indies_Test_cricketers'},
  // Pakistan
  {country: 'PAK', format: 't20i', category: 'Category:Pakistan_Twenty20_International_cricketers'},
  {country: 'PAK', format: 'odi', category: 'Category:Pakistan_One_Day_International_cricketers'},
  {country: 'PAK', format: 'test', category: 'Category:Pakistan_Test_cricketers'},
  // Sri Lanka
  {country: 'SL', format: 't20i', category: 'Category:Sri_Lanka_Twenty20_International_cricketers'},
  {country: 'SL', format: 'odi', category: 'Category:Sri_Lanka_One_Day_International_cricketers'},
  {country: 'SL', format: 'test', category: 'Category:Sri_Lanka_Test_cricketers'},
  // Bangladesh
  {country: 'BAN', format: 't20i', category: 'Category:Bangladesh_Twenty20_International_cricketers'},
  {country: 'BAN', format: 'odi', category: 'Category:Bangladesh_One_Day_International_cricketers'},
  {country: 'BAN', format: 'test', category: 'Category:Bangladesh_Test_cricketers'},
  // Afghanistan
  {country: 'AFG', format: 't20i', category: 'Category:Afghanistan_Twenty20_International_cricketers'},
  {country: 'AFG', format: 'odi', category: 'Category:Afghanistan_One_Day_International_cricketers'},
  {country: 'AFG', format: 'test', category: 'Category:Afghanistan_Test_cricketers'},
  // Zimbabwe
  {country: 'ZIM', format: 't20i', category: 'Category:Zimbabwe_Twenty20_International_cricketers'},
  {country: 'ZIM', format: 'odi', category: 'Category:Zimbabwe_One_Day_International_cricketers'},
  {country: 'ZIM', format: 'test', category: 'Category:Zimbabwe_Test_cricketers'},
  // Ireland
  {country: 'IRE', format: 't20i', category: 'Category:Ireland_Twenty20_International_cricketers'},
  {country: 'IRE', format: 'odi', category: 'Category:Ireland_One_Day_International_cricketers'},
  {country: 'IRE', format: 'test', category: 'Category:Ireland_Test_cricketers'},
];

const COUNTRY_NAME_MAP: Array<{pattern: RegExp; code: CountryCode}> = [
  {pattern: /\bindia\b/i, code: 'IND'},
  {pattern: /\baustralia\b/i, code: 'AUS'},
  {pattern: /\bengland\b/i, code: 'ENG'},
  {pattern: /\bsouth africa\b/i, code: 'SA'},
  {pattern: /\bnew zealand\b/i, code: 'NZ'},
  {pattern: /\bwest indies\b/i, code: 'WI'},
  {pattern: /\bpakistan\b/i, code: 'PAK'},
  {pattern: /\bsri lanka\b/i, code: 'SL'},
  {pattern: /\bbangladesh\b/i, code: 'BAN'},
  {pattern: /\bafghanistan\b/i, code: 'AFG'},
  {pattern: /\bzimbabwe\b/i, code: 'ZIM'},
  {pattern: /\bireland\b/i, code: 'IRE'},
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
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url.slice(0, 120)}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
      await sleep(400 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function fetchCategoryMembers(category: string, maxPages = 1200): Promise<string[]> {
  const titles: string[] = [];
  let cmcontinue: string | undefined;

  while (titles.length < maxPages) {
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

    const members = data.query?.categorymembers ?? [];
    for (const m of members) {
      if (
        !m.title.startsWith('List of ') &&
        !m.title.startsWith('Category:') &&
        !m.title.includes('cricketers') &&
        !m.title.includes('squad') &&
        !m.title.includes('season')
      ) {
        titles.push(m.title);
      }
    }

    cmcontinue = data.continue?.cmcontinue;
    if (!cmcontinue) break;
    await sleep(60);
  }

  return titles;
}

interface ParsedInfobox {
  wikiTitle: string;
  birthYear: number | null;
  deceasedYear: number | null;
  battingHand: BattingHand | null;
  role: PlayerRole | null;
  country: CountryCode | null;
  iplTeams: Array<{team: IplTeamCode; weight: number}>;
  hasCricketerInfobox: boolean;
  isFemale: boolean;
}

function extractField(wikitext: string, fieldName: string): string | null {
  const re = new RegExp(`^\\s*\\|\\s*${fieldName}\\s*=\\s*(.*)$`, 'im');
  const m = wikitext.match(re);
  if (!m) return null;
  return m[1].trim();
}

function parseYearFromDateField(raw: string | null): number | null {
  if (!raw) return null;
  // Prefer structured template: {{birth date and age|1988|11|5}} or {{death date and age|2022|3|4|1969|9|13}}
  const tplMatch = raw.match(/\{\{[^|{}]*(?:birth|death)[^|{}]*\|(?:df=\w+\||mf=\w+\|)*(\d{4})/i);
  if (tplMatch) {
    const yr = Number(tplMatch[1]);
    if (yr >= 1880 && yr <= 2026) return yr;
  }
  const plainMatch = raw.match(/\b(18\d{2}|19\d{2}|20[0-2]\d)\b/);
  if (plainMatch) {
    const yr = Number(plainMatch[1]);
    if (yr >= 1880 && yr <= 2026) return yr;
  }
  return null;
}

function parseBattingHand(raw: string | null): BattingHand | null {
  if (!raw) return null;
  const cleaned = raw.toLowerCase();
  if (cleaned.includes('left')) return 'Left';
  if (cleaned.includes('right')) return 'Right';
  return null;
}

function parseRole(roleRaw: string | null, bowlingRaw: string | null, wikitext: string): PlayerRole | null {
  const combined = (roleRaw ?? '').toLowerCase().replace(/\[\[|\]\]/g, '');
  if (combined) {
    if (combined.includes('wicket') || combined.includes('keeper')) return 'Wicketkeeper';
    if (combined.includes('all-round') || combined.includes('all round') || combined.includes('allround')) {
      return 'All-Rounder';
    }
    if (
      combined.includes('bowler') ||
      combined.includes('fast') ||
      combined.includes('medium') ||
      combined.includes('spin') ||
      combined.includes('pace') ||
      combined.includes('off-break') ||
      combined.includes('leg-break')
    ) {
      if (combined.includes('batsman') || combined.includes('batter')) return 'All-Rounder';
      return 'Bowler';
    }
    if (
      combined.includes('batsman') ||
      combined.includes('batter') ||
      combined.includes('opener') ||
      combined.includes('opening') ||
      combined.includes('top-order') ||
      combined.includes('middle-order') ||
      combined.includes('top order') ||
      combined.includes('middle order')
    ) {
      return 'Batsman';
    }
  }
  // Fallback: check lead text if infobox role field is omitted (some older Test cricketers)
  const leadText = wikitext.slice(wikitext.lastIndexOf('}}') + 2, wikitext.lastIndexOf('}}') + 500).toLowerCase();
  if (leadText.includes('wicket-keeper') || leadText.includes('wicketkeeper')) return 'Wicketkeeper';
  if (leadText.includes('all-rounder')) return 'All-Rounder';
  if (leadText.includes('bowler') && !leadText.includes('batsman') && !leadText.includes('batter')) {
    return 'Bowler';
  }
  if ((leadText.includes('batsman') || leadText.includes('batter')) && (!bowlingRaw || bowlingRaw.toLowerCase().includes('occasional'))) {
    return 'Batsman';
  }
  return null;
}

function parseCountryFromInfobox(wikitext: string): CountryCode | null {
  const countryRaw = extractField(wikitext, 'country') ?? extractField(wikitext, 'nationalteam1');
  if (!countryRaw) return null;
  for (const {pattern, code} of COUNTRY_NAME_MAP) {
    if (pattern.test(countryRaw)) return code;
  }
  return null;
}

function parseYearSpanWeight(yearRaw: string | null): number {
  if (!yearRaw) return 1;
  const years = yearRaw.match(/\b(20\d{2})\b/g)?.map(Number) ?? [];
  if (years.length === 0) return 1;
  if (yearRaw.includes('present') || /20\d{2}\s*[–-]\s*$/.test(yearRaw)) {
    return Math.max(1, 2026 - years[0]) + 0.5; // slight recency bias for current franchise
  }
  if (years.length >= 2) {
    return Math.max(1, years[years.length - 1] - years[0] + 1) + years[years.length - 1] / 10000;
  }
  return 1 + years[0] / 10000;
}

function parseIplClubs(wikitext: string): Array<{team: IplTeamCode; weight: number}> {
  const weights = new Map<IplTeamCode, number>();
  for (let i = 1; i <= 30; i++) {
    const club = extractField(wikitext, `club${i}`);
    if (!club) continue;
    for (const {pattern, code} of IPL_CLUB_MAP) {
      if (pattern.test(club)) {
        const yr = extractField(wikitext, `year${i}`);
        const w = parseYearSpanWeight(yr);
        weights.set(code, (weights.get(code) ?? 0) + w);
      }
    }
  }
  return Array.from(weights.entries())
    .map(([team, weight]) => ({team, weight}))
    .sort((a, b) => b.weight - a.weight);
}

function parseCricketerWikitext(wikiTitle: string, wikitext: string): ParsedInfobox {
  const hasCricketerInfobox = /infobox cricketer/i.test(wikitext);
  const isFemale =
    /women's (test|odi|t20|cricket|premier league)/i.test(wikitext) ||
    /female = yes/i.test(wikitext) ||
    /\| country\s*=.*women/i.test(wikitext);

  const birthYear = parseYearFromDateField(extractField(wikitext, 'birth_date'));
  const deceasedYear = parseYearFromDateField(extractField(wikitext, 'death_date'));
  const battingHand = parseBattingHand(extractField(wikitext, 'batting'));
  const role = parseRole(extractField(wikitext, 'role'), extractField(wikitext, 'bowling'), wikitext);
  const country = parseCountryFromInfobox(wikitext);
  const iplTeams = parseIplClubs(wikitext);

  return {
    wikiTitle,
    birthYear,
    deceasedYear,
    battingHand,
    role,
    country,
    iplTeams,
    hasCricketerInfobox,
    isFemale,
  };
}

async function batchFetchWikitext(titles: string[]): Promise<Map<string, {resolvedTitle: string; wikitext: string}>> {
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
        pages?: Array<{
          title: string;
          missing?: boolean;
          revisions?: Array<{content: string}>;
        }>;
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
      if (content) {
        result.set(original, {resolvedTitle: cur, wikitext: content});
      }
    }

    if ((i / batchSize) % 6 === 5) {
      process.stdout.write(`  ...fetched infoboxes for ${Math.min(i + batchSize, titles.length)}/${titles.length}\n`);
    }
    await sleep(60);
  }

  return result;
}

async function batchFetchExtracts(titles: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const batchSize = 20;

  for (let i = 0; i < titles.length; i += batchSize) {
    const batch = titles.slice(i, i + batchSize);
    const params = new URLSearchParams({
      action: 'query',
      titles: batch.join('|'),
      prop: 'extracts',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      redirects: '1',
      format: 'json',
      formatversion: '2',
    });

    const data = await fetchJsonWithRetry<{
      query?: {
        normalized?: Array<{from: string; to: string}>;
        redirects?: Array<{from: string; to: string}>;
        pages?: Array<{title: string; missing?: boolean; extract?: string}>;
      };
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);

    const normMap = new Map<string, string>();
    for (const n of data.query?.normalized ?? []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of data.query?.redirects ?? []) redirMap.set(r.from, r.to);

    const pageByTitle = new Map<string, string>();
    for (const p of data.query?.pages ?? []) {
      if (!p.missing && p.extract) {
        pageByTitle.set(p.title, p.extract);
      }
    }

    for (const original of batch) {
      let cur = normMap.get(original) ?? original;
      cur = redirMap.get(cur) ?? cur;
      const extract = pageByTitle.get(cur);
      if (extract) {
        result.set(original, extract);
      }
    }

    if ((i / batchSize) % 10 === 9) {
      process.stdout.write(`  ...fetched bios for ${Math.min(i + batchSize, titles.length)}/${titles.length}\n`);
    }
    await sleep(60);
  }

  return result;
}

function cleanFact(extract: string | undefined, name: string, country: CountryCode, role: PlayerRole, iplTeam: IplTeamCode): string {
  if (extract) {
    // Strip parenthetical birth dates/pronunciations from first sentence and normalize spaces
    let cleaned = extract
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .trim();

    // Split into sentences and keep 1–2 concise sentences under 185 chars
    const sentences = cleaned.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
    if (sentences.length > 0) {
      let pick = sentences[0];
      if (pick.length < 95 && sentences[1] && pick.length + sentences[1].length + 1 <= 190) {
        pick = `${pick} ${sentences[1]}`;
      }
      if (pick.length > 195) {
        pick = pick.slice(0, 192).replace(/\s+\S*$/, '') + '.';
      }
      if (pick.length >= 25) return pick;
    }
  }
  const teamPart = iplTeam !== 'None' ? ` and played in the IPL for ${iplTeam}` : '';
  return `${name} is a ${country} ${role.toLowerCase()}${teamPart}.`;
}

interface CandidateMeta {
  wikiTitle: string;
  displayName: string;
  slug: string;
  countries: Set<CountryCode>;
  formats: Set<'t20i' | 'odi' | 'test'>;
  iplCategoryTeams: Set<IplTeamCode>;
}

async function run() {
  const existingRaw: RawCricketer[] = [
    ...INDIA_STARS,
    ...INDIA_IPL_AND_LEGENDS,
    ...INTERNATIONAL_STARS,
  ];
  const existingBySlug = new Map<string, RawCricketer>();
  for (const p of existingRaw) {
    existingBySlug.set(p.id ? slugify(p.id) : slugify(p.name), p);
  }
  console.log(`Loaded ${existingBySlug.size} existing curated players.`);

  // 1. Discover official cricketers from Wikipedia categories
  console.log('\n1/5 Discovering official cricketers from Wikipedia IPL & International categories...');
  const candidates = new Map<string, CandidateMeta>();

  function ensureCandidate(title: string): CandidateMeta {
    let entry = candidates.get(title);
    if (!entry) {
      const displayName = cleanDisplayName(title);
      entry = {
        wikiTitle: title,
        displayName,
        slug: slugify(displayName),
        countries: new Set(),
        formats: new Set(),
        iplCategoryTeams: new Set(),
      };
      candidates.set(title, entry);
    }
    return entry;
  }

  for (const {team, category} of IPL_CATEGORIES) {
    const members = await fetchCategoryMembers(category, 800);
    for (const title of members) {
      ensureCandidate(title).iplCategoryTeams.add(team);
    }
  }

  for (const {country, format, category} of COUNTRY_CATEGORIES) {
    const members = await fetchCategoryMembers(category, 1000);
    for (const title of members) {
      const c = ensureCandidate(title);
      c.countries.add(country);
      c.formats.add(format);
    }
  }

  console.log(`Discovered ${candidates.size} unique Wikipedia cricketer pages.`);

  // Map existing players to their discovered Wikipedia title (if present in categories)
  const slugToDiscoveredTitle = new Map<string, string>();
  for (const c of candidates.values()) {
    const prev = slugToDiscoveredTitle.get(c.slug);
    if (!prev || c.iplCategoryTeams.size > 0 || c.formats.size > (candidates.get(prev)?.formats.size ?? 0)) {
      slugToDiscoveredTitle.set(c.slug, c.wikiTitle);
    }
  }

  // Known Wikipedia title overrides for existing players whose Wikipedia title differs slightly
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

  // 2. Audit ALL 264 existing players against Wikipedia Infoboxes
  console.log('\n2/5 Cross-verifying all 264 existing players against Wikipedia Infobox cricketer...');
  const existingTitlePairs: Array<{slug: string; raw: RawCricketer; wikiTitle: string}> = [];
  for (const [slug, raw] of existingBySlug.entries()) {
    const wikiTitle = KNOWN_WIKI_TITLES[slug] ?? slugToDiscoveredTitle.get(slug) ?? raw.name;
    existingTitlePairs.push({slug, raw, wikiTitle});
  }

  const existingWikiMap = await batchFetchWikitext(existingTitlePairs.map((p) => p.wikiTitle));

  const overrides: Record<
    string,
    Partial<Pick<RawCricketer, 'birthYear' | 'deceasedYear' | 'battingHand' | 'role' | 'country' | 'iplTeam' | 'iplTeams'>>
  > = {};
  const existingCorrections: Array<{player: string; field: string; before: unknown; after: unknown}> = [];
  let existingVerifiedCount = 0;
  const existingUnmatched: string[] = [];

  for (const {slug, raw, wikiTitle} of existingTitlePairs) {
    const fetched = existingWikiMap.get(wikiTitle);
    if (!fetched) {
      existingUnmatched.push(raw.name);
      continue;
    }
    const parsed = parseCricketerWikitext(fetched.resolvedTitle, fetched.wikitext);
    if (!parsed.hasCricketerInfobox) {
      existingUnmatched.push(raw.name);
      continue;
    }
    existingVerifiedCount++;

    const patch: (typeof overrides)[string] = {};

    if (parsed.birthYear && parsed.birthYear !== raw.birthYear) {
      patch.birthYear = parsed.birthYear;
      existingCorrections.push({
        player: raw.name,
        field: 'birthYear',
        before: raw.birthYear,
        after: parsed.birthYear,
      });
    }

    if (parsed.deceasedYear && parsed.deceasedYear !== raw.deceasedYear) {
      patch.deceasedYear = parsed.deceasedYear;
      existingCorrections.push({
        player: raw.name,
        field: 'deceasedYear',
        before: raw.deceasedYear ?? null,
        after: parsed.deceasedYear,
      });
    }

    if (parsed.battingHand && parsed.battingHand !== raw.battingHand) {
      patch.battingHand = parsed.battingHand;
      existingCorrections.push({
        player: raw.name,
        field: 'battingHand',
        before: raw.battingHand,
        after: parsed.battingHand,
      });
    }

    // Merge verified IPL teams from both Wikipedia infobox AND franchise categories
    const catEntry = candidates.get(wikiTitle) ?? candidates.get(fetched.resolvedTitle);
    const verifiedIplSet = new Set<IplTeamCode>(raw.iplTeams.filter((t) => t !== 'None'));
    if (raw.iplTeam !== 'None') verifiedIplSet.add(raw.iplTeam);
    for (const t of parsed.iplTeams) verifiedIplSet.add(t.team);
    for (const t of catEntry?.iplCategoryTeams ?? []) verifiedIplSet.add(t);

    if (verifiedIplSet.size > 0) {
      const mergedArr = Array.from(verifiedIplSet);
      const prevArr = raw.iplTeams.filter((t) => t !== 'None');
      if (mergedArr.length > prevArr.length) {
        patch.iplTeams = mergedArr;
        if (raw.iplTeam === 'None') {
          patch.iplTeam = parsed.iplTeams[0]?.team ?? mergedArr[0];
        }
        existingCorrections.push({
          player: raw.name,
          field: 'iplTeams',
          before: raw.iplTeams,
          after: mergedArr,
        });
      }
    }

    if (Object.keys(patch).length > 0) {
      overrides[slug] = patch;
    }
  }

  console.log(
    `Verified ${existingVerifiedCount}/${existingTitlePairs.length} existing players against Wikipedia (${existingCorrections.length} field corrections found).`,
  );

  // 3. Score and select candidate pool for new players
  const needed = TARGET_TOTAL - existingBySlug.size;
  console.log(`\n3/5 Ranking candidates to select ${needed} verified new cricketers...`);

  const scoredCandidates = Array.from(candidates.values())
    .filter((c) => !existingBySlug.has(c.slug))
    .filter((c) => c.displayName.length >= 4 && c.displayName.length <= 36)
    .filter((c) => !/\d/.test(c.displayName))
    .map((c) => {
      let score = 0;
      if (c.iplCategoryTeams.size > 0) score += 50 + c.iplCategoryTeams.size * 12;
      if (c.countries.has('IND')) score += 42;
      if (c.formats.has('t20i')) score += 24;
      if (c.formats.has('odi')) score += 22;
      if (c.formats.has('test')) score += 16;
      if (c.formats.size === 3) score += 25;
      else if (c.formats.size === 2) score += 12;
      // Slight boost for major cricket nations with large IPL/global fanbases
      if (c.countries.has('AUS') || c.countries.has('ENG') || c.countries.has('SA') || c.countries.has('NZ') || c.countries.has('WI') || c.countries.has('PAK') || c.countries.has('SL')) {
        score += 8;
      }
      return {c, score};
    })
    .sort((a, b) => b.score - a.score || a.c.displayName.localeCompare(b.c.displayName));

  // Deduplicate by slug before fetching (keep highest-scored candidate per display name)
  const dedupedCandidates: CandidateMeta[] = [];
  const seenCandidateSlugs = new Set<string>(existingBySlug.keys());
  for (const {c} of scoredCandidates) {
    if (seenCandidateSlugs.has(c.slug)) continue;
    seenCandidateSlugs.add(c.slug);
    dedupedCandidates.push(c);
    if (dedupedCandidates.length >= 1350) break;
  }

  console.log(`Fetching Wikipedia infoboxes for top ${dedupedCandidates.length} new candidates...`);
  const newWikiMap = await batchFetchWikitext(dedupedCandidates.map((c) => c.wikiTitle));

  interface VerifiedNewPlayer {
    raw: Omit<RawCricketer, 'fact'>;
    wikiTitle: string;
    formatsCount: number;
    iplCount: number;
    score: number;
  }

  const verifiedNew: VerifiedNewPlayer[] = [];
  let rejectedMissingFields = 0;
  let rejectedFemaleOrNonPlayer = 0;

  for (const c of dedupedCandidates) {
    const fetched = newWikiMap.get(c.wikiTitle);
    if (!fetched) continue;

    const parsed = parseCricketerWikitext(fetched.resolvedTitle, fetched.wikitext);
    if (!parsed.hasCricketerInfobox || parsed.isFemale) {
      rejectedFemaleOrNonPlayer++;
      continue;
    }

    // Determine authoritative country
    let country: CountryCode | null = parsed.country;
    if (!country && c.countries.size === 1) {
      country = Array.from(c.countries)[0];
    } else if (!country && c.countries.has('IND')) {
      country = 'IND';
    } else if (!country && c.countries.size > 0) {
      country = Array.from(c.countries)[0];
    } else if (!country && c.iplCategoryTeams.size > 0) {
      // Uncapped Indian domestic IPL player: verify "Indian cricketer" in wikitext
      if (/\bindian\b.*\bcricketer\b/i.test(fetched.wikitext.slice(0, 1200)) || /short description\|indian cricketer/i.test(fetched.wikitext)) {
        country = 'IND';
      }
    }

    // Strict verification gate: ALL core attributes must be explicitly verified from Wikipedia!
    if (
      !country ||
      !parsed.birthYear ||
      parsed.birthYear < 1920 ||
      parsed.birthYear > 2008 ||
      !parsed.battingHand ||
      !parsed.role
    ) {
      rejectedMissingFields++;
      continue;
    }

    // Merge IPL teams from Infobox + Categories
    const iplSet = new Set<IplTeamCode>();
    for (const item of parsed.iplTeams) iplSet.add(item.team);
    for (const t of c.iplCategoryTeams) iplSet.add(t);

    let iplTeam: IplTeamCode = 'None';
    let iplTeams: IplTeamCode[] = ['None'];
    if (iplSet.size > 0) {
      iplTeam = parsed.iplTeams[0]?.team ?? Array.from(iplSet)[0];
      iplTeams = Array.from(iplSet);
    }

    // Modern & notable priority ranking
    let score = 0;
    if (iplSet.size > 0) score += 60 + iplSet.size * 10;
    if (country === 'IND') score += 45;
    if (c.formats.size === 3) score += 35;
    else if (c.formats.size === 2) score += 20;
    else if (c.formats.size === 1) score += 10;
    if (parsed.birthYear >= 1980) score += 18;
    else if (parsed.birthYear >= 1965) score += 10;

    const difficulty: Difficulty =
      (country === 'IND' && iplSet.size >= 1 && c.formats.size >= 2 && parsed.birthYear >= 1985) ||
      (iplSet.size >= 2 && c.formats.size === 3 && parsed.birthYear >= 1982)
        ? 'mid'
        : 'knower';

    verifiedNew.push({
      wikiTitle: fetched.resolvedTitle,
      formatsCount: c.formats.size,
      iplCount: iplSet.size,
      score,
      raw: {
        id: c.slug,
        name: c.displayName,
        aliases: [],
        country,
        iplTeam,
        iplTeams,
        role: parsed.role,
        battingHand: parsed.battingHand,
        birthYear: parsed.birthYear,
        ...(parsed.deceasedYear ? {deceasedYear: parsed.deceasedYear} : {}),
        difficulty,
      },
    });
  }

  console.log(
    `Strictly verified ${verifiedNew.length} new cricketers (rejected ${rejectedMissingFields} missing fields, ${rejectedFemaleOrNonPlayer} non-matching).`,
  );

  if (verifiedNew.length < needed) {
    throw new Error(
      `Only found ${verifiedNew.length} strictly verified new cricketers, needed ${needed}. Increase candidate fetch limit.`,
    );
  }

  // Sort by quality/notability score and take exact count needed to reach 1,000
  verifiedNew.sort((a, b) => b.score - a.score || a.raw.name.localeCompare(b.raw.name));
  const selected = verifiedNew.slice(0, needed);

  // 4. Fetch clean factual lead bios for the 736 selected players
  console.log(`\n4/5 Fetching verified 1-sentence Wikipedia bios for ${selected.length} new players...`);
  const extractMap = await batchFetchExtracts(selected.map((s) => s.wikiTitle));

  const expansionRecords: RawCricketer[] = selected.map((s) => ({
    ...s.raw,
    fact: cleanFact(
      extractMap.get(s.wikiTitle),
      s.raw.name,
      s.raw.country,
      s.raw.role,
      s.raw.iplTeam,
    ),
  }));

  // 5. Write verified outputs & audit report
  console.log('\n5/5 Writing verified expansion, overrides, and audit report...');
  fs.writeFileSync(OUT_OVERRIDES, JSON.stringify(overrides, null, 2), 'utf8');
  fs.writeFileSync(OUT_EXPANSION, JSON.stringify(expansionRecords, null, 2), 'utf8');

  const verifyReport = {
    verifiedAt: new Date().toISOString(),
    source: 'English Wikipedia Infobox cricketer + official IPL & Full-Member categories',
    existingTotal: existingBySlug.size,
    existingMatchedOnWikipedia: existingVerifiedCount,
    existingUnmatched,
    existingFieldCorrectionsCount: existingCorrections.length,
    existingFieldCorrections: existingCorrections,
    newlyAddedVerifiedCount: expansionRecords.length,
    grandTotal: existingBySlug.size + expansionRecords.length,
  };
  fs.writeFileSync(OUT_VERIFY_REPORT, JSON.stringify(verifyReport, null, 2), 'utf8');

  console.log(
    `\n✅ Complete! ${existingBySlug.size} existing (${existingCorrections.length} stat corrections applied) + ${expansionRecords.length} newly Wikipedia-verified = ${existingBySlug.size + expansionRecords.length} total cricketers.`,
  );
  if (existingUnmatched.length > 0) {
    console.log(`ℹ️  Existing players not auto-matched by exact title (${existingUnmatched.length}): ${existingUnmatched.join(', ')}`);
  }
}

run().catch((err) => {
  console.error('❌ Expansion/verification failed:', err);
  process.exit(1);
});
