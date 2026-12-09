/**
 * Cricket Wordle — Cricketer Data Pipeline & Wikimedia Commons Asset Collector
 *
 * Usage:
 *   npm run data:build
 *   npm run data:fetch-photos
 *   npx tsx scripts/pipeline.ts --merge-csv ./path/to/extra-players.csv
 *   npx tsx scripts/pipeline.ts --fetch-photos --limit 50
 *
 * Responsibilities:
 *  1. Merge modular raw player catalogs + optional CSV expansions.
 *  2. Normalize IDs, IPL franchise history, and aliases.
 *  3. Validate schema integrity, duplicate names, and ambiguous aliases.
 *  4. (Optional --fetch-photos) Fetch ONLY CC-BY / CC-BY-SA / CC0 / Public Domain
 *     thumbnails from Wikimedia Commons with strict attribution manifests.
 *  5. Emit compact src/data/players.generated.json + src/data/pipeline-report.json.
 */

import fs from 'fs';
import path from 'path';
import type {
  BattingHand,
  CountryCode,
  Cricketer,
  CricketModeId,
  Difficulty,
  IplTeamCode,
  PlayerPhotoMeta,
  PlayerRole,
} from '../src/types/cricket';
import {INDIA_STARS, type RawCricketer} from '../data/raw/india-stars';
import {INDIA_IPL_AND_LEGENDS} from '../data/raw/india-ipl-legends';
import {INTERNATIONAL_STARS} from '../data/raw/international';

interface StoredVerifiedMaster {
  wikiTitle?: string;
  birthDate?: string;
  birthYear: number;
  deathDate?: string;
  deceasedYear?: number;
  battingHand: BattingHand;
  role: PlayerRole;
  country: CountryCode;
  iplTeam: IplTeamCode;
  iplTeams: IplTeamCode[];
  bowlingStyle?: string;
  leagues?: string[];
  modes: CricketModeId[];
  difficulty: Difficulty;
  prominenceScore?: number;
}

const ROOT = process.cwd();
const OUT_PLAYERS = path.join(ROOT, 'src/data/players.generated.json');
const OUT_REPORT = path.join(ROOT, 'src/data/pipeline-report.json');
const OUT_ATTRIBUTIONS = path.join(ROOT, 'src/data/attributions.json');
const AVATARS_DIR = path.join(ROOT, 'public/avatars');

const VALID_ROLES = new Set<PlayerRole>(['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper']);
const VALID_HANDS = new Set<BattingHand>(['Right', 'Left']);
const VALID_DIFFICULTIES = new Set<Difficulty>(['starter', 'mid', 'knower']);
const VALID_COUNTRIES = new Set<CountryCode>([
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
]);
const VALID_IPL = new Set<IplTeamCode>([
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
]);

// Strictly reusable open licences permitted on commercial games
const ALLOWED_LICENSES = [
  'cc0',
  'public domain',
  'cc by',
  'cc-by',
  'cc by-sa',
  'cc-by-sa',
];

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function loadCsvFile(csvPath: string): RawCricketer[] {
  const abs = path.resolve(ROOT, csvPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`CSV file not found: ${abs}`);
  }
  const lines = fs
    .readFileSync(abs, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  const records: RawCricketer[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const get = (key: string) => {
      const pos = idx(key);
      return pos >= 0 ? cols[pos] ?? '' : '';
    };
    const name = get('name');
    if (!name) continue;
    const iplTeam = (get('iplteam') || 'None') as IplTeamCode;
    const iplTeamsRaw = get('iplteams')
      ? (get('iplteams').split('|').map((s) => s.trim()) as IplTeamCode[])
      : [iplTeam];
    records.push({
      name,
      aliases: get('aliases')
        ? get('aliases')
            .split('|')
            .map((a) => a.trim())
            .filter(Boolean)
        : [],
      country: (get('country') || 'IND') as CountryCode,
      iplTeam,
      iplTeams: iplTeamsRaw,
      role: (get('role') || 'Batsman') as PlayerRole,
      battingHand: (get('battinghand') || 'Right') as BattingHand,
      birthYear: Number(get('birthyear')),
      deceasedYear: get('deceasedyear') ? Number(get('deceasedyear')) : undefined,
      fact: get('fact') || `${name} represented ${get('country') || 'international'} cricket.`,
      difficulty: (get('difficulty') || 'knower') as Difficulty,
    });
  }
  return records;
}

function isReusableLicense(licenseShort: string): boolean {
  const lower = licenseShort.toLowerCase();
  if (lower.includes('nc') || lower.includes('non-commercial') || lower.includes('fair use')) {
    return false;
  }
  return ALLOWED_LICENSES.some((allowed) => lower.includes(allowed));
}

async function fetchWikimediaPortrait(player: Cricketer): Promise<PlayerPhotoMeta | null> {
  try {
    const title = encodeURIComponent(player.name.replace(/\s+/g, '_'));
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${title}&prop=pageimages&piprop=name|thumbnail&pithumbsize=180&redirects=1&format=json`;
    const pageRes = await fetch(searchUrl, {
      headers: {'User-Agent': 'CricketWordlePipeline/1.0 (https://youtube.com; educational)'},
    });
    if (!pageRes.ok) return null;
    const pageJson = (await pageRes.json()) as {
      query?: {
        pages?: Record<
          string,
          {pageimage?: string; thumbnail?: {source: string; width: number; height: number}}
        >;
      };
    };
    const pages = pageJson.query?.pages ? Object.values(pageJson.query.pages) : [];
    const page = pages[0];
    if (!page?.pageimage || !page.thumbnail?.source) return null;

    const fileTitle = encodeURIComponent(`File:${page.pageimage}`);
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${fileTitle}&prop=imageinfo&iiprop=url|extmetadata&format=json`;
    const infoRes = await fetch(infoUrl, {
      headers: {'User-Agent': 'CricketWordlePipeline/1.0 (https://youtube.com; educational)'},
    });
    if (!infoRes.ok) return null;
    const infoJson = (await infoRes.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            imageinfo?: Array<{
              descriptionurl?: string;
              extmetadata?: {
                LicenseShortName?: {value: string};
                Artist?: {value: string};
              };
            }>;
          }
        >;
      };
    };
    const infoPages = infoJson.query?.pages ? Object.values(infoJson.query.pages) : [];
    const meta = infoPages[0]?.imageinfo?.[0];
    const license = stripHtml(meta?.extmetadata?.LicenseShortName?.value ?? '');
    if (!license || !isReusableLicense(license)) {
      return null;
    }

    const imgRes = await fetch(page.thumbnail.source, {
      headers: {'User-Agent': 'CricketWordlePipeline/1.0 (https://youtube.com; educational)'},
    });
    if (!imgRes.ok) return null;
    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const ext = contentType.includes('webp')
      ? 'webp'
      : contentType.includes('png')
        ? 'png'
        : 'jpg';
    const buf = Buffer.from(await imgRes.arrayBuffer());
    // Skip oversized thumbnails (> 40 KiB) to stay ultra-fast for YouTube Playables
    if (buf.byteLength > 40 * 1024 || buf.byteLength < 500) return null;

    fs.mkdirSync(AVATARS_DIR, {recursive: true});
    const fileName = `${player.id}.${ext}`;
    fs.writeFileSync(path.join(AVATARS_DIR, fileName), buf);

    return {
      file: `./avatars/${fileName}`,
      author: stripHtml(meta?.extmetadata?.Artist?.value ?? 'Wikimedia Commons contributor').slice(
        0,
        80,
      ),
      license,
      sourceUrl: meta?.descriptionurl ?? `https://commons.wikimedia.org/wiki/File:${page.pageimage}`,
    };
  } catch {
    return null;
  }
}

async function run() {
  const args = process.argv.slice(2);
  const fetchPhotos = args.includes('--fetch-photos');
  const limitIdx = args.indexOf('--limit');
  const photoLimit = limitIdx >= 0 ? Number(args[limitIdx + 1]) || 60 : Infinity;
  const csvIdx = args.indexOf('--merge-csv');
  const csvPath = csvIdx >= 0 ? args[csvIdx + 1] : null;

  const overridesPath = path.join(ROOT, 'data/raw/verified-overrides.json');
  const expansionPath = path.join(ROOT, 'data/raw/verified-expansion.json');
  const masterPath = path.join(ROOT, 'data/raw/verified-master.json');

  const verifiedOverrides: Record<string, Partial<RawCricketer>> = fs.existsSync(overridesPath)
    ? (JSON.parse(fs.readFileSync(overridesPath, 'utf8')) as Record<string, Partial<RawCricketer>>)
    : {};

  const expansionPlayers: RawCricketer[] = fs.existsSync(expansionPath)
    ? (JSON.parse(fs.readFileSync(expansionPath, 'utf8')) as RawCricketer[])
    : [];

  const verifiedMasterById: Record<string, StoredVerifiedMaster> = fs.existsSync(masterPath)
    ? (JSON.parse(fs.readFileSync(masterPath, 'utf8')) as Record<string, StoredVerifiedMaster>)
    : {};

  const basePlayers: RawCricketer[] = [
    ...INDIA_STARS,
    ...INDIA_IPL_AND_LEGENDS,
    ...INTERNATIONAL_STARS,
  ].map((p) => {
    const id = p.id ? slugify(p.id) : slugify(normalizeText(p.name));
    const patch = verifiedOverrides[id];
    return patch ? {...p, ...patch} : p;
  });

  const rawPool: RawCricketer[] = [
    ...basePlayers,
    ...expansionPlayers,
    ...(csvPath ? loadCsvFile(csvPath) : []),
  ];

  // Load existing attributions cache so we keep downloaded thumbnails across runs
  const existingPhotoMap = new Map<string, PlayerPhotoMeta>();
  if (fs.existsSync(OUT_ATTRIBUTIONS)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(OUT_ATTRIBUTIONS, 'utf8')) as Record<
        string,
        PlayerPhotoMeta
      >;
      for (const [id, meta] of Object.entries(parsed)) {
        const localFile = path.join(ROOT, 'public', meta.file.replace(/^\.\//, ''));
        if (fs.existsSync(localFile)) {
          existingPhotoMap.set(id, meta);
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const aliasOwners = new Map<string, string[]>();
  const players: Cricketer[] = [];

  for (const raw of rawPool) {
    const name = normalizeText(raw.name);
    const id = raw.id ? slugify(raw.id) : slugify(name);
    const lowerName = name.toLowerCase();

    if (seenIds.has(id) || seenNames.has(lowerName)) {
      errors.push(`Duplicate player detected: "${name}" (id: ${id})`);
      continue;
    }
    seenIds.add(id);
    seenNames.add(lowerName);

    const verified = verifiedMasterById[id];

    const effectiveRole: PlayerRole = verified?.role ?? raw.role;
    const effectiveHand: BattingHand = verified?.battingHand ?? raw.battingHand;
    const effectiveCountry: CountryCode = verified?.country ?? raw.country;
    const effectiveBirthYear: number = verified?.birthYear ?? raw.birthYear;
    const effectiveBirthDate: string | undefined = verified?.birthDate ?? raw.birthDate;
    const effectiveDeceasedYear: number | undefined = verified?.deceasedYear ?? raw.deceasedYear;
    const effectiveDeathDate: string | undefined = verified?.deathDate ?? raw.deathDate;
    const effectiveDifficulty: Difficulty =
      verified?.difficulty ??
      (raw.difficulty === 'easy'
        ? 'starter'
        : raw.difficulty === 'hard'
          ? 'knower'
          : raw.difficulty);

    if (!VALID_ROLES.has(effectiveRole)) {
      errors.push(`Invalid role "${effectiveRole}" for ${name}`);
    }
    if (!VALID_HANDS.has(effectiveHand)) {
      errors.push(`Invalid battingHand "${effectiveHand}" for ${name}`);
    }
    if (!VALID_COUNTRIES.has(effectiveCountry)) {
      errors.push(`Invalid country "${effectiveCountry}" for ${name}`);
    }
    if (!VALID_DIFFICULTIES.has(effectiveDifficulty)) {
      errors.push(`Invalid difficulty "${effectiveDifficulty}" for ${name}`);
    }
    if (!Number.isInteger(effectiveBirthYear) || effectiveBirthYear < 1900 || effectiveBirthYear > 2010) {
      errors.push(`Invalid birthYear "${effectiveBirthYear}" for ${name}`);
    }

    const effectivePrimaryIpl: IplTeamCode = verified?.iplTeam ?? raw.iplTeam;
    const effectiveIplList: IplTeamCode[] =
      verified?.iplTeams && verified.iplTeams.length > 0
        ? verified.iplTeams
        : raw.iplTeams.length > 0
          ? raw.iplTeams
          : [effectivePrimaryIpl];

    if (!VALID_IPL.has(effectivePrimaryIpl)) {
      errors.push(`Invalid iplTeam "${effectivePrimaryIpl}" for ${name}`);
    }

    const iplTeamsSet = new Set<IplTeamCode>(effectiveIplList);
    iplTeamsSet.add(effectivePrimaryIpl);
    if (iplTeamsSet.size > 1 && iplTeamsSet.has('None')) {
      iplTeamsSet.delete('None');
    }
    for (const t of iplTeamsSet) {
      if (!VALID_IPL.has(t)) {
        errors.push(`Invalid iplTeams entry "${t}" for ${name}`);
      }
    }

    // Strict verified mode eligibility computation with invariant guards
    const modesSet = new Set<CricketModeId>(verified?.modes ?? []);
    if (effectiveCountry === 'IND') {
      modesSet.add('india');
      modesSet.delete('international');
    } else {
      modesSet.add('international');
      modesSet.delete('india');
    }
    if (effectivePrimaryIpl === 'None') {
      modesSet.delete('ipl');
    } else {
      modesSet.add('ipl');
    }

    const cleanAliases = Array.from(
      new Set(
        raw.aliases
          .map(normalizeText)
          .filter((a) => a.length > 0 && a.toLowerCase() !== lowerName),
      ),
    );

    for (const alias of cleanAliases) {
      const key = alias.toLowerCase();
      const owners = aliasOwners.get(key) ?? [];
      owners.push(name);
      aliasOwners.set(key, owners);
    }

    const player: Cricketer = {
      id,
      name,
      aliases: cleanAliases,
      country: effectiveCountry,
      iplTeam: effectivePrimaryIpl,
      iplTeams: Array.from(iplTeamsSet),
      role: effectiveRole,
      battingHand: effectiveHand,
      ...(verified?.bowlingStyle ? {bowlingStyle: verified.bowlingStyle} : {}),
      ...(verified?.leagues && verified.leagues.length > 0 ? {leagues: verified.leagues} : {}),
      modes: Array.from(modesSet),
      birthYear: effectiveBirthYear,
      ...(effectiveBirthDate ? {birthDate: effectiveBirthDate} : {}),
      ...(effectiveDeceasedYear ? {deceasedYear: effectiveDeceasedYear} : {}),
      ...(effectiveDeathDate ? {deathDate: effectiveDeathDate} : {}),
      fact: normalizeText(raw.fact),
      difficulty: effectiveDifficulty,
      ...(fetchPhotos && existingPhotoMap.has(id) ? {photo: existingPhotoMap.get(id)} : {}),
    };

    players.push(player);
  }

  for (const [alias, owners] of aliasOwners.entries()) {
    if (owners.length > 1) {
      warnings.push(`Ambiguous alias "${alias}" shared by: ${owners.join(', ')}`);
    }
  }

  if (errors.length > 0) {
    console.error('❌ Pipeline validation failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }

  // Deterministic alphabetical ordering for clean diffs
  players.sort((a, b) => a.name.localeCompare(b.name));

  let fetchedCount = 0;
  if (fetchPhotos) {
    console.log(`📷 Fetching CC-licensed Wikimedia Commons thumbnails (limit: ${photoLimit})...`);
    const orderedForPhotos = [...players].sort((a, b) => {
      if (a.difficulty !== b.difficulty) return a.difficulty === 'starter' ? -1 : 1;
      if (a.country !== b.country) return a.country === 'IND' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    for (const player of orderedForPhotos) {
      if (fetchedCount >= photoLimit) break;
      if (player.photo) continue;
      const meta = await fetchWikimediaPortrait(player);
      if (meta) {
        player.photo = meta;
        existingPhotoMap.set(player.id, meta);
        fetchedCount++;
        console.log(`  ✓ ${player.name} (${meta.license})`);
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  // Stats summary
  const byCountry: Record<string, number> = {};
  const byRole: Record<string, number> = {};
  const byDifficulty: Record<Difficulty, number> = {starter: 0, mid: 0, watcher: 0, knower: 0};
  const byMode: Record<CricketModeId, number> = {
    ipl: 0,
    t20: 0,
    india: 0,
    international: 0,
  };
  let photoCount = 0;

  for (const p of players) {
    byCountry[p.country] = (byCountry[p.country] ?? 0) + 1;
    byRole[p.role] = (byRole[p.role] ?? 0) + 1;
    byDifficulty[p.difficulty] = (byDifficulty[p.difficulty] ?? 0) + 1;
    for (const m of p.modes) byMode[m] = (byMode[m] ?? 0) + 1;
    if (p.photo) photoCount++;
  }

  fs.mkdirSync(path.dirname(OUT_PLAYERS), {recursive: true});
  fs.writeFileSync(OUT_PLAYERS, JSON.stringify(players), 'utf8');

  const attributionsObj: Record<string, PlayerPhotoMeta> = {};
  for (const [id, meta] of existingPhotoMap.entries()) {
    attributionsObj[id] = meta;
  }
  fs.writeFileSync(OUT_ATTRIBUTIONS, JSON.stringify(attributionsObj, null, 2), 'utf8');

  const report = {
    generatedAt: new Date().toISOString(),
    totalPlayers: players.length,
    byMode,
    byDifficulty,
    byRole,
    byCountry,
    bundledPhotos: photoCount,
    newlyFetchedPhotos: fetchedCount,
    datasetBytes: Buffer.byteLength(JSON.stringify(players), 'utf8'),
    warnings,
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2), 'utf8');

  console.log(
    `✅ Built ${players.length} validated cricketers (IPL: ${byMode.ipl}, T20: ${byMode.t20}, India: ${byMode.india}, Intl: ${byMode.international} | ${(report.datasetBytes / 1024).toFixed(1)} KiB JSON).`,
  );
  if (warnings.length > 0) {
    console.log(`⚠️  ${warnings.length} alias notice(s):`);
    for (const w of warnings) console.log(`   - ${w}`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
