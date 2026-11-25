#!/usr/bin/env node
// Install-claim drift check (FORNX-506).
//
// docs/installation.md and docs/quick-start.md once told readers that
// prebuilt binaries were attached to every GitHub release. They were not:
// `gh release view` for v0.0.1 to v0.0.8 lists only SHA256SUMS.txt. The docs
// cannot read release metadata at build time, so this is the smallest check
// that stops the claim from coming back: authored prose may not offer a
// prebuilt download unless a negation ("no prebuilt binaries yet") is on the
// same line. When releases really start attaching binaries, delete this
// check together with the "built from source" wording.
//
// Same shape as check-stale-hosts.mjs: a grep, not a docs QA framework.
// docs/reference/ is excluded (synced from fornax-core at build time).

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const CLAIM = /\b(pre-?built|release)\s+(binar(?:y|ies)|archives?)\b|\bdownload(?:ing)?\s+(?:a\s+|the\s+)?(?:release\s+)?(?:binar(?:y|ies)|archive)\b/i;
const NEGATION = /\b(no|not|without|isn't|aren't|nor)\b/i;

function walk(dir) {
  let out = [];
  for (const name of readdirSync(join(repoRoot, dir))) {
    const rel = join(dir, name);
    if (rel === join('docs', 'reference')) continue;
    const st = statSync(join(repoRoot, rel));
    if (st.isDirectory()) out = out.concat(walk(rel));
    else if (rel.endsWith('.md')) out.push(rel);
  }
  return out;
}

const findings = [];
for (const file of walk('docs')) {
  const lines = readFileSync(join(repoRoot, file), 'utf8').split('\n');
  // Join each line with its neighbours so a negation wrapped onto the next
  // or previous line still counts.
  lines.forEach((line, i) => {
    if (!CLAIM.test(line)) return;
    const window = [lines[i - 1] ?? '', line, lines[i + 1] ?? ''].join(' ');
    if (NEGATION.test(window)) return;
    findings.push(`${file}:${i + 1}: ${line.trim()}`);
  });
}

if (findings.length > 0) {
  console.error('FAIL: docs offer a prebuilt/release binary download, but releases attach only SHA256SUMS.txt:');
  for (const f of findings) console.error('  ' + f);
  process.exit(1);
}
console.log('OK: no prebuilt-binary install claims in authored docs.');
