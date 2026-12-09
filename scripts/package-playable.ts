/**
 * YouTube Playables Compliance Auditor & ZIP Packager
 *
 * Usage: npm run package:playable
 *
 * Output: dist-playable/cricket-wordle-playable.zip (index.html at ZIP root)
 */

import {execSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'dist-playable');
const OUT_ZIP = path.join(OUT_DIR, 'cricket-wordle-playable.zip');

const MAX_INITIAL_RECOMMENDED = 15 * 1024 * 1024; // 15 MiB
const MAX_TOTAL_LIMIT = 250 * 1024 * 1024; // 250 MiB
const MAX_FILE_HARD_LIMIT = 30 * 1024 * 1024; // 30 MiB
const MAX_FILE_RECOMMENDED = 512 * 1024; // 512 KiB

// Forbidden external CDNs, analytics, or third-party ad/payment SDK domains
const FORBIDDEN_PATTERNS: Array<{name: string; regex: RegExp}> = [
  {name: 'External Google Fonts CDN', regex: /fonts\.googleapis\.com|fonts\.gstatic\.com/i},
  {name: 'Public JS/CSS CDN', regex: /cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/i},
  {
    name: 'Third-party Ad/Analytics SDK',
    regex: /googlesyndication\.com|doubleclick\.net|googletagmanager\.com|sdk\.poki\.com|sdk\.crazygames\.com/i,
  },
  {name: 'External image host', regex: /images\.unsplash\.com|picsum\.photos|via\.placeholder\.com/i},
];

const REQUIRED_SDK_HOOKS = [
  'firstFrameReady',
  'gameReady',
  'loadData',
  'saveData',
  'onPause',
  'onResume',
  'onAudioEnabledChange',
];

// Keep the 4 custom mode icons used in-game while pruning unused workspace reference screenshots
const ALLOWED_AISTUDIO_ASSETS = new Set([
  'assets/aistudio/image_0116fd0e.png',
  'assets/aistudio/image_55c26336.png',
  'assets/aistudio/image_820ccf45.png',
  'assets/aistudio/image_95e8dd9e.png',
]);

function walkFiles(dir: string, base = dir): string[] {
  const entries = fs.readdirSync(dir, {withFileTypes: true});
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (rel === 'avatars' || rel.startsWith('avatars/')) {
      continue;
    }
    if (rel.startsWith('assets/aistudio/') && !entry.isDirectory() && !ALLOWED_AISTUDIO_ASSETS.has(rel)) {
      continue;
    }
    if (entry.isDirectory()) {
      files.push(...walkFiles(full, base));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

async function run() {
  console.log('1/3 Building production bundle...');
  execSync('npm run build', {cwd: ROOT, stdio: 'inherit'});

  // Exclude unused raster avatars (all avatars are animated SVG) and unused workspace screenshots
  const avatarsDir = path.join(DIST_DIR, 'avatars');
  if (fs.existsSync(avatarsDir)) {
    fs.rmSync(avatarsDir, {recursive: true, force: true});
  }
  const aistudioDir = path.join(DIST_DIR, 'assets', 'aistudio');
  if (fs.existsSync(aistudioDir)) {
    for (const fileName of fs.readdirSync(aistudioDir)) {
      const rel = `assets/aistudio/${fileName}`;
      if (!ALLOWED_AISTUDIO_ASSETS.has(rel)) {
        fs.rmSync(path.join(aistudioDir, fileName), {recursive: true, force: true});
      }
    }
  }

  console.log('\n2/3 Auditing YouTube Playables compliance...');
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('Missing dist/index.html');
  }

  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const checks: Array<{ok: boolean; label: string}> = [];

  const sdkIdx = indexHtml.indexOf('https://www.youtube.com/game_api/v1');
  const moduleIdx = indexHtml.indexOf('<script type="module"');
  checks.push({
    ok: sdkIdx >= 0 && moduleIdx > sdkIdx,
    label: 'ytgame SDK loaded in index.html before app scripts',
  });

  const hasAbsoluteAssetRef = /(src|href)="\/(assets|avatars|src)\//.test(indexHtml);
  checks.push({
    ok: !hasAbsoluteAssetRef,
    label: 'Relative asset paths only in index.html (./assets/...)',
  });

  const relFiles = walkFiles(DIST_DIR);
  let totalBytes = 0;
  let initialBytes = 0;
  const oversizedFiles: string[] = [];
  const recommendedWarnings: string[] = [];
  const forbiddenHits: string[] = [];
  let combinedJs = '';

  for (const rel of relFiles) {
    const absPath = path.join(DIST_DIR, rel);
    const stat = fs.statSync(absPath);
    totalBytes += stat.size;
    if (!rel.startsWith('avatars/')) {
      initialBytes += stat.size;
    }
    if (stat.size >= MAX_FILE_HARD_LIMIT) {
      oversizedFiles.push(`${rel} (${formatBytes(stat.size)})`);
    } else if (stat.size > MAX_FILE_RECOMMENDED) {
      recommendedWarnings.push(`${rel} (${formatBytes(stat.size)})`);
    }

    if (/\.(html|js|css)$/i.test(rel)) {
      const text = fs.readFileSync(absPath, 'utf8');
      if (rel.endsWith('.js')) combinedJs += text;
      for (const rule of FORBIDDEN_PATTERNS) {
        if (rule.regex.test(text)) {
          forbiddenHits.push(`${rule.name} in ${rel}`);
        }
      }
    }
  }

  const missingHooks = REQUIRED_SDK_HOOKS.filter((hook) => !combinedJs.includes(hook));

  checks.push({
    ok: forbiddenHits.length === 0,
    label:
      forbiddenHits.length === 0
        ? 'Zero forbidden CDNs, external image hosts, or 3P ad SDKs'
        : `Forbidden external references: ${forbiddenHits.join('; ')}`,
  });
  checks.push({
    ok: missingHooks.length === 0,
    label:
      missingHooks.length === 0
        ? 'All required ytgame lifecycle & audio hooks bundled'
        : `Missing ytgame hooks: ${missingHooks.join(', ')}`,
  });
  checks.push({
    ok: initialBytes < MAX_INITIAL_RECOMMENDED,
    label: `Initial bundle size ${formatBytes(initialBytes)} (< 15 MiB recommended)`,
  });
  checks.push({
    ok: totalBytes < MAX_TOTAL_LIMIT,
    label: `Total bundle size ${formatBytes(totalBytes)} (< 250 MiB limit)`,
  });
  checks.push({
    ok: oversizedFiles.length === 0 && recommendedWarnings.length === 0,
    label:
      recommendedWarnings.length === 0 && oversizedFiles.length === 0
        ? `All ${relFiles.length} individual files under 512 KiB recommended limit`
        : `Files over limit: ${[...oversizedFiles, ...recommendedWarnings].join(', ')}`,
  });

  for (const c of checks) {
    console.log(`  ${c.ok ? '✅' : '❌'} ${c.label}`);
  }

  const failed = checks.filter((c) => !c.ok);
  if (failed.length > 0) {
    throw new Error(`Playables compliance check failed (${failed.length} issue(s)).`);
  }

  console.log('\n3/3 Creating upload-ready ZIP (index.html at ZIP root)...');
  const zip = new JSZip();
  for (const rel of relFiles) {
    const content = fs.readFileSync(path.join(DIST_DIR, rel));
    zip.file(rel, content);
  }

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: {level: 9},
  });

  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(OUT_ZIP, zipBuffer);

  console.log(
    `\n🎉 Playable package ready: dist-playable/cricket-wordle-playable.zip (${formatBytes(zipBuffer.byteLength)}, ${relFiles.length} files)`,
  );
}

run().catch((err) => {
  console.error('❌ Packaging failed:', err);
  process.exit(1);
});
