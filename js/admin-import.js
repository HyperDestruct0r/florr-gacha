// Pass 2.2.1 — Trivia Importer logic (pure; no DOM). Used by js/admin-ui.js in the browser and by tests/pass21.test.js in Node.
// It adds NO new rules: structure is checked with the SAME validator the Edge Function uses (js/trivia-validate-browser.js, generated from
// supabase/functions/_shared/trivia-validate.mjs), and everything that depends on the database (existing questions/sources, categories,
// content conflicts) is decided by the server through a dry run of the existing trivia-import Edge Function. Import mode is always "insert":
// nothing that already exists is ever overwritten. The server remains the only authority and re-validates the final batch itself.
(function (root) {
  var V = (typeof module !== "undefined" && module.exports && typeof require === "function") ? require("./trivia-validate-browser.js") : root.TriviaValidate;
  var MAX_FILE_BYTES = 4 * 1024 * 1024;      // per file; the Edge Function refuses requests above 8 MB
  var MAX_RECORDS = V.LIMITS.batch;          // 5,000 questions in one import for the website flow (same limit as server and database)
  var MAX_ROUNDS = 8;
  // These two depend on the live database, which the browser cannot read: the server dry run decides them.
  var DEFERRED = { MISSING_SOURCE: 1, UNKNOWN_CATEGORY: 1 };

  function parseQuestionBank(text, label) {
    if (text === null || text === undefined || String(text).trim() === "") return { ok: false, error: { code: "EMPTY_FILE", path: label || "questions.json", message: "Choose a question-bank JSON file." } };
    if (String(text).length > MAX_FILE_BYTES) return { ok: false, error: { code: "FILE_TOO_LARGE", path: label || "questions.json", message: "The question bank is larger than 4 MB." } };
    var p = V.parseJson(text, label || "questions.json");
    if (!p.ok) return { ok: false, error: p.error };
    var u = V.unwrapQuestionBank(p.value);
    if (!u.ok) { u.error.path = u.error.path ? (label || "questions.json") + "." + u.error.path : (label || "questions.json"); return { ok: false, error: u.error }; }
    return { ok: true, questions: u.list, metadata: u.metadata, provided: true };
  }

  function parseFile(text, key, label) {
    if (text === null || text === undefined || String(text).trim() === "") return { ok: true, list: [], provided: false };
    if (String(text).length > MAX_FILE_BYTES) return { ok: false, error: { code: "FILE_TOO_LARGE", path: label, message: label + " is larger than 4 MB. Split it into smaller files." } };
    var p = V.parseJson(text, label);
    if (!p.ok) return { ok: false, error: p.error };
    var u = V.unwrap(p.value, key);
    if (!u.ok) { u.error.path = u.error.path ? label + "." + u.error.path : label; return { ok: false, error: u.error }; }
    return { ok: true, list: u.list, provided: true };
  }

  function where(path) {
    var m = /^(questions|sources)\[(\d+)\]/.exec(path || "");
    return m ? { kind: m[1], index: Number(m[2]) - 1 } : null;
  }
  function recId(rec) { return rec && typeof rec === "object" && typeof rec.id === "string" ? rec.id : null; }
  function describe(kind, index, rec) {
    var id = recId(rec);
    return (kind === "questions" ? "Question" : "Source") + " #" + (index + 1) + (id ? " (" + id + ")" : " (no valid id)");
  }

  // Local structural check with the shared validator. Returns the rejected records and any whole-batch problems.
  function localCheck(sources, questions, questionBank) {
    var r = V.validateBatch({ sources: sources, questions: questions, isTest: false, ignoreMissingSources: questionBank === true, allowMissingSourceIds: questionBank === true });
    var rejected = { sources: {}, questions: {} }, fatal = [];
    r.errors.forEach(function (e) {
      if (DEFERRED[e.code]) return;
      var w = where(e.path);
      if (!w) { fatal.push(e); return; }
      (rejected[w.kind][w.index] = rejected[w.kind][w.index] || []).push({ code: e.code, path: e.path, message: e.message });
    });
    return { rejected: rejected, fatal: fatal, warnings: r.warnings };
  }

  // dryRunFn(payload) -> Promise<{status:number, body:object}>  (the Edge Function call; injected so tests can simulate the server)
  async function analyze(input, dryRunFn) {
    var sources = input.sources || [], questions = input.questions || [], questionBank = input.questionBank === true;
    var out = { questionBank: questionBank, detected: { sources: sources.length, questions: questions.length }, rejected: [], warnings: [], fatal: null, existing: { questions: [], sources: [] },
                send: { sources: [], questions: [] }, counts: null, serverSummary: null };
    if (!sources.length && !questions.length) { out.fatal = "Nothing to import: both files are empty."; return out; }
    if (sources.length + questions.length > MAX_RECORDS) { out.fatal = "Too many records (" + (sources.length + questions.length) + "). An import may contain at most " + MAX_RECORDS + " sources and questions combined. Split the files."; return out; }
    var local = localCheck(sources, questions, questionBank);
    if (local.fatal.length) { out.fatal = local.fatal.map(function (e) { return e.message; }).join(" "); return out; }
    out.warnings = local.warnings.slice();
    var rej = { sources: {}, questions: {} };
    function reject(kind, idx, errs, origin) {
      var rec = (kind === "questions" ? questions : sources)[idx];
      if (!rej[kind][idx]) rej[kind][idx] = { kind: kind, index: idx, id: recId(rec), label: describe(kind, idx, rec), origin: origin, errors: [] };
      errs.forEach(function (e) { rej[kind][idx].errors.push(e); });
    }
    ["sources", "questions"].forEach(function (k) { Object.keys(local.rejected[k]).forEach(function (i) { reject(k, Number(i), local.rejected[k][i], "file check"); }); });
    function keepList(kind) { var a = kind === "questions" ? questions : sources, k = []; a.forEach(function (_, i) { if (!rej[kind][i]) k.push(i); }); return k; }

    var body = null, status = 0;
    for (var round = 0; round < MAX_ROUNDS; round++) {
      var kS = keepList("sources"), kQ = keepList("questions");
      out.send = { sources: kS.map(function (i) { return sources[i]; }), questions: kQ.map(function (i) { return questions[i]; }) };
      if (!kS.length && !kQ.length) { body = null; break; }
      var res;
      try { res = await dryRunFn({ sources: out.send.sources, questions: out.send.questions, mode: "insert", dryRun: true, questionBank: questionBank }); }
      catch (e) { out.fatal = "Could not reach the import service: " + ((e && e.message) || e); return finish(out, rej, null); }
      status = res.status; body = res.body || {};
      if (body.ok === true) break;
      if (!Array.isArray(body.errors)) { out.fatal = body.error || ("The server refused the check (HTTP " + status + ")."); return finish(out, rej, null); }
      var removed = 0, unmapped = [];
      body.errors.forEach(function (e) {
        var w = where(e.path), kind = null, idx = -1;
        if (w) { kind = w.kind; idx = (kind === "questions" ? kQ : kS)[w.index]; }
        else {
          var m = /^(questions|sources)\.(.+)$/.exec(e.path || "");     // ID_CONFLICT: path is "questions.<ID>"
          if (m) { kind = m[1]; var arr = kind === "questions" ? questions : sources; idx = arr.findIndex(function (r, i) { return recId(r) === m[2] && !rej[kind][i]; }); }
        }
        if (kind && idx !== undefined && idx >= 0) {
          var msg = e.code === "ID_CONFLICT" ? e.message.replace(/\s*\(use update mode\)\.?$/, "") + ". This page never overwrites existing records." : e.message;
          if (!rej[kind][idx]) removed++;
          reject(kind, idx, [{ code: e.code, path: e.path, message: msg }], "database check");
        } else unmapped.push(e);
      });
      if (unmapped.length) { out.fatal = unmapped.map(function (e) { return e.message; }).join(" "); return finish(out, rej, null); }
      if (body.error_count > body.errors.length && !removed) { out.fatal = "The server reported more errors than it listed; fix the first ones and check again."; return finish(out, rej, null); }
      if (!removed) { out.fatal = "The server rejected the batch but the problem could not be traced to a record: " + body.errors.map(function (e) { return e.message; }).join(" "); return finish(out, rej, null); }
      body = null;
    }
    if (body === null && (keepList("sources").length || keepList("questions").length)) { out.fatal = "Checking did not settle after " + MAX_ROUNDS + " rounds; fix the listed problems and check again."; }
    return finish(out, rej, body && body.ok === true ? body : null);
  }

  function finish(out, rej, okBody) {
    var list = [];
    ["sources", "questions"].forEach(function (k) { Object.keys(rej[k]).forEach(function (i) { list.push(rej[k][i]); }); });
    list.sort(function (a, b) { return a.kind === b.kind ? a.index - b.index : (a.kind === "sources" ? -1 : 1); });
    out.rejected = list;
    var rq = list.filter(function (r) { return r.kind === "questions"; }).length, rs = list.length - rq;
    if (okBody) {
      out.serverSummary = okBody;
      var haveQ = {}, haveS = {};
      ((okBody.existing || {}).question_ids || []).forEach(function (x) { haveQ[x] = 1; });
      ((okBody.existing || {}).source_ids || []).forEach(function (x) { haveS[x] = 1; });
      out.existing.questions = out.send.questions.map(recId).filter(function (id) { return haveQ[id]; });
      out.existing.sources = out.send.sources.map(recId).filter(function (id) { return haveS[id]; });
      var qs = okBody.questions || {}, ss = okBody.sources || {};
      out.warnings = out.warnings.concat((okBody.warnings || []).filter(function (w) { return w.code !== "NO_SOURCES"; }));
      out.counts = {
        questionsDetected: out.detected.questions, questionsValid: out.detected.questions - rq, questionsInvalid: rq,
        questionsExisting: qs.unchanged || 0, questionsNew: qs.inserted || 0,
        sourcesDetected: out.detected.sources, sourcesInvalid: rs, sourcesExisting: ss.unchanged || 0, sourcesNew: ss.inserted || 0
      };
    } else if (!out.fatal) {
      out.counts = { questionsDetected: out.detected.questions, questionsValid: 0, questionsInvalid: rq, questionsExisting: 0, questionsNew: 0, sourcesDetected: out.detected.sources, sourcesInvalid: rs, sourcesExisting: 0, sourcesNew: 0 };
    }
    var seen = {};
    out.warnings = out.warnings.filter(function (w) { var k = w.code + "|" + w.path + "|" + w.message; if (seen[k]) return false; seen[k] = 1; return true; });
    return out;
  }

  // What would be sent for the real import. strict = true: refuse unless every detected record is valid (all-or-nothing for the FILES).
  function importPlan(a, strict) {
    if (!a || a.fatal || !a.counts) return { allowed: false, reason: (a && a.fatal) || "Check the files first.", questions: 0, sources: 0 };
    if (strict && a.rejected.length) return { allowed: false, reason: "Strict mode: " + a.rejected.length + " record(s) are invalid, so nothing will be imported until the files are fixed.", questions: 0, sources: 0 };
    var q = a.counts.questionsNew, s = a.counts.sourcesNew;
    if (!q && !s) return { allowed: false, reason: "Nothing new to import: every valid record already exists.", questions: 0, sources: 0 };
    return { allowed: true, questions: q, sources: s, skippedExisting: a.counts.questionsExisting, rejected: a.rejected.length };
  }

  // Sends the checked records. The server writes ALL-OR-NOTHING in one transaction, so a failure never leaves a half-imported batch.
  async function runImport(a, importFn) {
    var plan = importPlan(a, false);
    if (!plan.allowed) return { ok: false, kind: "blocked", message: plan.reason };
    var res;
    try { res = await importFn({ sources: a.send.sources, questions: a.send.questions, mode: "insert", dryRun: false, questionBank: a.questionBank === true }); }
    catch (e) { return { ok: false, kind: "network", message: "The connection failed before a result arrived. The import may or may not have completed: run Check files again; anything already imported will show as \"already in the database\"." }; }
    var b = res.body || {};
    if (b.ok === true) {
      var q = b.questions || {}, s = b.sources || {};
      return { ok: true, imported: { questions: q.inserted || 0, sources: s.inserted || 0 }, skippedExisting: { questions: q.unchanged || 0, sources: s.unchanged || 0 },
               rejected: a.rejected.length, warnings: b.warnings || [] };
    }
    var msg = Array.isArray(b.errors) && b.errors.length ? b.errors.slice(0, 5).map(function (e) { return e.message; }).join(" ") : (b.error || ("The server refused the import (HTTP " + res.status + ")."));
    return { ok: false, kind: "server", status: res.status, message: msg + " Nothing was changed.", rolledBack: b.rolled_back === true };
  }

  var api = { parseFile: parseFile, parseQuestionBank: parseQuestionBank, localCheck: localCheck, analyze: analyze, importPlan: importPlan, runImport: runImport, where: where, MAX_RECORDS: MAX_RECORDS, MAX_FILE_BYTES: MAX_FILE_BYTES, DEFERRED: DEFERRED };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AdminImport = api;
})(typeof window !== "undefined" ? window : globalThis);
