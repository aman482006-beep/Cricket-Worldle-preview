import {useId} from 'react';
import type {CountryCode, Cricketer, PlayerRole} from '../types/cricket';
import {COUNTRY_META} from '../engine/metadata';

type HairStyle =
  | 'spiky'
  | 'fade'
  | 'parted'
  | 'swept'
  | 'curly'
  | 'long'
  | 'buzz'
  | 'dreads'
  | 'turban'
  | 'cap';

type BeardStyle = 'none' | 'stubble' | 'full' | 'mustache' | 'goatee' | 'trimmed';

type EyewearStyle = 'none' | 'shades' | 'glasses';

type ExpressionStyle = 'smile' | 'confident' | 'focused';

interface CharacterTraits {
  skin: string;
  skinShadow: string;
  hairColor: string;
  hairHighlight: string;
  hairStyle: HairStyle;
  beardStyle: BeardStyle;
  eyewear: EyewearStyle;
  expression: ExpressionStyle;
  zincStripe?: boolean;
  blondeTips?: boolean;
  jawWidth: number; // -2 to +2
  browThickness: number; // 1.8 to 2.8
  bgTint: string;
  bgTintEnd: string;
}

// Curated skin palettes (natural warm spectrum)
const SKIN_TONES = [
  {skin: '#F6D5BE', shadow: '#E2B698'}, // 0: fair warm
  {skin: '#EDC1A0', shadow: '#D4A17C'}, // 1: light-medium warm
  {skin: '#DDA47B', shadow: '#C1845A'}, // 2: golden tan / olive
  {skin: '#C98A5E', shadow: '#AB6C41'}, // 3: warm brown
  {skin: '#B37349', shadow: '#945732'}, // 4: rich brown
  {skin: '#8C5332', shadow: '#6E3D21'}, // 5: deep brown
  {skin: '#6B3D24', shadow: '#4F2A16'}, // 6: espresso
] as const;

const COUNTRY_SKIN_INDICES: Record<CountryCode, readonly number[]> = {
  IND: [2, 3, 4],
  PAK: [1, 2, 3],
  SL: [3, 4, 5],
  BAN: [2, 3, 4],
  AFG: [1, 2, 3],
  AUS: [0, 1],
  ENG: [0, 1, 2],
  NZ: [0, 1, 2],
  SA: [0, 1, 4, 5],
  WI: [4, 5, 6],
  ZIM: [4, 5, 6],
  IRE: [0, 1],
};

const COUNTRY_HAIR_COLORS: Record<CountryCode, readonly string[]> = {
  IND: ['#18181B', '#231F20', '#1E1B18'],
  PAK: ['#18181B', '#231F20'],
  SL: ['#18181B', '#201D1E'],
  BAN: ['#18181B', '#231F20'],
  AFG: ['#18181B', '#27201C'],
  AUS: ['#4A3525', '#785634', '#2A211B', '#9E7743'],
  ENG: ['#3E2C20', '#6B4C30', '#8C562E', '#231E1C'],
  NZ: ['#3B2A1E', '#5E4229', '#221E1C'],
  SA: ['#2D221B', '#5C4028', '#18181B'],
  WI: ['#171717', '#201C1A'],
  ZIM: ['#171717', '#221E1C'],
  IRE: ['#5A3820', '#8A4F28', '#33251C'],
};

interface PartialOverride {
  skinIdx?: number;
  hairColor?: string;
  hairStyle?: HairStyle;
  beardStyle?: BeardStyle;
  eyewear?: EyewearStyle;
  expression?: ExpressionStyle;
  zincStripe?: boolean;
  blondeTips?: boolean;
  jawWidth?: number;
}

// Hand-tuned recognizable likenesses for iconic cricket stars & legends
const SIGNATURE_PLAYERS: Record<string, PartialOverride> = {
  'virat-kohli': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'full',
    expression: 'confident',
    jawWidth: 0,
  },
  'ms-dhoni': {
    skinIdx: 3,
    hairColor: '#1B1918',
    hairStyle: 'long',
    beardStyle: 'stubble',
    expression: 'smile',
    jawWidth: 1,
  },
  'rohit-sharma': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'full',
    expression: 'smile',
    jawWidth: 2,
  },
  'sachin-tendulkar': {
    skinIdx: 2,
    hairColor: '#1F1D1C',
    hairStyle: 'curly',
    beardStyle: 'none',
    expression: 'smile',
    jawWidth: 0,
  },
  'jasprit-bumrah': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'trimmed',
    expression: 'focused',
  },
  'hardik-pandya': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    eyewear: 'shades',
    expression: 'confident',
  },
  'ravindra-jadeja': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'full',
    eyewear: 'shades',
    expression: 'confident',
  },
  'shubman-gill': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'stubble',
    expression: 'smile',
  },
  'suryakumar-yadav': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    eyewear: 'shades',
    expression: 'confident',
  },
  'rishabh-pant': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'stubble',
    expression: 'smile',
    jawWidth: 1,
  },
  'kl-rahul': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'full',
    expression: 'focused',
  },
  'shreyas-iyer': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'trimmed',
    expression: 'confident',
  },
  'shikhar-dhawan': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'buzz',
    beardStyle: 'mustache',
    expression: 'smile',
  },
  'harbhajan-singh': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'turban',
    beardStyle: 'full',
    expression: 'confident',
  },
  'arshdeep-singh': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'turban',
    beardStyle: 'full',
    expression: 'smile',
  },
  'yuvraj-singh': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'trimmed',
    expression: 'confident',
  },
  'sourav-ganguly': {
    skinIdx: 2,
    hairColor: '#232020',
    hairStyle: 'parted',
    beardStyle: 'none',
    expression: 'confident',
  },
  'rahul-dravid': {
    skinIdx: 2,
    hairColor: '#262424',
    hairStyle: 'parted',
    beardStyle: 'none',
    expression: 'focused',
  },
  'virender-sehwag': {
    skinIdx: 3,
    hairColor: '#1F1D1C',
    hairStyle: 'buzz',
    beardStyle: 'none',
    expression: 'smile',
    jawWidth: 1,
  },
  'gautam-gambhir': {
    skinIdx: 2,
    hairColor: '#1D1C1C',
    hairStyle: 'fade',
    beardStyle: 'stubble',
    expression: 'focused',
  },
  'anil-kumble': {
    skinIdx: 3,
    hairColor: '#262424',
    hairStyle: 'parted',
    beardStyle: 'none',
    eyewear: 'glasses',
    expression: 'focused',
  },
  'kapil-dev': {
    skinIdx: 3,
    hairColor: '#2C2A29',
    hairStyle: 'curly',
    beardStyle: 'mustache',
    expression: 'smile',
  },
  'sunil-gavaskar': {
    skinIdx: 3,
    hairColor: '#4A4B4E',
    hairStyle: 'parted',
    beardStyle: 'mustache',
    expression: 'smile',
  },
  'ravichandran-ashwin': {
    skinIdx: 4,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    expression: 'focused',
  },
  'mohammed-shami': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'buzz',
    beardStyle: 'full',
    expression: 'focused',
  },
  'mohammed-siraj': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'full',
    expression: 'confident',
  },
  'yashasvi-jaiswal': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'none',
    expression: 'smile',
  },
  'rinku-singh': {
    skinIdx: 3,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'none',
    expression: 'confident',
    jawWidth: 2,
  },
  'sanju-samson': {
    skinIdx: 4,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'trimmed',
    expression: 'smile',
  },
  'yuzvendra-chahal': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'spiky',
    beardStyle: 'stubble',
    expression: 'smile',
    jawWidth: -2,
  },
  'pat-cummins': {
    skinIdx: 0,
    hairColor: '#4B3624',
    hairStyle: 'parted',
    beardStyle: 'stubble',
    expression: 'smile',
  },
  'steve-smith': {
    skinIdx: 0,
    hairColor: '#7A5B36',
    hairStyle: 'parted',
    beardStyle: 'none',
    expression: 'focused',
  },
  'glenn-maxwell': {
    skinIdx: 0,
    hairColor: '#5B4026',
    hairStyle: 'swept',
    beardStyle: 'trimmed',
    expression: 'confident',
  },
  'david-warner': {
    skinIdx: 0,
    hairColor: '#4E3A28',
    hairStyle: 'fade',
    beardStyle: 'stubble',
    expression: 'confident',
  },
  'travis-head': {
    skinIdx: 0,
    hairColor: '#6E4B2B',
    hairStyle: 'swept',
    beardStyle: 'mustache',
    expression: 'confident',
  },
  'mitchell-starc': {
    skinIdx: 0,
    hairColor: '#3B2C20',
    hairStyle: 'parted',
    beardStyle: 'stubble',
    expression: 'focused',
  },
  'shane-warne': {
    skinIdx: 0,
    hairColor: '#C9A45C',
    hairStyle: 'spiky',
    beardStyle: 'none',
    zincStripe: true,
    expression: 'confident',
  },
  'ricky-ponting': {
    skinIdx: 0,
    hairColor: '#443222',
    hairStyle: 'fade',
    beardStyle: 'none',
    expression: 'focused',
  },
  'ben-stokes': {
    skinIdx: 0,
    hairColor: '#9C5B2B',
    hairStyle: 'fade',
    beardStyle: 'full',
    expression: 'focused',
  },
  'joe-root': {
    skinIdx: 0,
    hairColor: '#694C32',
    hairStyle: 'parted',
    beardStyle: 'stubble',
    expression: 'smile',
  },
  'jos-buttler': {
    skinIdx: 0,
    hairColor: '#4A3624',
    hairStyle: 'swept',
    beardStyle: 'stubble',
    expression: 'smile',
  },
  'jofra-archer': {
    skinIdx: 5,
    hairColor: '#171717',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    expression: 'confident',
  },
  'ab-de-villiers': {
    skinIdx: 0,
    hairColor: '#4A3828',
    hairStyle: 'buzz',
    beardStyle: 'stubble',
    expression: 'smile',
  },
  'kagiso-rabada': {
    skinIdx: 5,
    hairColor: '#171717',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    expression: 'focused',
  },
  'dale-steyn': {
    skinIdx: 0,
    hairColor: '#4D3A29',
    hairStyle: 'fade',
    beardStyle: 'stubble',
    expression: 'focused',
  },
  'kane-williamson': {
    skinIdx: 0,
    hairColor: '#3A2A1E',
    hairStyle: 'parted',
    beardStyle: 'full',
    expression: 'smile',
  },
  'chris-gayle': {
    skinIdx: 6,
    hairColor: '#171717',
    hairStyle: 'dreads',
    beardStyle: 'goatee',
    eyewear: 'shades',
    expression: 'confident',
  },
  'andre-russell': {
    skinIdx: 5,
    hairColor: '#171717',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    blondeTips: true,
    expression: 'confident',
  },
  'sunil-narine': {
    skinIdx: 4,
    hairColor: '#171717',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    expression: 'focused',
  },
  'lasith-malinga': {
    skinIdx: 4,
    hairColor: '#1A1817',
    hairStyle: 'curly',
    beardStyle: 'goatee',
    blondeTips: true,
    expression: 'confident',
  },
  'babar-azam': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'swept',
    beardStyle: 'trimmed',
    expression: 'focused',
  },
  'shaheen-afridi': {
    skinIdx: 1,
    hairColor: '#1A1817',
    hairStyle: 'swept',
    beardStyle: 'full',
    expression: 'focused',
  },
  'rashid-khan': {
    skinIdx: 2,
    hairColor: '#18181B',
    hairStyle: 'fade',
    beardStyle: 'trimmed',
    expression: 'smile',
  },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getCharacterTraits(player: Cricketer, neutral: boolean): CharacterTraits {
  const h1 = hashString(player.id);
  const h2 = hashString(`${player.id}-face`);
  const h3 = hashString(`${player.id}-style`);
  const override = SIGNATURE_PLAYERS[player.id];

  // Neutral mode hides country-correlated skin/jersey hints in the search dropdown
  const countrySkins = neutral ? [1, 2, 3, 4] : COUNTRY_SKIN_INDICES[player.country];
  const skinIdx = override?.skinIdx ?? countrySkins[h1 % countrySkins.length];
  const skinTone = SKIN_TONES[skinIdx] ?? SKIN_TONES[2];

  const hairPool = neutral ? ['#1E1E22', '#3B2C20'] : COUNTRY_HAIR_COLORS[player.country];
  let hairColor = override?.hairColor ?? hairPool[h2 % hairPool.length];
  let hairHighlight = '#3F3F46';

  // Subtle silver temples for vintage legends born before 1972
  if (player.birthYear < 1972 && !override?.hairColor) {
    hairColor = '#3A3B3E';
    hairHighlight = '#94A3B8';
  } else if (hairColor.startsWith('#1') || hairColor.startsWith('#2')) {
    hairHighlight = '#3F3F46';
  } else {
    hairHighlight = '#A37B4E';
  }

  const defaultHairStyles: HairStyle[] = [
    'spiky',
    'fade',
    'parted',
    'swept',
    'curly',
    'buzz',
    'cap',
  ];
  const hairStyle: HairStyle = override?.hairStyle ?? defaultHairStyles[h3 % defaultHairStyles.length];

  const defaultBeards: BeardStyle[] = ['none', 'stubble', 'trimmed', 'full', 'mustache', 'goatee'];
  const beardStyle: BeardStyle =
    override?.beardStyle ??
    (player.birthYear >= 2001
      ? (['none', 'stubble', 'trimmed'] as BeardStyle[])[h2 % 3]
      : defaultBeards[(h2 >> 3) % defaultBeards.length]);

  const eyewear: EyewearStyle = override?.eyewear ?? 'none';
  const expressions: ExpressionStyle[] = ['smile', 'confident', 'focused'];
  const expression: ExpressionStyle =
    override?.expression ?? expressions[(h3 >> 4) % expressions.length];

  const jawWidth = override?.jawWidth ?? ((h1 >> 6) % 5) - 2;
  const browThickness = 1.9 + ((h2 >> 5) % 4) * 0.25;

  const countryMeta = COUNTRY_META[player.country];
  const bgTint = neutral ? '#E2EBF6' : `${countryMeta.jerseyBg}22`;
  const bgTintEnd = neutral ? '#CBD8E8' : `${countryMeta.jerseyBg}44`;

  return {
    skin: skinTone.skin,
    skinShadow: skinTone.shadow,
    hairColor,
    hairHighlight,
    hairStyle,
    beardStyle,
    eyewear,
    expression,
    zincStripe: override?.zincStripe,
    blondeTips: override?.blondeTips,
    jawWidth,
    browThickness,
    bgTint,
    bgTintEnd,
  };
}

function RoleProp({role, accent}: {role: PlayerRole; accent: string}) {
  if (role === 'Batsman') {
    return (
      <g className="avatar-prop-sway" transform="translate(88, 66)">
        <rect x="8" y="-12" width="4" height="16" rx="2" fill="#1E293B" />
        <rect x="5" y="2" width="10" height="32" rx="3" fill="#E6B980" stroke="#9A6B38" strokeWidth="1.2" />
        <path d="M10 4 L10 31" stroke="#C59355" strokeWidth="1.2" />
        <rect x="5.5" y="13" width="9" height="4" fill={accent} opacity="0.9" />
      </g>
    );
  }
  if (role === 'Bowler') {
    return (
      <g className="avatar-ball-float" transform="translate(97, 82)">
        <circle cx="0" cy="0" r="9.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.2" />
        <path
          d="M-6 -6.5 C-1 -2, -1 2, -6 6.5 M6 -6.5 C1 -2, 1 2, 6 6.5"
          stroke="#FFFFFF"
          strokeWidth="1.3"
          strokeDasharray="2 1.6"
          fill="none"
        />
        <circle cx="-3" cy="-3.5" r="2" fill="#FCA5A5" opacity="0.6" />
      </g>
    );
  }
  if (role === 'Wicketkeeper') {
    return (
      <g className="avatar-prop-sway" transform="translate(86, 72)">
        <rect x="2" y="4" width="16" height="18" rx="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.4" />
        <rect x="4" y="16" width="12" height="5" rx="2" fill={accent} />
        <path d="M6 6 L6 12 M10 5 L10 12 M14 6 L14 12" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    );
  }
  // All-Rounder: mini bat + cricket ball
  return (
    <g transform="translate(86, 68)">
      <g className="avatar-prop-sway">
        <rect x="9" y="-6" width="3.5" height="12" rx="1.5" fill="#1E293B" />
        <rect x="6.5" y="5" width="8.5" height="24" rx="2.5" fill="#E6B980" stroke="#9A6B38" strokeWidth="1.1" />
      </g>
      <g className="avatar-ball-float" transform="translate(18, 22)">
        <circle cx="0" cy="0" r="6.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
        <path d="M-4 -4 C-1 -1, -1 1, -4 4" stroke="#FFFFFF" strokeWidth="1" fill="none" />
      </g>
    </g>
  );
}

interface AnimatedCricketerAvatarProps {
  player: Cricketer;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  neutral?: boolean;
  className?: string;
}

export function AnimatedCricketerAvatar({
  player,
  size = 'md',
  neutral = false,
  className = '',
}: AnimatedCricketerAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const traits = getCharacterTraits(player, neutral);
  const countryMeta = COUNTRY_META[player.country];
  const hash = hashString(player.id);

  // Per-player staggered blink & bob offsets so rows of characters feel organic
  const blinkDelay = `${((hash % 32) * 0.14).toFixed(2)}s`;
  const bobDelay = `${(((hash >> 4) % 24) * 0.13).toFixed(2)}s`;

  const jerseyMain = neutral ? '#475569' : countryMeta.jerseyBg;
  const jerseyAccent = neutral ? '#94A3B8' : countryMeta.jerseyAccent;
  const showProps = !neutral && (size === 'md' || size === 'lg');

  const faceLeft = 36 - traits.jawWidth * 0.7;
  const faceRight = 84 + traits.jawWidth * 0.7;
  const faceWidth = faceRight - faceLeft;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={neutral ? undefined : `${player.name} illustrated avatar`}
      aria-hidden={neutral || undefined}
      className={`w-full h-full block select-none ${className}`}
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={neutral ? '#E8EFF7' : '#F0F6FE'} />
          <stop offset="100%" stopColor={neutral ? '#D4E0EE' : '#DCE9FA'} />
        </linearGradient>
        <radialGradient id={`halo-${uid}`} cx="50%" cy="42%" r="52%">
          <stop offset="0%" stopColor={jerseyMain} stopOpacity={neutral ? '0.12' : '0.24'} />
          <stop offset="100%" stopColor={jerseyMain} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`clip-${uid}`}>
          <rect x="0" y="0" width="120" height="120" rx="16" />
        </clipPath>
      </defs>

      <g clipPath={`url(#clip-${uid})`}>
        {/* Crisp light stadium-tinted backdrop */}
        <rect x="0" y="0" width="120" height="120" fill={`url(#bg-${uid})`} />
        <circle cx="60" cy="54" r="54" fill={`url(#halo-${uid})`} />

        {/* Subtle celebration sparkles on large portrait reveals */}
        {size === 'lg' && !neutral && (
          <g fill={jerseyAccent} opacity="0.7">
            <circle cx="18" cy="24" r="2.2" className="avatar-sparkle" style={{animationDelay: '0.2s'}} />
            <circle cx="102" cy="20" r="2.6" className="avatar-sparkle" style={{animationDelay: '1.1s'}} />
            <circle cx="106" cy="46" r="1.8" className="avatar-sparkle" style={{animationDelay: '0.7s'}} />
          </g>
        )}

        {/* Back hair layer for long hair / dreads */}
        {traits.hairStyle === 'long' && (
          <path
            d="M31 44 C26 62, 27 82, 34 94 L86 94 C93 82, 94 62, 89 44 Z"
            fill={traits.hairColor}
            className="avatar-head-bob"
            style={{animationDelay: bobDelay}}
          />
        )}
        {traits.hairStyle === 'dreads' && (
          <g
            fill={traits.hairColor}
            stroke="#09090B"
            strokeWidth="0.9"
            className="avatar-head-bob"
            style={{animationDelay: bobDelay}}
          >
            <rect x="26" y="42" width="7" height="46" rx="3.5" />
            <rect x="32" y="46" width="6.5" height="48" rx="3.2" />
            <rect x="81.5" y="46" width="6.5" height="48" rx="3.2" />
            <rect x="87" y="42" width="7" height="46" rx="3.5" />
          </g>
        )}

        {/* Animated Torso & Cricket Jersey */}
        <g className="avatar-torso-breathe" style={{animationDelay: bobDelay}}>
          {/* Shoulders / Jersey base */}
          <path
            d="M14 122 C16 96, 30 88, 46 86 L74 86 C90 88, 104 96, 106 122 Z"
            fill={jerseyMain}
          />
          {/* Jersey shoulder piping / accent stripe */}
          <path
            d="M22 103 C34 95, 45 92, 52 92 L68 92 C75 92, 86 95, 98 103"
            fill="none"
            stroke={jerseyAccent}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.92"
          />
          {/* Cricket Collar & V-neck */}
          <path d="M47 86 L60 101 L73 86 Z" fill={traits.skinShadow} />
          <path
            d="M44 86 L55 98 L49 101 L39 89 Z M76 86 L65 98 L71 101 L81 89 Z"
            fill={jerseyAccent}
          />
          {/* Jersey chest emblem dot */}
          {!neutral && (
            <circle cx="77" cy="107" r="3.4" fill={jerseyAccent} opacity="0.95" />
          )}
          {/* Neck */}
          <path d="M51 74 L69 74 L68 91 C63 94, 57 94, 52 91 Z" fill={traits.skinShadow} />
        </g>

        {/* Animated Head Group */}
        <g className="avatar-head-bob" style={{animationDelay: bobDelay}}>
          {/* Ears */}
          <ellipse cx={faceLeft - 1} cy="56" rx="4.5" ry="6.5" fill={traits.skinShadow} />
          <ellipse cx={faceRight + 1} cy="56" rx="4.5" ry="6.5" fill={traits.skinShadow} />

          {/* Head / Face contour */}
          <rect
            x={faceLeft}
            y="26"
            width={faceWidth}
            height="56"
            rx="22"
            fill={traits.skin}
          />

          {/* Subtle chin shading */}
          <path
            d={`M${faceLeft + 8} 72 Q60 84 ${faceRight - 8} 72 Q60 79 ${faceLeft + 8} 72 Z`}
            fill={traits.skinShadow}
            opacity="0.35"
          />

          {/* Iconic white cricket zinc sunscreen stripe (e.g. Shane Warne) */}
          {traits.zincStripe && (
            <path
              d="M44 59 Q60 62 76 59 L74 63 Q60 65.5 46 63 Z"
              fill="#FFFFFF"
              opacity="0.88"
            />
          )}

          {/* Facial Hair Layer */}
          {traits.beardStyle === 'stubble' && (
            <path
              d={`M${faceLeft + 2} 58 C${faceLeft + 2} 76, 46 82, 60 82 C74 82, ${faceRight - 2} 76, ${faceRight - 2} 58 L${faceRight - 5} 62 C${faceRight - 6} 73, 71 77, 60 77 C49 77, ${faceLeft + 6} 73, ${faceLeft + 5} 62 Z`}
              fill={traits.hairColor}
              opacity="0.28"
            />
          )}

          {traits.beardStyle === 'trimmed' && (
            <path
              d={`M${faceLeft + 1} 57 C${faceLeft + 1} 78, 46 83, 60 83 C74 83, ${faceRight - 1} 78, ${faceRight - 1} 57 L${faceRight - 5} 61 C${faceRight - 6} 72, 70 74, 60 74 C50 74, ${faceLeft + 6} 72, ${faceLeft + 5} 61 Z`}
              fill={traits.hairColor}
              opacity="0.82"
            />
          )}

          {traits.beardStyle === 'full' && (
            <path
              d={`M${faceLeft} 55 C${faceLeft - 1} 79, 44 86, 60 86 C76 86, ${faceRight + 1} 79, ${faceRight} 55 L${faceRight - 5} 59 C${faceRight - 6} 70, 69 72, 60 72 C51 72, ${faceLeft + 6} 70, ${faceLeft + 5} 59 Z`}
              fill={traits.hairColor}
            />
          )}

          {traits.beardStyle === 'goatee' && (
            <path
              d="M50 67 C50 78, 54 83, 60 83 C66 83, 70 78, 70 67 L66 69 C66 75, 63 77, 60 77 C57 77, 54 75, 54 69 Z"
              fill={traits.hairColor}
            />
          )}

          {(traits.beardStyle === 'mustache' ||
            traits.beardStyle === 'full' ||
            traits.beardStyle === 'trimmed') && (
            <path
              d={
                traits.beardStyle === 'mustache'
                  ? 'M47 66 Q53 62 60 64 Q67 62 73 66 Q67 69 60 67 Q53 69 47 66 Z'
                  : 'M51 65.5 Q55.5 63.5 60 64.5 Q64.5 63.5 69 65.5 Q64.5 67.5 60 66.5 Q55.5 67.5 51 65.5 Z'
              }
              fill={traits.hairColor}
            />
          )}

          {/* Nose */}
          <path
            d="M60 52 L58 60 L62 60.5"
            fill="none"
            stroke={traits.skinShadow}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Mouth / Expression */}
          {traits.expression === 'smile' && (
            <path
              d="M52 68.5 Q60 74.5 68 68.5"
              fill={traits.beardStyle === 'full' ? '#FFFFFF' : 'none'}
              stroke={traits.beardStyle === 'full' ? '#FFFFFF' : '#7C3F2C'}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
          {traits.expression === 'confident' && (
            <path
              d="M53 70 Q61 73 68 68"
              fill="none"
              stroke={traits.beardStyle === 'full' ? '#F8FAFC' : '#7C3F2C'}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
          {traits.expression === 'focused' && (
            <path
              d="M54 70 L66 70"
              fill="none"
              stroke={traits.beardStyle === 'full' ? '#F8FAFC' : '#7C3F2C'}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}

          {/* Eyebrows */}
          <path
            d={
              traits.expression === 'focused'
                ? 'M45 47.5 L55 49.2 M75 47.5 L65 49.2'
                : 'M45 48 Q50 45.8 55 48 M65 48 Q70 45.8 75 48'
            }
            fill="none"
            stroke={traits.hairColor}
            strokeWidth={traits.browThickness}
            strokeLinecap="round"
          />

          {/* Animated Blinking Eyes */}
          <g className="avatar-blink" style={{animationDelay: blinkDelay}}>
            <circle cx="50" cy="53.5" r="2.7" fill="#18181B" />
            <circle cx="70" cy="53.5" r="2.7" fill="#18181B" />
            <circle cx="50.9" cy="52.6" r="0.9" fill="#FFFFFF" />
            <circle cx="70.9" cy="52.6" r="0.9" fill="#FFFFFF" />
          </g>

          {/* Eyewear */}
          {traits.eyewear === 'shades' && (
            <g>
              <path
                d="M40 50.5 L57 50.5 L55.5 57.5 Q48 59 42 56.5 Z M63 50.5 L80 50.5 L78 56.5 Q72 59 64.5 57.5 Z"
                fill="#0F172A"
                stroke="#38BDF8"
                strokeWidth="1.2"
              />
              <path d="M57 52 L63 52" stroke="#38BDF8" strokeWidth="1.5" />
              <path d="M44 52.5 L48 55.5 M67 52.5 L71 55.5" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.5" strokeLinecap="round" />
            </g>
          )}
          {traits.eyewear === 'glasses' && (
            <g fill="none" stroke="#1E293B" strokeWidth="1.7">
              <rect x="42.5" y="49.5" width="14.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" />
              <rect x="63" y="49.5" width="14.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" />
              <path d="M57 53.5 L63 53.5" />
            </g>
          )}

          {/* Hair / Headgear Layer */}
          {traits.hairStyle === 'spiky' && (
            <path
              d="M35 45 C34 30, 44 20, 60 19 C76 20, 86 30, 85 45 C82 36, 76 34, 70 35 L64 29 L59 35 L52 30 L47 36 C42 35, 38 38, 35 45 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'fade' && (
            <path
              d="M37 42 C37 26, 46 20, 60 20 C74 20, 83 26, 83 42 C80 34, 74 32, 60 32 C46 32, 40 34, 37 42 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'parted' && (
            <path
              d="M35 47 C34 28, 45 19, 61 19 C77 19, 86 29, 85 47 C82 37, 74 33, 62 34 C53 35, 48 31, 45 34 C41 37, 38 41, 35 47 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'swept' && (
            <path
              d="M35 46 C33 27, 46 18, 63 18 C79 18, 88 28, 85 46 C82 36, 73 33, 59 33 C47 33, 40 37, 35 46 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'curly' && (
            <g fill={traits.hairColor}>
              <circle cx="42" cy="34" r="9.5" />
              <circle cx="53" cy="26" r="10.5" />
              <circle cx="67" cy="26" r="10.5" />
              <circle cx="78" cy="34" r="9.5" />
              <circle cx="38" cy="43" r="6.5" />
              <circle cx="82" cy="43" r="6.5" />
              {traits.blondeTips && (
                <g fill="#EAB308" opacity="0.85">
                  <circle cx="40" cy="30" r="3.5" />
                  <circle cx="54" cy="22" r="3.5" />
                  <circle cx="68" cy="22" r="3.5" />
                  <circle cx="80" cy="30" r="3.5" />
                </g>
              )}
            </g>
          )}

          {traits.hairStyle === 'long' && (
            <path
              d="M34 48 C34 26, 45 19, 60 19 C75 19, 86 26, 86 48 C81 36, 72 33, 60 34 C48 33, 39 36, 34 48 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'buzz' && (
            <path
              d="M37 42 C38 28, 47 22, 60 22 C73 22, 82 28, 83 42 C79 34, 71 31, 60 31 C49 31, 41 34, 37 42 Z"
              fill={traits.hairColor}
              opacity="0.72"
            />
          )}

          {traits.hairStyle === 'dreads' && (
            <path
              d="M34 46 C34 26, 45 19, 60 19 C75 19, 86 26, 86 46 C80 35, 72 32, 60 32 C48 32, 40 35, 34 46 Z"
              fill={traits.hairColor}
            />
          )}

          {traits.hairStyle === 'turban' && (
            <g>
              <path
                d="M33 45 C32 23, 45 13, 60 13 C75 13, 88 23, 87 45 C78 36, 69 34, 60 37 C51 34, 42 36, 33 45 Z"
                fill={jerseyMain}
              />
              <path
                d="M37 33 Q60 22 83 33"
                fill="none"
                stroke={jerseyAccent}
                strokeWidth="2.5"
                opacity="0.85"
              />
              <path d="M52 17 L60 35 L68 17" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" />
            </g>
          )}

          {traits.hairStyle === 'cap' && (
            <g>
              <path
                d="M35 40 C35 23, 46 17, 60 17 C74 17, 85 23, 85 40 Z"
                fill={jerseyMain}
              />
              <path
                d="M32 39 Q60 34 90 40 Q74 44 48 43 Z"
                fill={jerseyAccent}
              />
              <circle cx="60" cy="29" r="3" fill="#FFFFFF" opacity="0.85" />
            </g>
          )}

          {/* Blonde highlight streak for players like Andre Russell */}
          {traits.blondeTips && traits.hairStyle !== 'curly' && (
            <path
              d="M48 22 Q60 19 72 22 L69 27 Q60 25 51 27 Z"
              fill="#FACC15"
              opacity="0.9"
            />
          )}

          {/* Subtle hair shine */}
          {traits.hairStyle !== 'turban' &&
            traits.hairStyle !== 'cap' &&
            traits.hairStyle !== 'buzz' && (
              <path
                d="M46 27 Q54 23 64 25"
                fill="none"
                stroke={traits.hairHighlight}
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.45"
              />
            )}
        </g>

        {/* Animated Role Prop on Medium & Large Reveals */}
        {showProps && <RoleProp role={player.role} accent={jerseyAccent} />}
      </g>
    </svg>
  );
}
