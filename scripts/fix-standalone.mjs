// Postbuild cleanup for Next.js standalone output.
//
// Solves two production-deployment problems observed when the cloud platform
// extracts our build tar:
//
//   1. tar extraction failure: "Directory renamed before its status could be
//      extracted" on `.next/standalone/.next/node_modules/@prisma` and the
//      `sharp-*` symlink beside it. These are symlinks created by Next.js
//      standalone tracing (deduplication of node_modules between the
//      top-level `node_modules` and the `.next/node_modules`). Some tar
//      implementations (notably the one used by the FC platform) choke on
//      these symlinks during extraction, aborting the whole deploy with
//      exit code 2. We resolve them to real directory copies so the archive
//      contains zero symlinks in `.next/node_modules`.
//
//   2. bloated archive: standalone tracing copies in a lot of unrelated
//      runtime/generated files from the project root (`.chrome-profile/`,
//      `skills/`, `examples/`, `agent-ctx/`, `download/`, plus QA
//      screenshots). None of these are needed by the Next.js server at
//      runtime — they exist for the dev sandbox / AI tooling. Shipping
//      ~100 MB of bloat per build slows deploys and risks hitting size
//      limits. We strip them.
//
// Run after `next build` and after copying chunks/static/public into
// `.next/standalone/`. Idempotent and safe to run multiple times.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const STANDALONE_DIR = path.resolve(".next/standalone");
const NEXT_NM_DIR = path.join(STANDALONE_DIR, ".next", "node_modules");

const log = (msg) => console.log(`[fix-standalone] ${msg}`);
const warn = (msg) => console.warn(`[fix-standalone] WARN: ${msg}`);

if (!fs.existsSync(STANDALONE_DIR)) {
  console.error(`[fix-standalone] FATAL: ${STANDALONE_DIR} does not exist. Run \`next build\` first.`);
  process.exit(1);
}

// ---- 1. Strip bloat directories and files from the standalone output ----
const BLOAT_DIRS = [
  ".chrome-profile", // Puppeteer profile, recreated at runtime
  "skills",          // AI skill docs, not used by Next.js server
  "examples",        // demo files for the AI assistant
  "agent-ctx",       // agent handover context
  "download",        // runtime user-downloads dir (created on demand)
  "node_modules/.cache", // build cache, not needed at runtime
];

const BLOAT_GLOBS_AT_ROOT = [
  "qa-*.png",
  "screenshot-*.png",
  "screenshot-*.jpg",
  "qa_*.png",
  "*.tar.gz",
];

const stripBloatDir = (rel) => {
  const abs = path.join(STANDALONE_DIR, rel);
  if (fs.existsSync(abs)) {
    try {
      fs.rmSync(abs, { recursive: true, force: true });
      log(`removed dir  ${rel}`);
    } catch (err) {
      warn(`could not remove ${rel}: ${err.message}`);
    }
  }
};

const stripBloatGlob = (pattern) => {
  // Tiny glob: only supports trailing `*` and a leading prefix. Sufficient
  // for our patterns. Avoids pulling in a glob dep.
  const idx = pattern.indexOf("*");
  if (idx === -1) {
    const abs = path.join(STANDALONE_DIR, pattern);
    if (fs.existsSync(abs)) {
      try {
        fs.rmSync(abs, { recursive: true, force: true });
        log(`removed file ${pattern}`);
      } catch (err) {
        warn(`could not remove ${pattern}: ${err.message}`);
      }
    }
    return;
  }
  const dir = path.dirname(pattern);
  const prefix = pattern.slice(0, idx);
  const suffix = pattern.slice(idx + 1);
  const dirAbs = path.join(STANDALONE_DIR, dir);
  if (!fs.existsSync(dirAbs) || !fs.statSync(dirAbs).isDirectory()) return;
  for (const entry of fs.readdirSync(dirAbs)) {
    if (!entry.startsWith(prefix)) continue;
    if (suffix && !entry.endsWith(suffix)) continue;
    const abs = path.join(dirAbs, entry);
    try {
      fs.rmSync(abs, { recursive: true, force: true });
      log(`removed file ${path.join(dir, entry)}`);
    } catch (err) {
      warn(`could not remove ${path.join(dir, entry)}: ${err.message}`);
    }
  }
};

log("stripping bloat from standalone output...");
for (const d of BLOAT_DIRS) stripBloatDir(d);
for (const g of BLOAT_GLOBS_AT_ROOT) stripBloatGlob(g);

// ---- 2. Resolve every symlink inside `.next/node_modules` to a real copy ----
//
// Symlinks here are how Next.js standalone dedupes node_modules between the
// top-level `node_modules` and the inner `.next/node_modules`. The deploy
// platform's tar can't extract them reliably, so we replace each symlink
// with a real recursive copy of its target. We walk the whole tree so any
// future dedup symlinks (e.g. for new native modules) are handled too.
if (fs.existsSync(NEXT_NM_DIR)) {
  log(`resolving symlinks under ${path.relative(process.cwd(), NEXT_NM_DIR) || ".next/node_modules"}...`);

  const resolveSymlinks = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      let stat;
      try {
        stat = fs.lstatSync(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) {
        let target;
        try {
          target = fs.realpathSync(full);
        } catch (err) {
          warn(`symlink ${path.relative(STANDALONE_DIR, full)} has broken target: ${err.message}`);
          continue;
        }
        try {
          fs.rmSync(full, { force: true });
          // `cp -RL` follows symlinks and copies the resolved tree.
          execFileSync("cp", ["-RL", target, full], { stdio: "inherit" });
          log(`resolved symlink ${path.relative(STANDALONE_DIR, full)} -> ${path.relative(STANDALONE_DIR, target)}`);
        } catch (err) {
          warn(`failed to resolve symlink ${path.relative(STANDALONE_DIR, full)}: ${err.message}`);
        }
      } else if (stat.isDirectory()) {
        resolveSymlinks(full);
      }
    }
  };

  resolveSymlinks(NEXT_NM_DIR);

  // Verify no symlinks remain anywhere under `.next/node_modules`.
  let remaining = 0;
  const verify = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        warn(`symlink still present: ${path.relative(STANDALONE_DIR, full)}`);
        remaining++;
      } else if (entry.isDirectory()) {
        verify(full);
      }
    }
  };
  verify(NEXT_NM_DIR);
  if (remaining === 0) {
    log("OK: no symlinks remain under .next/node_modules");
  } else {
    warn(`${remaining} symlink(s) remain under .next/node_modules — deploy may still fail`);
  }
} else {
  log(`.next/node_modules not present in standalone (nothing to de-symlink)`);
}

// ---- 3. Summary ----
const du = (() => {
  try {
    const out = execFileSync("du", ["-sh", STANDALONE_DIR], { encoding: "utf8" });
    return out.split(/\s+/)[0];
  } catch {
    return "?";
  }
})();
log(`done. standalone size now: ${du}`);
