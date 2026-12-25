#!/usr/bin/env node
/**
 * Non-destructive production verification script for LexiNote.
 * Checks:
 *  1. GitHub Commit Statuses for Vercel Frontend & Vercel Dashboard
 *  2. Live HTTP 200 responses from Vercel Frontend & Vercel Dashboard
 *  3. Render Backend health check + protected route check
 *  4. Supabase PostgreSQL connectivity via read-only login probe
 *
 * Usage:
 *   node scripts/check-production.mjs [commit-sha]
 */

import { execSync } from 'node:child_process';

const REPO = 'MinhTuongLe/LexiNote';
const FRONTEND_URL = process.env.LEXINOTE_FRONTEND_URL || 'https://lexi-note.vercel.app';
const DASHBOARD_URL = process.env.LEXINOTE_DASHBOARD_URL || 'https://lexi-note-dashboard.vercel.app';
const BACKEND_CLIENT_API =
  process.env.LEXINOTE_BACKEND_CLIENT_API || 'https://lexinote-9dk0.onrender.com/api/v1/client';

function resolveTargetSha() {
  if (process.argv[2]) return process.argv[2].trim();
  try {
    return execSync('git rev-parse --short origin/main', { encoding: 'utf8' }).trim();
  } catch {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  }
}

async function main() {
  const sha = resolveTargetSha();
  let hasFailure = false;

  console.log(`\nChecking LexiNote production status for commit ${sha}...\n`);

  // 1. GitHub Commit Statuses (Vercel deployments)
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${sha}/status`, {
      headers: { 'User-Agent': 'lexinote-production-check' },
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json();
    const statuses = Array.isArray(data?.statuses) ? data.statuses : [];
    const expected = ['Vercel – lexi-note', 'Vercel – lexi-note-dashboard'];

    for (const ctx of expected) {
      const entry = statuses.find((s) => s.context === ctx);
      if (!entry) {
        console.log(`[WARN] ${ctx}: no commit status found yet for ${sha}`);
        hasFailure = true;
      } else if (entry.state === 'success') {
        console.log(`[PASS] ${ctx}: ${entry.state} (${entry.description})`);
      } else {
        console.log(`[FAIL] ${ctx}: ${entry.state} (${entry.description})`);
        hasFailure = true;
      }
    }
  } catch (error) {
    console.log(`[FAIL] GitHub commit status check error: ${error.message}`);
    hasFailure = true;
  }

  // 2. Live Vercel Frontend & Dashboard HTTP probes
  for (const [label, url] of [
    ['Vercel Frontend', FRONTEND_URL],
    ['Vercel Dashboard', DASHBOARD_URL],
  ]) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (res.status === 200) {
        console.log(`[PASS] ${label} (${url}) -> HTTP ${res.status}`);
      } else {
        console.log(`[FAIL] ${label} (${url}) -> HTTP ${res.status}`);
        hasFailure = true;
      }
    } catch (error) {
      console.log(`[FAIL] ${label} (${url}) -> ${error.message}`);
      hasFailure = true;
    }
  }

  // 3. Render Backend health & auth guard route check
  try {
    const health = await fetch(BACKEND_CLIENT_API, { signal: AbortSignal.timeout(60_000) });
    const body = await health.text();
    if (health.status === 200 && body.includes('"ok"')) {
      console.log(`[PASS] Render Backend health -> HTTP ${health.status} ${body}`);
    } else {
      console.log(`[FAIL] Render Backend health -> HTTP ${health.status} ${body}`);
      hasFailure = true;
    }
  } catch (error) {
    console.log(`[FAIL] Render Backend health -> ${error.message}`);
    hasFailure = true;
  }

  try {
    const sessions = await fetch(`${BACKEND_CLIENT_API}/auth/sessions`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (sessions.status === 401) {
      console.log(`[PASS] Render Backend /auth/sessions guard -> HTTP 401`);
    } else {
      console.log(`[FAIL] Render Backend /auth/sessions guard -> HTTP ${sessions.status} (expected 401)`);
      hasFailure = true;
    }
  } catch (error) {
    console.log(`[FAIL] Render Backend /auth/sessions guard -> ${error.message}`);
    hasFailure = true;
  }

  // 4. Supabase DB probe via read-only login check
  try {
    const dbProbe = await fetch(`${BACKEND_CLIENT_API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nonexistent-healthcheck@example.com',
        password: 'invalid-password',
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (dbProbe.status === 401) {
      console.log(`[PASS] Supabase DB query probe (/auth/login) -> HTTP 401`);
    } else {
      console.log(`[FAIL] Supabase DB query probe (/auth/login) -> HTTP ${dbProbe.status} ${await dbProbe.text()}`);
      hasFailure = true;
    }
  } catch (error) {
    console.log(`[FAIL] Supabase DB query probe -> ${error.message}`);
    hasFailure = true;
  }

  console.log('');
  if (hasFailure) {
    console.error('Production verification FAILED or still deploying.');
    process.exit(1);
  }
  console.log('All 4 production checks PASSED! Safe to sync main into dashboard.');
}

main();
