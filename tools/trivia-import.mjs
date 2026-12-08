#!/usr/bin/env node
// Pass 1.9A — owner-run Trivia importer (for Pass 1.9B batches).
//   node tools/trivia-import.mjs --sources sources.json --questions questions.json [--mode insert|update] [--dry-run] [--test] [--local-only]
// Always validates locally first (same rules as the server). Unless --local-only, it then sends the batch to the trivia-import Edge
// Function using YOUR admin session's access token. No service-role key is ever needed or used.
//   FLORR_ADMIN_TOKEN   access token (JWT) of an account listed in public.admin_users  (required unless --local-only)
//   FLORR_SUPABASE_URL  defaults to the URL in js/config.js
//   FLORR_PUBLISHABLE_KEY defaults to the publishable key in js/config.js
//   --categories a,b,c  override the allowed category list for local validation (the server always uses its own table)
// Exit codes: 0 ok, 1 validation/import errors, 2 usage or network problem.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseJson, unwrap, validateBatch, DEFAULT_CATEGORIES } from "../supabase/functions/_shared/trivia-validate.mjs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const die = (m, c = 2) => { console.error(m); process.exit(c); };

const mode = val("--mode") || "insert";
if (!["insert", "update"].includes(mode)) die("--mode must be insert or update");
const qFile = val("--questions"), sFile = val("--sources");
if (!qFile && !sFile) die("Usage: node tools/trivia-import.mjs --sources <file> --questions <file> [--mode insert|update] [--dry-run] [--test] [--local-only]");

function load(file, key) {
  if (!file) return [];
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch (e) { die(`Cannot read ${file}: ${e.message}`); }
  const p = parseJson(text.replace(/^\uFEFF/, ""), file);
  if (!p.ok) { console.error(`${p.error.code}: ${p.error.path} ${p.error.message}`); process.exit(1); }
  const u = unwrap(p.value, key);
  if (!u.ok) { console.error(`${u.error.code}: ${file}: ${u.error.message}`); process.exit(1); }
  return u.list;
}
const sources = load(sFile, "sources"), questions = load(qFile, "questions");
const categories = val("--categories") ? val("--categories").split(",").map((x) => x.trim()) : DEFAULT_CATEGORIES;

const pre = validateBatch({ sources, questions, isTest: flag("--test"), categories });
// Locally we cannot see sources that are already in the database: a MISSING_SOURCE here is re-checked by the server.
const localErrors = flag("--local-only") ? pre.errors : pre.errors.filter((e) => e.code !== "MISSING_SOURCE");
const missingLocal = pre.errors.filter((e) => e.code === "MISSING_SOURCE");
const show = (list, tag) => list.slice(0, 50).forEach((e) => console.log(`${tag} ${e.code} ${e.path ? "[" + e.path + "] " : ""}${e.message}`));
console.log(`Read ${sources.length} source(s) and ${questions.length} question(s).`);
if (localErrors.length) { show(localErrors, "ERROR"); if (localErrors.length > 50) console.log(`... and ${localErrors.length - 50} more`); die(`Validation failed with ${localErrors.length} error(s). Nothing was sent.`, 1); }
show(pre.warnings.slice(0, 50), "WARN ");
if (flag("--local-only")) { console.log("Local validation passed. Nothing was sent (--local-only)."); process.exit(0); }
if (missingLocal.length) console.log(`Note: ${missingLocal.length} question reference(s) point at sources not in this file; the server will check them against the database.`);

const require = createRequire(import.meta.url);
let cfg = {}; try { cfg = require(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "js", "config.js")).supabase || {}; } catch (_) {}
const url = process.env.FLORR_SUPABASE_URL || cfg.url, key = process.env.FLORR_PUBLISHABLE_KEY || cfg.publishableKey, token = process.env.FLORR_ADMIN_TOKEN;
if (!url || !key) die("Set FLORR_SUPABASE_URL and FLORR_PUBLISHABLE_KEY (or fill js/config.js).");
if (!token) die("Set FLORR_ADMIN_TOKEN to the access token of an admin account (see docs/TRIVIA.md).");

let res;
try {
  res = await fetch(`${url.replace(/\/$/, "")}/functions/v1/trivia-import`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, apikey: key },
    body: JSON.stringify({ sources, questions, mode, dryRun: flag("--dry-run"), isTest: flag("--test") }),
  });
} catch (e) { die(`Network error: ${e.message}`); }
let out; try { out = await res.json(); } catch { die(`Unexpected response (HTTP ${res.status}).`); }
if (out.warnings?.length) show(out.warnings, "WARN ");
if (!res.ok || out.ok === false) {
  if (out.errors?.length) show(out.errors, "ERROR"); else console.error(out.error || `HTTP ${res.status}`);
  die(`Import rejected${out.rolled_back ? " (rolled back)" : ""}. Nothing was changed.`, 1);
}
console.log(`${out.dry_run ? "DRY RUN — nothing written. " : ""}Import ${out.dry_run ? "would succeed" : "succeeded"} (${out.mode}).`);
console.log(`  sources:   ${out.sources.inserted} new, ${out.sources.updated} updated, ${out.sources.unchanged} unchanged (of ${out.sources.received})`);
console.log(`  questions: ${out.questions.inserted} new, ${out.questions.updated} updated, ${out.questions.unchanged} unchanged (of ${out.questions.received})`);
