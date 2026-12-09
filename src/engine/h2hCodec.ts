import type {CricketModeId} from '../types/cricket';

export interface H2HChallengePayload {
  /** Target cricketer ID (obfuscated in token so friends can't read the answer from the URL) */
  p: string;
  /** Cricket mode pool used for the duel */
  m: CricketModeId;
  /** Challenger display name */
  n: string;
  /** Optional challenger attempts count (1-6) if they played first */
  s?: number;
  /** Whether challenger solved the player */
  w?: boolean;
}

const XOR_SECRET = 'CW2025IPL';

function xorString(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i) ^ XOR_SECRET.charCodeAt(i % XOR_SECRET.length);
    out += String.fromCharCode(code);
  }
  return out;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes a Head-to-Head challenge payload into a compact, answer-obfuscated challenge code.
 */
export function encodeH2HChallenge(payload: H2HChallengePayload): string {
  const clean: H2HChallengePayload = {
    p: payload.p,
    m: payload.m,
    n: (payload.n.trim() || 'A Friend').slice(0, 22),
    ...(typeof payload.s === 'number' ? {s: payload.s} : {}),
    ...(typeof payload.w === 'boolean' ? {w: payload.w} : {}),
  };
  const json = JSON.stringify(clean);
  const scrambled = xorString(json);
  return `CW-${toBase64Url(scrambled)}`;
}

/**
 * Accepts either a full URL containing `?h2h=...`, a bare `CW-...` challenge code, or a raw token.
 */
export function decodeH2HChallenge(rawInput: string): H2HChallengePayload | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let token = trimmed;
  try {
    if (trimmed.includes('h2h=')) {
      const urlMatch = trimmed.match(/[?&#]h2h=([A-Za-z0-9_-]+)/);
      if (urlMatch?.[1]) {
        token = urlMatch[1];
      }
    }
  } catch {
    // Fall back to direct token parsing
  }

  if (token.startsWith('CW-')) {
    token = token.slice(3);
  }

  try {
    const scrambled = fromBase64Url(token);
    const json = xorString(scrambled);
    const parsed = JSON.parse(json) as Partial<H2HChallengePayload>;
    if (
      !parsed ||
      typeof parsed.p !== 'string' ||
      !['ipl', 't20', 'india', 'international'].includes(String(parsed.m))
    ) {
      return null;
    }
    return {
      p: parsed.p,
      m: parsed.m as CricketModeId,
      n: typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim().slice(0, 22) : 'A Friend',
      ...(typeof parsed.s === 'number' && parsed.s >= 1 && parsed.s <= 6 ? {s: parsed.s} : {}),
      ...(typeof parsed.w === 'boolean' ? {w: parsed.w} : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Builds a shareable URL for the current origin with `?h2h=...` attached.
 */
export function buildH2HShareUrl(code: string): string {
  if (typeof window === 'undefined') return code;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('h2h', code);
    return url.toString();
  } catch {
    return code;
  }
}
