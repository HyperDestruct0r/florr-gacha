#!/usr/bin/env python3
"""Builds deploy/edge-functions/<name>/index.ts: every Edge Function as ONE self-contained file for Supabase Dashboard
(Edge Functions -> Deploy a new function -> Via Editor). Only trivia-import has a shared import; its helper is inlined here.
Source of truth stays supabase/functions/**; re-run this script after editing them."""
import os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(R, "supabase", "functions"); OUT = os.path.join(R, "deploy", "edge-functions")
shared = open(os.path.join(SRC, "_shared", "trivia-validate.mjs")).read()
shared = re.sub(r"(?m)^export (const|function) ", r"\1 ", shared)
for name in ["open-pack", "craft", "admin-set-username", "trivia-import"]:
    t = open(os.path.join(SRC, name, "index.ts")).read()
    imp = 'import { unwrap, validateBatch } from "../_shared/trivia-validate.mjs";\n'
    if imp in t:
        t = t.replace(imp, "")
        t = "// @ts-nocheck  (generated, self-contained: _shared/trivia-validate.mjs is inlined below)\n" + t + "\n// ===== inlined from supabase/functions/_shared/trivia-validate.mjs =====\n" + shared
    assert "../_shared" not in t
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.ts"), "w").write(t)
print("ok")
