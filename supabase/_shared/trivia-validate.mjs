// Pass 1.9A — Trivia import validation. Pure ES module (no dependencies): used by the trivia-import Edge Function, the
// tools/trivia-import.mjs command line importer and tests/trivia.test.js.
// This is a PRE-FLIGHT check with friendly, complete error reports. The database function public.trivia_import_batch applies the
// same rules again and is the authority; tests/trivia.test.js keeps the two in step.
export const SCHEMA_VERSION = 1;
export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];
// Keep identical to the rows seeded into public.trivia_categories (a test compares them).
export const DEFAULT_CATEGORIES = ["petals", "mobs", "biomes", "gameplay", "lore", "history", "community", "general", "test"];
export const ID_RE = /^[A-Z][A-Z0-9]{1,15}-[0-9]{3,9}$/;
export const OPTION_ID_RE = /^[A-Za-z0-9_-]{1,16}$/;
export const SOURCE_KEYS = ["id", "title", "url", "description"];
export const QUESTION_KEYS = ["id", "question", "options", "correct_option_id", "explanation", "category", "difficulty", "source_ids", "active"];
export const LIMITS = { question: [5, 600], option: [1, 200], explanation: [1, 1000], title: [1, 300], url: 2048, description: 2000, batch: 5000 };
export const SIMILARITY_THRESHOLD = 0.85;

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string";
const len = (s) => [...s].length;                      // code points, like Postgres length()
const trimLen = (s) => len(s.trim());
const err = (code, path, message) => ({ code, path, message });

// Accepts either a bare array or an envelope { "schema_version": 1, "sources"|"questions": [...] }.
export function unwrap(value, key) {
  if (Array.isArray(value)) return { ok: true, list: value };
  if (isObj(value) && Array.isArray(value[key])) {
    const extra = Object.keys(value).filter((k) => k !== key && k !== "schema_version" && k !== "description" && k !== "generated_at");
    if (extra.length) return { ok: false, error: err("UNKNOWN_FIELD", "", `Unknown top-level field(s): ${extra.join(", ")}`) };
    if ("schema_version" in value && value.schema_version !== SCHEMA_VERSION) return { ok: false, error: err("SCHEMA_VERSION", "schema_version", `Unsupported schema_version ${value.schema_version}; expected ${SCHEMA_VERSION}.`) };
    return { ok: true, list: value[key] };
  }
  return { ok: false, error: err("NOT_AN_ARRAY", "", `Expected a JSON array or an object with a "${key}" array.`) };
}

export function parseJson(text, label) {
  try { return { ok: true, value: JSON.parse(text) }; }
  catch (e) { return { ok: false, error: err("INVALID_JSON", label || "", `Not valid JSON: ${e.message}`) }; }
}

export function normalizeText(s) { return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, " ").trim(); }
function tokens(s) { return new Set(normalizeText(s).split(" ").filter((w) => w.length > 1)); }
export function similarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function validateSources(list, errors) {
  const seen = new Set();
  list.forEach((s, idx) => {
    const p = `sources[${idx + 1}]`;
    if (!isObj(s)) { errors.push(err("NOT_AN_OBJECT", p, "Each source must be an object.")); return; }
    const extra = Object.keys(s).filter((k) => !SOURCE_KEYS.includes(k));
    if (extra.length) errors.push(err("UNKNOWN_FIELD", p, `Unknown field(s): ${extra.join(", ")}`));
    if (!isStr(s.id) || !ID_RE.test(s.id)) errors.push(err("SOURCE_ID_INVALID", `${p}.id`, "Source id must look like SRC-0001."));
    else if (seen.has(s.id)) errors.push(err("DUPLICATE_SOURCE_ID", `${p}.id`, `Duplicate source id in this batch: ${s.id}`));
    else seen.add(s.id);
    if (!isStr(s.title) || trimLen(s.title) < LIMITS.title[0] || trimLen(s.title) > LIMITS.title[1]) errors.push(err("SOURCE_TITLE_INVALID", `${p}.title`, "title must be 1-300 characters."));
    if (!isStr(s.url) || !/^https?:\/\/\S+$/.test(s.url) || len(s.url) > LIMITS.url) errors.push(err("SOURCE_URL_INVALID", `${p}.url`, "url must be an http(s) URL."));
    if ("description" in s && s.description !== null && !isStr(s.description)) errors.push(err("SOURCE_DESCRIPTION_INVALID", `${p}.description`, "description must be a string."));
    else if (isStr(s.description) && len(s.description) > LIMITS.description) errors.push(err("SOURCE_DESCRIPTION_INVALID", `${p}.description`, "description is limited to 2,000 characters."));
  });
  return seen;
}

export function optionsProblem(options, correct) {
  if (!Array.isArray(options)) return err("OPTIONS_INVALID", "options", "options must be an array of four {id, text} objects.");
  if (options.length !== 4) return err("OPTION_COUNT", "options", "Exactly four options are required.");
  if (!isStr(correct)) return err("CORRECT_OPTION_INVALID", "correct_option_id", "correct_option_id must be a string.");
  const ids = [], texts = [];
  for (const o of options) {
    if (!isObj(o) || Object.keys(o).length !== 2 || !("id" in o) || !("text" in o) || !isStr(o.id) || !isStr(o.text)) return err("OPTIONS_INVALID", "options", "Each option must be exactly {id, text} with string values.");
    if (!OPTION_ID_RE.test(o.id) || trimLen(o.text) < LIMITS.option[0] || len(o.text) > LIMITS.option[1]) return err("OPTIONS_INVALID", "options", "Option ids use A-Z, 0-9, _ or - (max 16); option text is 1-200 characters.");
    const t = o.text.trim().toLowerCase();
    if (ids.includes(o.id) || texts.includes(t)) return err("OPTIONS_INVALID", "options", "Option ids and option texts must be unique within a question.");
    ids.push(o.id); texts.push(t);
  }
  if (!ids.includes(correct)) return err("CORRECT_OPTION_INVALID", "correct_option_id", "correct_option_id does not match any option id.");
  return null;
}

// opts: { sources, questions, isTest, categories, existingSourceIds:Set|array, existingQuestions:[{id,question}] }
export function validateBatch(opts) {
  const errors = [], warnings = [];
  const sources = opts.sources || [], questions = opts.questions || [];
  const categories = new Set(opts.categories || DEFAULT_CATEGORIES);
  const knownSources = new Set(opts.existingSourceIds || []);
  if (!sources.length && !questions.length) errors.push(err("EMPTY_BATCH", "", "Nothing to import."));
  if (sources.length + questions.length > LIMITS.batch) errors.push(err("BATCH_TOO_LARGE", "", "Split the import into batches of at most 5,000 records."));
  const batchSources = validateSources(sources, errors);
  const seen = new Set();
  questions.forEach((q, idx) => {
    const p = `questions[${idx + 1}]`;
    if (!isObj(q)) { errors.push(err("NOT_AN_OBJECT", p, "Each question must be an object.")); return; }
    const extra = Object.keys(q).filter((k) => !QUESTION_KEYS.includes(k));
    if (extra.length) errors.push(err("UNKNOWN_FIELD", p, `Unknown field(s): ${extra.join(", ")}`));
    if (!isStr(q.id) || !ID_RE.test(q.id)) errors.push(err("QUESTION_ID_INVALID", `${p}.id`, "Question id must look like FLORR-000001."));
    else {
      if (seen.has(q.id)) errors.push(err("DUPLICATE_QUESTION_ID", `${p}.id`, `Duplicate question id in this batch: ${q.id}`)); else seen.add(q.id);
      if (opts.isTest && !q.id.startsWith("TEST-")) errors.push(err("TEST_ID_REQUIRED", `${p}.id`, "Test imports must use TEST- ids."));
      if (!opts.isTest && q.id.startsWith("TEST-")) errors.push(err("TEST_ID_NOT_ALLOWED", `${p}.id`, "TEST- ids are reserved for the test dataset (import with test mode)."));
    }
    if (!isStr(q.question) || trimLen(q.question) < LIMITS.question[0] || trimLen(q.question) > LIMITS.question[1]) errors.push(err("QUESTION_TEXT_INVALID", `${p}.question`, "question must be 5-600 characters."));
    const op = optionsProblem(q.options, q.correct_option_id);
    if (op) errors.push(err(op.code, `${p}.${op.path}`, op.message));
    if (!isStr(q.explanation) || trimLen(q.explanation) < LIMITS.explanation[0] || trimLen(q.explanation) > LIMITS.explanation[1]) errors.push(err("EXPLANATION_INVALID", `${p}.explanation`, "explanation must be 1-1000 characters."));
    if (!isStr(q.category) || !categories.has(q.category)) errors.push(err("UNKNOWN_CATEGORY", `${p}.category`, `Unknown category: ${q.category === undefined ? "(missing)" : q.category}`));
    if (!isStr(q.difficulty) || !DIFFICULTIES.includes(q.difficulty)) errors.push(err("UNKNOWN_DIFFICULTY", `${p}.difficulty`, "difficulty must be easy, medium, hard or expert."));
    if ("active" in q && typeof q.active !== "boolean") errors.push(err("ACTIVE_INVALID", `${p}.active`, "active must be true or false."));
    if (!Array.isArray(q.source_ids)) errors.push(err("SOURCE_IDS_INVALID", `${p}.source_ids`, "source_ids must be an array (it may be empty)."));
    else {
      if (q.source_ids.length === 0) warnings.push(err("NO_SOURCES", `${p}.source_ids`, "Question has no sources."));
      const once = new Set();
      for (const sid of q.source_ids) {
        if (!isStr(sid)) { errors.push(err("SOURCE_IDS_INVALID", `${p}.source_ids`, "source_ids must contain strings.")); continue; }
        if (once.has(sid)) { errors.push(err("DUPLICATE_SOURCE_REF", `${p}.source_ids`, `Source listed twice: ${sid}`)); continue; }
        once.add(sid);
        if (!batchSources.has(sid) && !knownSources.has(sid)) errors.push(err("MISSING_SOURCE", `${p}.source_ids`, `Referenced source does not exist: ${sid}`));
      }
    }
  });
  // Duplicate / suspiciously similar question text (warnings): inside the batch and against the existing bank.
  const pool = [];
  questions.forEach((q) => { if (isObj(q) && isStr(q.id) && isStr(q.question)) pool.push({ id: q.id, text: q.question, n: normalizeText(q.question), t: null, incoming: true }); });
  const existing = (opts.existingQuestions || []).filter((e) => !seen.has(e.id)).map((e) => ({ id: e.id, text: e.question, n: normalizeText(e.question), t: null, incoming: false }));
  const all = pool.concat(existing);
  const byNorm = new Map();
  for (const x of all) { if (!byNorm.has(x.n)) byNorm.set(x.n, []); byNorm.get(x.n).push(x); }
  for (const group of byNorm.values()) if (group.length > 1 && group.some((g) => g.incoming)) warnings.push(err("DUPLICATE_TEXT", "", `Identical question text: ${group.map((g) => g.id).join(", ")}`));
  for (const x of all) x.t = tokens(x.text);
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.n === b.n || !a.t.size || !b.t.size) continue;
      const small = Math.min(a.t.size, b.t.size), big = Math.max(a.t.size, b.t.size);
      if (small / big < SIMILARITY_THRESHOLD) continue;                      // cheap prefilter: Jaccard cannot reach the threshold
      let inter = 0; for (const w of a.t) if (b.t.has(w)) inter++;
      const sim = inter / (a.t.size + b.t.size - inter);
      if (sim >= SIMILARITY_THRESHOLD) warnings.push(err("SIMILAR_TEXT", "", `${a.id} and ${b.id} look alike (${Math.round(sim * 100)}% word overlap)`));
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}
