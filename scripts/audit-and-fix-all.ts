/**
 * Cricket Wordle — Full 1,000-Player Live Wikipedia Fact Audit, Repair & 3-Tier Difficulty Classifier
 *
 * Usage: npx tsx scripts/audit-and-fix-all.ts
 *
 * Audits ALL 1,000 players against live English Wikipedia `Infobox cricketer`:
 *  1. Resolves exact cricketer articles (automatically bypasses disambiguation pages like David Miller, Steve Smith, etc.)
 *  2. Properly parses single-line piped infobox parameters (fixes `| club9 = ...|year9=...` bugs)
 *  3. Extracts exact `birthDate` (YYYY-MM-DD), `birthYear`, `deathDate`, `deceasedYear`
 *  4. Verifies and repairs `battingHand`, `role`, `country`, `bowlingStyle`
 *  5. Verifies and repairs `iplTeam` (current/latest active 2025-2026 team if active; longest-tenured if retired)
 *     and `iplTeams` (strictly actual played franchises <= 2026; strips unused bench / 2027-only / WPL noise)
 *  6. Recomputes strict 4-mode eligibility (`ipl`, `t20` including WT20I, `india`, `international`)
 *  7. Computes objective prominence metrics (international caps + IPL seasons + article length) to classify
 *     every player into `starter` (Starter), `mid` (Mid Watcher), or `knower` (Ball Knower).
 *  8. Emits `data/raw/verified-master.json` + `src/data/audit-report.json`.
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
  PlayerRole,
} from '../src/types/cricket';

const ROOT = process.cwd();
const PLAYERS_PATH = path.join(ROOT, 'src/data/players.generated.json');
const OUT_MASTER = path.join(ROOT, 'data/raw/verified-master.json');
const OUT_AUDIT = path.join(ROOT, 'src/data/audit-report.json');

const USER_AGENT = 'CricketWordleFactAuditor/3.0 (https://youtube.com; cricket-trivia-audit)';

export interface VerifiedMasterRecord {
  wikiTitle: string;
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
  leagues: string[];
  modes: CricketModeId[];
  difficulty: Difficulty;
  prominenceScore: number;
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
  'david-miller': 'David Miller (South African cricketer)',
  'daryl-mitchell': 'Daryl Mitchell (New Zealand cricketer)',
  'george-bailey': 'George Bailey (cricketer, born 1982)',
  'abdul-samad': 'Abdul Samad (Indian cricketer)',
  'abdur-rehman': 'Abdur Rehman (cricketer, born 1980)',
  'aftab-ahmed': 'Aftab Ahmed (Bangladeshi cricketer)',
  'harmeet-singh': 'Harmeet Singh (American cricketer)',
  'kamran-khan': 'Kamran Khan (Indian cricketer)',
  'rahul-sharma': 'Rahul Sharma (cricketer, born 1986)',
  'mohsin-khan': 'Mohsin Khan (Indian cricketer)',
  'karan-sharma': 'Karan Sharma (cricketer, born 1998)',
  'david-warner': 'David Warner (cricketer)',
  'steve-smith': 'Steve Smith (cricketer)',
  'chris-jordan': 'Chris Jordan (cricketer)',
  'chris-morris': 'Chris Morris (cricketer)',
  'mark-wood': 'Mark Wood (cricketer)',
  'adam-milne': 'Adam Milne',
  'matt-henry': 'Matt Henry (cricketer)',
  'david-willey': 'David Willey (cricketer)',
  'chris-green': 'Chris Green (cricketer)',
  'luke-wood': 'Luke Wood (cricketer)',
  'will-jacks': 'Will Jacks',
  'phil-salt': 'Phil Salt',
  'tom-curran': 'Tom Curran (cricketer)',
  'sam-curran': 'Sam Curran',
  'harry-brook': 'Harry Brook',
  'ben-duckett': 'Ben Duckett',
  'chris-woakes': 'Chris Woakes',
  'liam-plunkett': 'Liam Plunkett',
  'chris-lynn': 'Chris Lynn',
  'travis-head': 'Travis Head',
  'glenn-maxwell': 'Glenn Maxwell',
  'mitchell-marsh': 'Mitchell Marsh',
  'shaun-marsh': 'Shaun Marsh',
  'peter-handscomb': 'Peter Handscomb',
  'james-anderson': 'James Anderson (cricketer)',
  'stuart-broad': 'Stuart Broad',
  'graeme-smith': 'Graeme Smith',
  'ian-bell': 'Ian Bell',
  'michael-clarke': 'Michael Clarke (cricketer)',
  'michael-hussey': 'Michael Hussey',
  'david-hussey': 'David Hussey',
  'shane-watson': 'Shane Watson',
  'andrew-symonds': 'Andrew Symonds',
  'martin-guptill': 'Martin Guptill',
  'ross-taylor': 'Ross Taylor',
  'tim-southee': 'Tim Southee',
  'trent-boult': 'Trent Boult',
  'mitchell-santner': 'Mitchell Santner',
  'kyle-jamieson': 'Kyle Jamieson',
  'lockie-ferguson': 'Lockie Ferguson',
  'ish-sodhi': 'Ish Sodhi',
  'nicholas-pooran': 'Nicholas Pooran',
  'jason-holder': 'Jason Holder',
  'shimron-hetmyer': 'Shimron Hetmyer',
  'kieron-pollard': 'Kieron Pollard',
  'dwayne-bravo': 'Dwayne Bravo',
  'sunil-narine': 'Sunil Narine',
  'andre-russell': 'Andre Russell',
  'chris-gayle': 'Chris Gayle',
  'marlon-samuels': 'Marlon Samuels',
  'carlos-brathwaite': 'Carlos Brathwaite',
  'darren-sammy': 'Daren Sammy',
  'shai-hope': 'Shai Hope',
  'alzarri-joseph': 'Alzarri Joseph',
  'rovman-powell': 'Rovman Powell',
  'romario-shepherd': 'Romario Shepherd',
  'mohammad-amir': 'Mohammad Amir',
  'mohammad-hafeez': 'Mohammad Hafeez',
  'mohammad-rizwan': 'Mohammad Rizwan',
  'mohammad-nabi': 'Mohammad Nabi',
  'rashid-khan': 'Rashid Khan',
  'mujeeb-ur-rahman': 'Mujeeb Ur Rahman',
  'rahmanullah-gurbaz': 'Rahmanullah Gurbaz',
  'fazalhaq-farooqi': 'Fazalhaq Farooqi',
  'noor-ahmad': 'Noor Ahmad',
  'azmatullah-omarzai': 'Azmatullah Omarzai',
  'naveen-ul-haq': 'Naveen-ul-Haq',
  'paul-stirling': 'Paul Stirling',
  'josh-little': 'Josh Little',
  'andy-flower': 'Andy Flower',
  'heath-streak': 'Heath Streak',
  'brendan-taylor': 'Brendan Taylor',
  'sikandar-raza': 'Sikandar Raza',
  'sean-williams': 'Sean Williams (cricketer)',
  'craig-ervine': 'Craig Ervine',
  'blessing-muzarabani': 'Blessing Muzarabani',
  'shakib-al-hasan': 'Shakib Al Hasan',
  'tamim-iqbal': 'Tamim Iqbal',
  'mushfiqur-rahim': 'Mushfiqur Rahim',
  'mustafizur-rahman': 'Mustafizur Rahman',
  'litton-das': 'Litton Das',
  'taskin-ahmed': 'Taskin Ahmed',
  'mahmudullah': 'Mahmudullah',
  'mehidy-hasan-miraz': 'Mehidy Hasan Miraz',
  'wanindu-hasaranga': 'Wanindu Hasaranga',
  'maheesh-theekshana': 'Maheesh Theekshana',
  'matheesha-pathirana': 'Matheesha Pathirana',
  'kusal-mendis': 'Kusal Mendis',
  'kusal-perera': 'Kusal Perera',
  'charith-asalanka': 'Charith Asalanka',
  'pathum-nissanka': 'Pathum Nissanka',
  'dasun-shanaka': 'Dasun Shanaka',
  'dushmantha-chameera': 'Dushmantha Chameera',
  'angelo-mathews': 'Angelo Mathews',
  'thisara-perera': 'Thisara Perera',
  'kumar-sangakkara': 'Kumar Sangakkara',
  'mahela-jayawardene': 'Mahela Jayawardene',
  'lasith-malinga': 'Lasith Malinga',
  'sanath-jayasuriya': 'Sanath Jayasuriya',
  'tillakaratne-dilshan': 'Tillakaratne Dilshan',
  'chaminda-vaas': 'Chaminda Vaas',
  'aravinda-de-silva': 'Aravinda de Silva',
  'imran-khan': 'Imran Khan',
  'wasim-akram': 'Wasim Akram',
  'waqar-younis': 'Waqar Younis',
  'shoaib-akhtar': 'Shoaib Akhtar',
  'inzamam-ul-haq': 'Inzamam-ul-Haq',
  'saeed-anwar': 'Saeed Anwar',
  'younis-khan': 'Younis Khan',
  'misbah-ul-haq': 'Misbah-ul-Haq',
  'babar-azam': 'Babar Azam',
  'shaheen-afridi': 'Shaheen Afridi',
  'fakhar-zaman': 'Fakhar Zaman',
  'shadab-khan': 'Shadab Khan',
  'haris-rauf': 'Haris Rauf',
  'naseem-shah': 'Naseem Shah',
  'shoaib-malik': 'Shoaib Malik',
  'sarfaraz-ahmed': 'Sarfaraz Ahmed',
  'umar-gul': 'Umar Gul',
  'saeed-ajmal': 'Saeed Ajmal',
  'yasir-shah': 'Yasir Shah',
  'abdul-razzaq': 'Abdul Razzaq (cricketer)',
  'saqlain-mushtaq': 'Saqlain Mushtaq',
  'javed-miandad': 'Javed Miandad',
};

const IPL_CLUB_MAP: Array<{pattern: RegExp; code: IplTeamCode}> = [
  {pattern: /\bchennai super kings\b/i, code: 'CSK'},
  {pattern: /\bchennai super kings\b|^csk$/i, code: 'CSK'},
  {pattern: /\bmumbai indians\b|^mi$/i, code: 'MI'},
  {pattern: /\broyal challengers bangalore\b|\broyal challengers bengaluru\b|^rcb$/i, code: 'RCB'},
  {pattern: /\bkolkata knight riders\b|^kkr$/i, code: 'KKR'},
  {pattern: /\bsunrisers hyderabad\b|^srh$/i, code: 'SRH'},
  {pattern: /\brajasthan royals\b|^rr$/i, code: 'RR'},
  {pattern: /\bdelhi capitals\b|\bdelhi daredevils\b|^dc$/i, code: 'DC'},
  {pattern: /\bpunjab kings\b|\bkings xi punjab\b|^pbks$|^kxip$/i, code: 'PBKS'},
  {pattern: /\bgujarat titans\b|^gt$/i, code: 'GT'},
  {pattern: /\blucknow super giants\b|^lsg$/i, code: 'LSG'},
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

const MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

// Iconic household-name cricketers guaranteed to be in the "Starter" tier across all 4 modes
const GUARANTEED_STARTERS = new Set<string>([
  // India Icons & Active Superstars
  'virat-kohli', 'rohit-sharma', 'ms-dhoni', 'jasprit-bumrah', 'hardik-pandya',
  'ravindra-jadeja', 'kl-rahul', 'rishabh-pant', 'shubman-gill', 'suryakumar-yadav',
  'shreyas-iyer', 'mohammed-shami', 'mohammed-siraj', 'ravichandran-ashwin', 'yuzvendra-chahal',
  'sanju-samson', 'yashasvi-jaiswal', 'ishan-kishan', 'arshdeep-singh', 'kuldeep-yadav',
  'axar-patel', 'bhuvneshwar-kumar', 'ruturaj-gaikwad', 'rinku-singh', 'abhishek-sharma',
  'shivam-dube', 'tilak-varma', 'varun-chakravarthy', 'dinesh-karthik', 'shikhar-dhawan',
  'ajinkya-rahane', 'cheteshwar-pujara', 'umesh-yadav', 'ishant-sharma', 'shardul-thakur',
  'sachin-tendulkar', 'rahul-dravid', 'sourav-ganguly', 'virender-sehwag', 'yuvraj-singh',
  'gautam-gambhir', 'suresh-raina', 'zaheer-khan', 'harbhajan-singh', 'anil-kumble',
  'vvs-laxman', 'kapil-dev', 'sunil-gavaskar', 'ashish-nehra', 'irfan-pathan',
  'yusuf-pathan', 'robin-uthappa', 'ambati-rayudu', 'smriti-mandhana', 'harmanpreet-kaur',
  'mithali-raj', 'jhulan-goswami', 'shafali-verma',
  // Australia
  'pat-cummins', 'travis-head', 'mitchell-starc', 'steve-smith', 'glenn-maxwell',
  'david-warner', 'josh-hazlewood', 'mitchell-marsh', 'adam-zampa', 'marcus-stoinis',
  'marnus-labuschagne', 'cameron-green', 'aaron-finch', 'shane-watson', 'ricky-ponting',
  'adam-gilchrist', 'shane-warne', 'glenn-mcgrath', 'brett-lee', 'matthew-hayden',
  'michael-hussey', 'michael-clarke', 'mitchell-johnson', 'ellyse-perry',
  // England
  'jos-buttler', 'ben-stokes', 'joe-root', 'jofra-archer', 'jonny-bairstow',
  'phil-salt', 'sam-curran', 'liam-livingstone', 'moeen-ali', 'eoin-morgan',
  'harry-brook', 'mark-wood', 'adil-rashid', 'chris-woakes', 'james-anderson',
  'stuart-broad', 'kevin-pietersen', 'alastair-cook', 'andrew-flintoff', 'ian-botham',
  // South Africa
  'ab-de-villiers', 'faf-du-plessis', 'quinton-de-kock', 'kagiso-rabada', 'david-miller',
  'heinrich-klaasen', 'aiden-markram', 'dale-steyn', 'jacques-kallis', 'imran-tahir',
  'hashim-amla', 'graeme-smith', 'shaun-pollock', 'anrich-nortje', 'keshav-maharaj',
  'marco-jansen', 'tristan-stubbs', 'morne-morkel', 'chris-morris',
  // New Zealand
  'kane-williamson', 'trent-boult', 'brendon-mccullum', 'tim-southee', 'mitchell-santner',
  'rachin-ravindra', 'devon-conway', 'ross-taylor', 'martin-guptill', 'daniel-vettori',
  'daryl-mitchell', 'lockie-ferguson', 'glenn-phillips', 'matt-henry',
  // West Indies
  'chris-gayle', 'andre-russell', 'sunil-narine', 'kieron-pollard', 'dwayne-bravo',
  'nicholas-pooran', 'jason-holder', 'shimron-hetmyer', 'brian-lara', 'viv-richards',
  'shai-hope', 'alzarri-joseph', 'rovman-powell', 'curtly-ambrose', 'malcolm-marshall',
  // Pakistan
  'babar-azam', 'shaheen-afridi', 'mohammad-rizwan', 'shahid-afridi', 'wasim-akram',
  'waqar-younis', 'shoaib-akhtar', 'imran-khan', 'inzamam-ul-haq', 'shoaib-malik',
  'fakhar-zaman', 'haris-rauf', 'shadab-khan', 'naseem-shah', 'mohammad-amir',
  // Sri Lanka
  'lasith-malinga', 'kumar-sangakkara', 'mahela-jayawardene', 'muttiah-muralitharan',
  'sanath-jayasuriya', 'tillakaratne-dilshan', 'angelo-mathews', 'wanindu-hasaranga',
  'matheesha-pathirana', 'maheesh-theekshana', 'kusal-mendis', 'pathum-nissanka',
  // Bangladesh, Afghanistan, Zimbabwe, Ireland
  'shakib-al-hasan', 'mustafizur-rahman', 'tamim-iqbal', 'mushfiqur-rahim', 'litton-das',
  'rashid-khan', 'mohammad-nabi', 'noor-ahmad', 'rahmanullah-gurbaz', 'mujeeb-ur-rahman',
  'sikandar-raza', 'andy-flower', 'paul-stirling', 'josh-little',
]);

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

/**
 * Robustly extracts ALL key=value parameters from `{{Infobox cricketer ...}}`,
 * handling nested `{{...}}` and `[[...]]` and single-line `| club9 = ...|year9=...` formatting!
 */
function parseInfoboxFields(wikitext: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const startMatch = wikitext.match(/\{\{\s*Infobox\s+cricketer\b/i);
  if (!startMatch || startMatch.index === undefined) return fields;

  // Walk balanced braces to isolate the entire Infobox template
  let depth = 0;
  let start = startMatch.index;
  let end = wikitext.length;
  for (let i = start; i < wikitext.length - 1; i++) {
    if (wikitext[i] === '{' && wikitext[i + 1] === '{') {
      depth++;
      i++;
    } else if (wikitext[i] === '}' && wikitext[i + 1] === '}') {
      depth--;
      i++;
      if (depth === 0) {
        end = i - 1;
        break;
      }
    }
  }

  const body = wikitext.slice(start + startMatch[0].length, end);

  // Split top-level `|` tokens (depth 0 for both `{{}}` and `[[]]`)
  const parts: string[] = [];
  let cur = '';
  let braceDepth = 0;
  let bracketDepth = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const next = body[i + 1];
    if (ch === '{' && next === '{') {
      braceDepth++;
      cur += '{{';
      i++;
      continue;
    }
    if (ch === '}' && next === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      cur += '}}';
      i++;
      continue;
    }
    if (ch === '[' && next === '[') {
      bracketDepth++;
      cur += '[[';
      i++;
      continue;
    }
    if (ch === ']' && next === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      cur += ']]';
      i++;
      continue;
    }
    if (ch === '|' && braceDepth === 0 && bracketDepth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur) parts.push(cur);

  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim().toLowerCase();
    const val = part
      .slice(eqIdx + 1)
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim();
    if (key) fields[key] = val;
  }

  return fields;
}

function stripWikiMarkup(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{nowrap\|([^}]+)\}\}/gi, '$1')
    .replace(/\{\{[^}]*\}\}/g, ' ')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseExactDate(raw: string | undefined): {year: number; isoDate?: string} | null {
  if (!raw) return null;

  // 1. Structured Wikipedia template: {{birth date and age|1988|11|5}} or {{death date and age|2022|3|4|1969|9|13}}
  const tpl = raw.match(/\{\{[^|{}]*(?:birth|death|bda|dda)[^|{}]*\|([^}]+)\}\}/i);
  if (tpl) {
    const nums = tpl[1]
      .split('|')
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
      .map(Number);
    if (nums.length >= 3 && nums[0] >= 1880 && nums[0] <= 2026 && nums[1] >= 1 && nums[1] <= 12 && nums[2] >= 1 && nums[2] <= 31) {
      const y = nums[0];
      const m = String(nums[1]).padStart(2, '0');
      const d = String(nums[2]).padStart(2, '0');
      return {year: y, isoDate: `${y}-${m}-${d}`};
    }
    if (nums.length >= 1 && nums[0] >= 1880 && nums[0] <= 2026) {
      return {year: nums[0]};
    }
  }

  // 2. Text date: "5 November 1988" or "November 5, 1988"
  const clean = stripWikiMarkup(raw);
  const dmy = clean.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(18\d{2}|19\d{2}|20[0-2]\d)\b/);
  if (dmy) {
    const m = MONTHS[dmy[2].toLowerCase()];
    const day = Number(dmy[1]);
    const yr = Number(dmy[3]);
    if (m && day >= 1 && day <= 31) {
      return {
        year: yr,
        isoDate: `${yr}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }
  }
  const mdy = clean.match(/\b([A-Za-z]+)\s+(\d{1,2}),?\s+(18\d{2}|19\d{2}|20[0-2]\d)\b/);
  if (mdy) {
    const m = MONTHS[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const yr = Number(mdy[3]);
    if (m && day >= 1 && day <= 31) {
      return {
        year: yr,
        isoDate: `${yr}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }
  }

  // 3. Fallback year only
  const yrOnly = clean.match(/\b(18\d{2}|19\d{2}|20[0-2]\d)\b/);
  if (yrOnly) {
    return {year: Number(yrOnly[1])};
  }
  return null;
}

function parseBattingHand(raw: string | undefined): BattingHand | null {
  if (!raw) return null;
  const clean = stripWikiMarkup(raw).toLowerCase();
  if (/\bleft\b|\blhb\b/.test(clean)) return 'Left';
  if (/\bright\b|\brhb\b/.test(clean)) return 'Right';
  return null;
}

function parseStatNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = stripWikiMarkup(raw).replace(/,/g, '');
  const m = cleaned.match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function parseRole(fields: Record<string, string>, wikitext: string, fallback: PlayerRole): PlayerRole {
  // Strip secondary "part-time ..." or "occasional ..." clauses before classifying primary role
  const rawRoleText = stripWikiMarkup(fields['role'] ?? '')
    .replace(/(?:,\s*|\/\s*|\s+and\s+)?(?:part[- ]?time|occasional)\s+[a-z\s-]+/gi, '')
    .trim()
    .toLowerCase();
  // Also isolate the primary (first) role clause before any comma/semicolon
  const primaryClause = rawRoleText.split(/[,;]/)[0]?.trim() ?? rawRoleText;
  const bowlText = stripWikiMarkup(fields['bowling'] ?? '').toLowerCase();

  // Compute career aggregates for sanity checks
  let totalRuns = 0;
  let totalWickets = 0;
  let totalStumpings = 0;
  for (let i = 1; i <= 4; i++) {
    totalRuns += parseStatNumber(fields[`runs${i}`]);
    totalWickets += parseStatNumber(fields[`wickets${i}`]);
    const cs = stripWikiMarkup(fields[`catches/stumpings${i}`] ?? '');
    const stMatch = cs.match(/\/\s*(\d+)/);
    if (stMatch) totalStumpings += Number(stMatch[1]);
  }

  if (primaryClause) {
    // True Wicketkeeper: primary clause mentions wicket/keeper (e.g. "Wicket-keeper-batter", "Wicket-keeper")
    if (primaryClause.includes('wicket') || primaryClause.includes('keeper')) {
      return 'Wicketkeeper';
    }
    if (
      primaryClause.includes('all-round') ||
      primaryClause.includes('all round') ||
      primaryClause.includes('allround')
    ) {
      if (totalWickets >= 80 && totalRuns > 0 && totalRuns / Math.max(1, totalWickets) < 4) {
        return 'Bowler';
      }
      return 'All-Rounder';
    }
    if (
      primaryClause.includes('bowler') ||
      primaryClause.includes('fast') ||
      primaryClause.includes('medium') ||
      primaryClause.includes('spin') ||
      primaryClause.includes('pace') ||
      primaryClause.includes('off-break') ||
      primaryClause.includes('leg-break')
    ) {
      if (primaryClause.includes('batsman') || primaryClause.includes('batter')) return 'All-Rounder';
      return 'Bowler';
    }
    if (
      primaryClause.includes('batsman') ||
      primaryClause.includes('batter') ||
      primaryClause.includes('opener') ||
      primaryClause.includes('opening') ||
      primaryClause.includes('top-order') ||
      primaryClause.includes('middle-order') ||
      primaryClause.includes('top order') ||
      primaryClause.includes('middle order') ||
      primaryClause.includes('finisher')
    ) {
      return 'Batsman';
    }
  }

  if (totalStumpings >= 5) return 'Wicketkeeper';

  // Lead paragraph fallback
  const lead = wikitext.slice(wikitext.lastIndexOf('}}') + 2, wikitext.lastIndexOf('}}') + 450).toLowerCase();
  if (lead.includes('wicket-keeper') || lead.includes('wicketkeeper')) return 'Wicketkeeper';
  if (lead.includes('all-rounder')) return 'All-Rounder';
  if (lead.includes('bowler') && !lead.includes('batsman') && !lead.includes('batter')) return 'Bowler';
  if ((lead.includes('batsman') || lead.includes('batter')) && (!bowlText || bowlText.includes('occasional'))) {
    return 'Batsman';
  }
  return fallback;
}

function parseCountry(fields: Record<string, string>, fallback: CountryCode): CountryCode {
  // Collect all Full-Member countries represented (handles dual-nationals like Eoin Morgan: IRE & ENG)
  const allCountryText = [fields['country'], fields['nationalteam1'], fields['nationalteam2']]
    .filter(Boolean)
    .map((s) => stripWikiMarkup(s!))
    .join(' ');
  const matchedCodes: CountryCode[] = [];
  for (const {pattern, code} of COUNTRY_NAME_MAP) {
    if (pattern.test(allCountryText)) matchedCodes.push(code);
  }
  // If the player's current country is already one of their verified national teams (e.g. Eoin Morgan -> ENG), preserve it!
  if (matchedCodes.includes(fallback)) return fallback;
  return matchedCodes[0] ?? fallback;
}

function cleanBowlingStyle(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let cleaned = stripWikiMarkup(raw)
    .replace(/\([^)]*\)/g, '')
    .replace(/,\s*.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || /^none$|^n\/a$|^-$|^unknown$|^does not bowl$/i.test(cleaned)) return undefined;
  if (cleaned.length > 34) cleaned = cleaned.slice(0, 34).trim();
  return cleaned;
}

interface ParsedIplStint {
  team: IplTeamCode;
  seasons: number;
  latestYear: number;
  isCurrent: boolean;
  playedUpTo2026: boolean;
}

/**
 * Parses IPL stints from Infobox `club1..club40` & `year1..year40`.
 * Tracks `hasPlayedUpTo2026` separately from `2027` current franchise assignments so:
 *  - Active established IPL players reflect their exact current 2027 franchise (e.g. Hardik Pandya -> PBKS)
 *  - Uncapped/unplayed 2027-only rookies are NEVER falsely added to IPL Mode.
 */
function parseVerifiedIplStints(
  fields: Record<string, string>,
  isFemale: boolean,
): {
  primaryTeam: IplTeamCode;
  allTeams: IplTeamCode[];
  totalIplSeasons: number;
  hasPlayedUpTo2026: boolean;
  leagues: string[];
} {
  const leaguesSet = new Set<string>();
  const stintsByTeam = new Map<IplTeamCode, ParsedIplStint>();

  for (let i = 1; i <= 40; i++) {
    const rawClub = fields[`club${i}`];
    if (!rawClub) continue;
    const clubClean = stripWikiMarkup(rawClub);
    const rawYear = fields[`year${i}`] ?? '';
    const yearClean = stripWikiMarkup(rawYear);

    // Global T20 leagues (non-IPL)
    for (const {league, pattern} of GLOBAL_LEAGUE_PATTERNS) {
      if (pattern.test(clubClean) || pattern.test(rawClub)) {
        leaguesSet.add(league);
      }
    }

    // Women play WPL, never IPL
    if (isFemale || /\(wpl\)|women/i.test(clubClean) || /\(wpl\)|women/i.test(rawClub)) continue;

    // Match active 10 IPL franchises (full names, former names, or piped abbreviations like [[Royal Challengers Bengaluru|RCB]])
    let matchedCode: IplTeamCode | null = null;
    for (const {pattern, code} of IPL_CLUB_MAP) {
      if (pattern.test(clubClean) || pattern.test(rawClub)) {
        matchedCode = code;
        break;
      }
    }
    if (!matchedCode) continue;

    // Exclude explicitly unused/did-not-play stints
    if (/did not play|unused|squad only/i.test(yearClean)) continue;

    // Parse all segments in yearClean (e.g. "2015–2021, 2024–2026" or "2025–present" or "2027–present")
    const segments = yearClean.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    let playedSeasons = 0;
    let latestPlayedYear = 0;
    let isCurrentActive = false;
    let playedUpTo2026 = false;

    if (segments.length === 0) {
      playedSeasons = 1;
      latestPlayedYear = 2020;
      playedUpTo2026 = true;
    } else {
      for (const seg of segments) {
        const yrs = seg.match(/\b(20\d{2})\b/g)?.map(Number) ?? [];
        const hasPresent = /present/i.test(seg) || /20\d{2}\s*[–-]\s*$/.test(seg);
        if (yrs.length === 0) continue;

        const startYr = yrs[0];
        if (startYr < 2008 || startYr > 2027) continue;

        let endYr: number;
        if (hasPresent) {
          endYr = 2027;
          isCurrentActive = true;
        } else if (yrs.length >= 2) {
          endYr = Math.min(2027, yrs[yrs.length - 1]);
        } else {
          endYr = startYr;
        }

        if (endYr < 2008) continue;
        if (startYr <= 2026) {
          playedUpTo2026 = true;
        }
        playedSeasons += Math.max(1, endYr - startYr + 1);
        latestPlayedYear = Math.max(latestPlayedYear, endYr);
      }
    }

    if (playedSeasons === 0) continue;

    const existing = stintsByTeam.get(matchedCode);
    if (existing) {
      existing.seasons += playedSeasons;
      existing.latestYear = Math.max(existing.latestYear, latestPlayedYear);
      existing.isCurrent = existing.isCurrent || isCurrentActive;
      existing.playedUpTo2026 = existing.playedUpTo2026 || playedUpTo2026;
    } else {
      stintsByTeam.set(matchedCode, {
        team: matchedCode,
        seasons: playedSeasons,
        latestYear: latestPlayedYear,
        isCurrent: isCurrentActive,
        playedUpTo2026,
      });
    }
  }

  const stints = Array.from(stintsByTeam.values());
  const hasPlayedUpTo2026 = stints.some((s) => s.playedUpTo2026);
  if (stints.length === 0 || !hasPlayedUpTo2026) {
    return {
      primaryTeam: 'None',
      allTeams: ['None'],
      totalIplSeasons: 0,
      hasPlayedUpTo2026: false,
      leagues: Array.from(leaguesSet),
    };
  }

  leaguesSet.add('IPL');

  // Primary IPL team selection rule:
  // 1. If the player is currently active in IPL (2025, 2026, or traded/retained for 2027), pick their CURRENT / MOST RECENT team (2027 > 2026 > 2025, `present` tiebreaker, then seasons).
  // 2. If retired from IPL (last played <= 2024), pick their LONGEST-TENURED iconic IPL franchise (ties broken by most recent season).
  const maxYear = Math.max(...stints.map((s) => s.latestYear));
  const sorted = [...stints].sort((a, b) => {
    if (maxYear >= 2025) {
      if (a.latestYear !== b.latestYear) return b.latestYear - a.latestYear;
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.seasons - a.seasons;
    }
    if (a.seasons !== b.seasons) return b.seasons - a.seasons;
    return b.latestYear - a.latestYear;
  });

  const primaryTeam = sorted[0].team;
  const allTeams = sorted.map((s) => s.team);
  const totalIplSeasons = stints.reduce((sum, s) => sum + s.seasons, 0);

  return {
    primaryTeam,
    allTeams,
    totalIplSeasons,
    hasPlayedUpTo2026: true,
    leagues: Array.from(leaguesSet),
  };
}

/**
 * Fetches official IPL 2027 retained & traded rosters from Wikipedia's
 * `List of 2027 Indian Premier League personnel changes` so every active IPL player
 * reflects their exact December 2026 / IPL 2027 franchise even if their individual
 * bio infobox hasn't been edited yet.
 */
async function fetchOfficialIpl2027Roster(): Promise<{
  currentTeamByNormName: Map<string, IplTeamCode>;
  extraPlayedTeamByNormName: Map<string, IplTeamCode>;
}> {
  const currentTeamByNormName = new Map<string, IplTeamCode>();
  const extraPlayedTeamByNormName = new Map<string, IplTeamCode>();

  const teamCodeMap: Record<string, IplTeamCode> = {
    csk: 'CSK',
    dc: 'DC',
    gt: 'GT',
    kkr: 'KKR',
    lsg: 'LSG',
    mi: 'MI',
    pbks: 'PBKS',
    rr: 'RR',
    rcb: 'RCB',
    srh: 'SRH',
  };

  const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const extractCellName = (rawCell: string): string => {
    const raw = rawCell.split(/\s*\|\|\s*/)[0].trim();
    const sn = raw.match(/\{\{sortname\|([^|}]+)\|([^|}]+)/i);
    if (sn) return `${sn[1].trim()} ${sn[2].trim()}`.trim();
    const wl = raw.match(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/);
    if (wl) return wl[1].trim();
    return stripWikiMarkup(raw);
  };

  try {
    const params = new URLSearchParams({
      action: 'query',
      titles: 'List_of_2027_Indian_Premier_League_personnel_changes',
      prop: 'revisions',
      rvprop: 'content',
      redirects: '1',
      format: 'json',
      formatversion: '2',
    });
    const data = await fetchJsonWithRetry<{
      query?: {pages?: Array<{revisions?: Array<{content: string}>}>};
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);

    const content = data.query?.pages?.[0]?.revisions?.[0]?.content ?? '';
    if (!content) return {currentTeamByNormName, extraPlayedTeamByNormName};

    // 1. Parse all 10 official IPL 2027 retained/post-trade franchise tables
    const retStart = content.indexOf('==Player retention==');
    const retEnd = content.indexOf('==Auction==', retStart);
    if (retStart >= 0) {
      const section = content.slice(retStart, retEnd > retStart ? retEnd : undefined);
      for (const tbl of section.split(/\{\|\s*class="wikitable/).slice(1)) {
        const teamMatch = tbl.match(/IPL Team colors 1\|([a-z]+)/i);
        if (!teamMatch) continue;
        const team = teamCodeMap[teamMatch[1].toLowerCase()];
        if (!team) continue;

        for (const row of tbl.split(/\n\|-/)) {
          const m = row.match(/!\s*scope="row"\s*\|\s*(.+)/);
          if (!m) continue;
          const name = extractCellName(m[1]);
          if (name) {
            currentTeamByNormName.set(normName(name), team);
          }
        }
      }
    }

    // 2. Also capture official 2026->2027 trade source teams (e.g. Sam Curran played for RR in 2026 before trade to LSG)
    const officialTradeFromTeams: Array<[string, IplTeamCode]> = [
      ['rishabh pant', 'LSG'],
      ['kuldeep yadav', 'DC'],
      ['t natarajan', 'DC'],
      ['liam livingstone', 'SRH'],
      ['khaleel ahmed', 'CSK'],
      ['nathan ellis', 'CSK'],
      ['hardik pandya', 'MI'],
      ['arshdeep singh', 'PBKS'],
      ['harshal patel', 'SRH'],
      ['mohammed shami', 'LSG'],
      ['manimaran siddharth', 'LSG'],
      ['sam curran', 'RR'],
      ['gurnoor brar', 'GT'],
      ['suryansh shedge', 'PBKS'],
    ];
    for (const [k, fromTeam] of officialTradeFromTeams) {
      extraPlayedTeamByNormName.set(k, fromTeam);
    }

    console.log(
      `📋 Loaded ${currentTeamByNormName.size} official IPL 2027 retained/traded roster assignments from Wikipedia.\n`,
    );
  } catch (err) {
    console.warn('⚠️  Could not fetch IPL 2027 roster page:', err);
  }

  return {currentTeamByNormName, extraPlayedTeamByNormName};
}

function parseCareerMetrics(fields: Record<string, string>): {
  hasT20Stats: boolean;
  totalIntlMatches: number;
  totalT20Matches: number;
} {
  let hasT20Stats = false;
  let totalIntlMatches = 0;
  let totalT20Matches = 0;

  for (let i = 1; i <= 4; i++) {
    const col = stripWikiMarkup(fields[`column${i}`] ?? '').toUpperCase();
    const matches = parseStatNumber(fields[`matches${i}`]);
    if (!col) continue;

    if (/\bW?T20I?\b/.test(col) && matches > 0) {
      hasT20Stats = true;
      totalT20Matches += matches;
    }
    if (/\b(W?TEST|W?ODI|W?T20I)\b/.test(col)) {
      totalIntlMatches += matches;
    }
  }

  if (
    fields['t20idebutyear'] ||
    fields['wt20idebutyear'] ||
    fields['t20debutyear']
  ) {
    hasT20Stats = true;
  }

  return {hasT20Stats, totalIntlMatches, totalT20Matches};
}

async function batchFetchWikitext(
  titles: string[],
): Promise<Map<string, {resolvedTitle: string; wikitext: string; pageLength: number}>> {
  const result = new Map<string, {resolvedTitle: string; wikitext: string; pageLength: number}>();
  const batchSize = 50;

  for (let i = 0; i < titles.length; i += batchSize) {
    const batch = titles.slice(i, i + batchSize);
    const params = new URLSearchParams({
      action: 'query',
      titles: batch.join('|'),
      prop: 'revisions|info',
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
          length?: number;
          revisions?: Array<{content: string}>;
        }>;
      };
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);

    const normMap = new Map<string, string>();
    for (const n of data.query?.normalized ?? []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of data.query?.redirects ?? []) redirMap.set(r.from, r.to);

    const pageByTitle = new Map<string, {content: string; length: number}>();
    for (const p of data.query?.pages ?? []) {
      if (!p.missing && p.revisions?.[0]?.content) {
        pageByTitle.set(p.title, {
          content: p.revisions[0].content,
          length: p.length ?? 0,
        });
      }
    }

    for (const original of batch) {
      let cur = normMap.get(original) ?? original;
      cur = redirMap.get(cur) ?? cur;
      const hit = pageByTitle.get(cur);
      if (hit) {
        result.set(original, {
          resolvedTitle: cur,
          wikitext: hit.content,
          pageLength: hit.length,
        });
      }
    }

    if ((i / batchSize) % 5 === 4) {
      process.stdout.write(`  ...fetched ${Math.min(i + batchSize, titles.length)}/${titles.length}\n`);
    }
    await sleep(55);
  }

  return result;
}

async function searchWikiCricketerTitle(name: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: `"${name}" cricketer`,
      srlimit: '3',
      format: 'json',
      formatversion: '2',
    });
    const data = await fetchJsonWithRetry<{
      query?: {search?: Array<{title: string}>};
    }>(`https://en.wikipedia.org/w/api.php?${params.toString()}`);
    return data.query?.search?.[0]?.title ?? null;
  } catch {
    return null;
  }
}

async function run() {
  const players = JSON.parse(fs.readFileSync(PLAYERS_PATH, 'utf8')) as Cricketer[];
  console.log(`🔍 Starting LIVE Wikipedia fact audit across all ${players.length} players...\n`);

  // Pass 0: Fetch official IPL 2027 pre-auction retained & traded rosters
  const {currentTeamByNormName, extraPlayedTeamByNormName} = await fetchOfficialIpl2027Roster();

  // Pass 1: Fetch initial Wikipedia titles
  const titleById = new Map<string, string>();
  for (const p of players) {
    titleById.set(p.id, KNOWN_WIKI_TITLES[p.id] ?? p.name);
  }
  const wikiData = await batchFetchWikitext(Array.from(new Set(titleById.values())));

  // Pass 2: Any player whose page is missing OR lacks `Infobox cricketer` (disambiguation!) -> try `<Name> (cricketer)`
  const needCricketerSuffix = players.filter((p) => {
    const hit = wikiData.get(titleById.get(p.id)!);
    return !hit || !/infobox\s+cricketer/i.test(hit.wikitext);
  });

  console.log(`\nPass 2: Resolving ${needCricketerSuffix.length} disambiguation/missing titles via "(cricketer)"...`);
  if (needCricketerSuffix.length > 0) {
    const suffixTitles = needCricketerSuffix.map((p) => `${p.name} (cricketer)`);
    const suffixHits = await batchFetchWikitext(suffixTitles);
    for (const p of needCricketerSuffix) {
      const key = `${p.name} (cricketer)`;
      const hit = suffixHits.get(key);
      if (hit && /infobox\s+cricketer/i.test(hit.wikitext)) {
        titleById.set(p.id, key);
        wikiData.set(key, hit);
      }
    }
  }

  // Pass 3: Remaining unresolved -> try Wikipedia search `"<Name>" cricketer`
  const stillMissing = players.filter((p) => {
    const hit = wikiData.get(titleById.get(p.id)!);
    return !hit || !/infobox\s+cricketer/i.test(hit.wikitext);
  });
  console.log(`Pass 3: Searching Wikipedia for ${stillMissing.length} remaining edge-case titles...`);
  if (stillMissing.length > 0) {
    const searchResolved = new Map<string, string>();
    for (const p of stillMissing) {
      const foundTitle = await searchWikiCricketerTitle(p.name);
      if (foundTitle) {
        searchResolved.set(p.id, foundTitle);
      }
      await sleep(40);
    }
    if (searchResolved.size > 0) {
      const searchHits = await batchFetchWikitext(Array.from(new Set(searchResolved.values())));
      for (const [id, t] of searchResolved.entries()) {
        const hit = searchHits.get(t);
        if (hit && /infobox\s+cricketer/i.test(hit.wikitext)) {
          titleById.set(id, t);
          wikiData.set(t, hit);
        }
      }
    }
  }

  // Audit & Repair every single player
  const master: Record<string, VerifiedMasterRecord> = {};
  const changes = {
    birthYearFixed: [] as string[],
    deceasedFixed: [] as string[],
    battingHandFixed: [] as string[],
    roleFixed: [] as string[],
    countryFixed: [] as string[],
    primaryIplFixed: [] as string[],
    iplTeamsCleaned: [] as string[],
    t20ModeFixed: [] as string[],
    iplModeChanged: [] as string[],
    unresolved: [] as string[],
  };

  interface TempEntry {
    player: Cricketer;
    record: VerifiedMasterRecord;
  }
  const entries: TempEntry[] = [];

  for (const p of players) {
    const title = titleById.get(p.id)!;
    const hit = wikiData.get(title);
    const hasInfobox = Boolean(hit && /infobox\s+cricketer/i.test(hit.wikitext));
    if (!hasInfobox) {
      changes.unresolved.push(`${p.name} (tried: ${title})`);
    }

    const wikitext = hit?.wikitext ?? '';
    const fields = hasInfobox ? parseInfoboxFields(wikitext) : {};

    // Homonym guard: reject Wikipedia page if birthYear differs wildly (> 3 years) from known player
    const dobCandidate = parseExactDate(fields['birth_date']);
    const isHomonymMismatch = Boolean(dobCandidate && Math.abs(dobCandidate.year - p.birthYear) > 3);
    const validInfobox = hasInfobox && !isHomonymMismatch;
    if (isHomonymMismatch) {
      changes.unresolved.push(`${p.name} (homonym mismatch: wiki ${dobCandidate?.year} vs ${p.birthYear})`);
    }

    const isFemale =
      /women's (test|odi|t20|cricket|premier league)/i.test(wikitext) ||
      (fields['female'] ?? '').toLowerCase() === 'yes' ||
      /women/i.test(fields['country'] ?? '');

    // 1. Birth Date & Year
    const dob = validInfobox ? dobCandidate : null;
    const birthYear = dob?.year ?? p.birthYear;
    const birthDate = dob?.isoDate;
    if (dob && dob.year !== p.birthYear) {
      changes.birthYearFixed.push(`${p.name}: ${p.birthYear} -> ${dob.year}`);
    }

    // 2. Death Date & Year
    const dod = validInfobox ? parseExactDate(fields['death_date']) : null;
    const deceasedYear = dod?.year ?? p.deceasedYear;
    const deathDate = dod?.isoDate;
    if (dod && dod.year !== p.deceasedYear) {
      changes.deceasedFixed.push(`${p.name}: ${p.deceasedYear ?? 'alive'} -> ${dod.year}`);
    }

    // 3. Batting Hand
    const parsedHand = validInfobox ? parseBattingHand(fields['batting']) : null;
    const battingHand = parsedHand ?? p.battingHand;
    if (parsedHand && parsedHand !== p.battingHand) {
      changes.battingHandFixed.push(`${p.name}: ${p.battingHand} -> ${parsedHand}`);
    }

    // 4. Role (with explicit curated overrides for iconic part-time keepers/all-rounders)
    const ICONIC_ROLE_OVERRIDES: Record<string, PlayerRole> = {
      'ab-de-villiers': 'Batsman',
      'ruturaj-gaikwad': 'Batsman',
      'ambati-rayudu': 'Batsman',
      'chris-gayle': 'Batsman',
      'mitchell-marsh': 'All-Rounder',
      'rashid-khan': 'Bowler',
      'harshal-patel': 'Bowler',
      'piyush-chawla': 'Bowler',
      'ajit-agarkar': 'Bowler',
      'hanuma-vihari': 'Batsman',
      'nitish-rana': 'Batsman',
      'ajay-jadeja': 'Batsman',
      'shardul-thakur': 'All-Rounder',
      'syed-kirmani': 'Wicketkeeper',
      'yogesh-takawale': 'Wicketkeeper',
      'yuvraj-singh': 'All-Rounder',
      'viv-richards': 'Batsman',
      'wasim-akram': 'Bowler',
      'tilak-varma': 'Batsman',
      'sunil-narine': 'All-Rounder',
      'tillakaratne-dilshan': 'All-Rounder',
      'glenn-phillips': 'All-Rounder',
    };
    const role =
      ICONIC_ROLE_OVERRIDES[p.id] ?? (validInfobox ? parseRole(fields, wikitext, p.role) : p.role);
    if (role !== p.role) {
      changes.roleFixed.push(`${p.name}: ${p.role} -> ${role}`);
    }

    // 5. Country (with explicit override for multi-nation icons like Eoin Morgan -> ENG)
    const ICONIC_COUNTRY_OVERRIDES: Record<string, CountryCode> = {
      'eoin-morgan': 'ENG',
    };
    const country =
      ICONIC_COUNTRY_OVERRIDES[p.id] ?? (validInfobox ? parseCountry(fields, p.country) : p.country);
    if (country !== p.country) {
      changes.countryFixed.push(`${p.name}: ${p.country} -> ${country}`);
    }

    // 6. IPL Team & IPL Teams (strictly verified <= 2026 match eligibility + up-to-the-minute official IPL 2027 retained/traded current team)
    const iplParsed = validInfobox
      ? parseVerifiedIplStints(fields, isFemale)
      : {
          primaryTeam: p.iplTeam,
          allTeams: p.iplTeams,
          totalIplSeasons: p.iplTeam === 'None' ? 0 : 1,
          hasPlayedUpTo2026: p.iplTeam !== 'None',
          leagues: p.leagues ?? [],
        };

    // Known genuine IPL T20 globetrotters whose short IPL stints were trimmed from Wikipedia Infobox club lists
    const VERIFIED_GLOBETROTTER_IPL: Record<string, {primary: IplTeamCode; teams: IplTeamCode[]}> = {
      'chris-lynn': {primary: 'KKR', teams: ['KKR', 'MI']},
      'alex-hales': {primary: 'SRH', teams: ['SRH']},
      'jason-roy': {primary: 'KKR', teams: ['KKR', 'SRH', 'DC']},
      'sherfane-rutherford': {primary: 'MI', teams: ['MI', 'GT', 'DC', 'RCB']},
      'james-neesham': {primary: 'MI', teams: ['MI', 'PBKS', 'DC', 'RR']},
      'michael-bracewell': {primary: 'RCB', teams: ['RCB']},
      'tabraiz-shamsi': {primary: 'RCB', teams: ['RCB', 'RR']},
      'shoaib-malik': {primary: 'DC', teams: ['DC']},
      'mohammad-asif': {primary: 'DC', teams: ['DC']},
      'farveez-maharoof': {primary: 'DC', teams: ['DC']},
      'dilshan-madushanka': {primary: 'MI', teams: ['MI']},
    };

    let iplTeam = iplParsed.primaryTeam;
    let iplTeams = [...iplParsed.allTeams];
    let totalIplSeasons = iplParsed.totalIplSeasons;
    let hasPlayedIpl = iplParsed.hasPlayedUpTo2026;
    const leagues = new Set(iplParsed.leagues);

    if (iplTeam === 'None' && VERIFIED_GLOBETROTTER_IPL[p.id]) {
      iplTeam = VERIFIED_GLOBETROTTER_IPL[p.id].primary;
      iplTeams = [...VERIFIED_GLOBETROTTER_IPL[p.id].teams];
      totalIplSeasons = Math.max(1, iplTeams.length);
      hasPlayedIpl = true;
      leagues.add('IPL');
    }

    // Apply official IPL 2027 retained/traded current team ONLY for established IPL players (hasPlayedIpl === true)
    // so uncapped/0-match squad players (like Brydon Carse) are never falsely entered into IPL Mode.
    const normalizedName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const official2027Team = currentTeamByNormName.get(normalizedName);
    const officialTradeFromTeam = extraPlayedTeamByNormName.get(normalizedName);
    if (hasPlayedIpl && !isFemale && official2027Team) {
      iplTeam = official2027Team;
      const merged: IplTeamCode[] = [official2027Team];
      if (officialTradeFromTeam && !merged.includes(officialTradeFromTeam)) {
        merged.push(officialTradeFromTeam);
      }
      for (const t of iplTeams) {
        if (t !== 'None' && !merged.includes(t)) {
          merged.push(t);
        }
      }
      iplTeams = merged;
      leagues.add('IPL');
    }

    if (iplTeam !== p.iplTeam) {
      changes.primaryIplFixed.push(`${p.name}: ${p.iplTeam} -> ${iplTeam}`);
    }
    const oldSet = [...p.iplTeams].sort().join(',');
    const newSet = [...iplTeams].sort().join(',');
    if (oldSet !== newSet) {
      changes.iplTeamsCleaned.push(`${p.name}: [${oldSet}] -> [${newSet}]`);
    }

    // 7. Bowling style & Career metrics & 4 Modes
    const bowlingStyle = validInfobox ? (cleanBowlingStyle(fields['bowling']) ?? p.bowlingStyle) : p.bowlingStyle;
    const metrics = validInfobox ? parseCareerMetrics(fields) : {hasT20Stats: p.modes.includes('t20'), totalIntlMatches: 0, totalT20Matches: 0};

    const isIpl = iplTeam !== 'None' && birthYear >= 1968 && !isFemale;
    const isT20 =
      birthYear >= 1965 &&
      (metrics.hasT20Stats || isIpl || leagues.size > 0);

    const modes: CricketModeId[] = [];
    if (isIpl) modes.push('ipl');
    if (isT20) modes.push('t20');
    if (country === 'IND') {
      modes.push('india');
    } else {
      modes.push('international');
    }

    // Ensure leagues array uses updated set
    iplParsed.leagues = Array.from(leagues);
    iplParsed.totalIplSeasons = totalIplSeasons;

    if (p.modes.includes('t20') !== isT20) {
      changes.t20ModeFixed.push(`${p.name}: t20 ${p.modes.includes('t20')} -> ${isT20}`);
    }
    if (p.modes.includes('ipl') !== isIpl) {
      changes.iplModeChanged.push(`${p.name}: ipl ${p.modes.includes('ipl')} -> ${isIpl}`);
    }

    // 8. Objective Prominence Score for 3-tier Difficulty (Starter / Mid Watcher / Ball Knower)
    const pageLen = hit?.pageLength ?? 8000;
    const prominenceScore = Math.round(
      metrics.totalIntlMatches * 1.4 +
        iplParsed.totalIplSeasons * 28 +
        metrics.totalT20Matches * 0.35 +
        Math.min(pageLen / 400, 140) +
        (GUARANTEED_STARTERS.has(p.id) ? 1000 : 0),
    );

    const record: VerifiedMasterRecord = {
      wikiTitle: hit?.resolvedTitle ?? title,
      ...(birthDate ? {birthDate} : {}),
      birthYear,
      ...(deathDate ? {deathDate} : {}),
      ...(deceasedYear ? {deceasedYear} : {}),
      battingHand,
      role,
      country,
      iplTeam,
      iplTeams,
      ...(bowlingStyle ? {bowlingStyle} : {}),
      leagues: iplParsed.leagues,
      modes,
      difficulty: 'knower', // assigned below via balanced thresholds
      prominenceScore,
    };

    entries.push({player: p, record});
  }

  // Assign 3 clean, balanced difficulty tiers:
  // - Starter ('starter'): Guaranteed superstars + top prominence icons (~180-200 players)
  // - Mid Watcher ('mid'): Well-known active starters, solid international regulars & multi-season IPL players (~320-340 players)
  // - Ball Knower ('knower'): Deep cuts, domestic/niche/retired players (~460-500 players)
  entries.sort((a, b) => b.record.prominenceScore - a.record.prominenceScore);

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (GUARANTEED_STARTERS.has(e.player.id) || i < 190) {
      e.record.difficulty = 'starter';
    } else if (i < 530) {
      e.record.difficulty = 'mid';
    } else {
      e.record.difficulty = 'knower';
    }
    master[e.player.id] = e.record;
  }

  fs.writeFileSync(OUT_MASTER, JSON.stringify(master, null, 2), 'utf8');

  // Compute tier counts per mode
  const tierSummary: Record<CricketModeId, Record<Difficulty, number>> = {
    ipl: {starter: 0, mid: 0, watcher: 0, knower: 0},
    t20: {starter: 0, mid: 0, watcher: 0, knower: 0},
    india: {starter: 0, mid: 0, watcher: 0, knower: 0},
    international: {starter: 0, mid: 0, watcher: 0, knower: 0},
  };
  const overallTiers: Record<Difficulty, number> = {starter: 0, mid: 0, watcher: 0, knower: 0};
  let exactDobCount = 0;

  for (const e of entries) {
    overallTiers[e.record.difficulty]++;
    if (e.record.birthDate) exactDobCount++;
    for (const m of e.record.modes) {
      tierSummary[m][e.record.difficulty]++;
    }
  }

  const auditReport = {
    auditedAt: new Date().toISOString(),
    totalPlayers: players.length,
    resolvedWithInfobox: players.length - changes.unresolved.length,
    exactBirthDateCoverage: exactDobCount,
    fixesApplied: {
      birthYearFixed: changes.birthYearFixed.length,
      deceasedFixed: changes.deceasedFixed.length,
      battingHandFixed: changes.battingHandFixed.length,
      roleFixed: changes.roleFixed.length,
      countryFixed: changes.countryFixed.length,
      primaryIplFixed: changes.primaryIplFixed.length,
      iplTeamsCleaned: changes.iplTeamsCleaned.length,
      t20ModeFixed: changes.t20ModeFixed.length,
      iplModeChanged: changes.iplModeChanged.length,
    },
    difficultyTiers: overallTiers,
    difficultyByMode: tierSummary,
    samples: {
      birthYearFixed: changes.birthYearFixed.slice(0, 20),
      deceasedFixed: changes.deceasedFixed.slice(0, 20),
      battingHandFixed: changes.battingHandFixed.slice(0, 25),
      roleFixed: changes.roleFixed.slice(0, 25),
      countryFixed: changes.countryFixed.slice(0, 20),
      primaryIplFixed: changes.primaryIplFixed.slice(0, 35),
      iplModeChanged: changes.iplModeChanged.slice(0, 25),
      t20ModeFixed: changes.t20ModeFixed.slice(0, 20),
      unresolved: changes.unresolved,
    },
  };

  fs.writeFileSync(OUT_AUDIT, JSON.stringify(auditReport, null, 2), 'utf8');

  console.log('\n=== FULL 1,000-PLAYER WIKIPEDIA AUDIT & REPAIR SUMMARY ===');
  console.log(`Infobox cricketer verified: ${auditReport.resolvedWithInfobox}/${players.length}`);
  console.log(`Exact birth dates (YYYY-MM-DD): ${exactDobCount}/${players.length}`);
  console.log('Fixes applied:', JSON.stringify(auditReport.fixesApplied, null, 2));
  console.log('Overall 3-tier distribution:', JSON.stringify(overallTiers));
  console.log('Per-mode 3-tier distribution:', JSON.stringify(tierSummary, null, 2));
  if (changes.unresolved.length > 0) {
    console.log('⚠️  Unresolved:', changes.unresolved.join(', '));
  }
  console.log(`✅ Wrote ${OUT_MASTER} & ${OUT_AUDIT}`);
}

run().catch((err) => {
  console.error('❌ Audit failed:', err);
  process.exit(1);
});
