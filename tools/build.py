#!/usr/bin/env python3
"""Deprecated screenshot reconstruction script.

The original script contains a manually transcribed catalog and writes directly
over data/petals.json and icon assets. It is intentionally disabled so a future
run cannot overwrite catalog corrections or verified metadata.
"""
raise SystemExit(
    "The legacy screenshot builder is disabled because it can overwrite the "
    "curated petal catalog. Edit data/petals.json deliberately and keep its "
    "matching data/petals.js copy synchronized instead."
)
