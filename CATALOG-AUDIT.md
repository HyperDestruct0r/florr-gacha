# Catalog audit — Pass 1.1

## Scope
This patch applies the requested strict/hidden policy to the catalog supplied in Claude's ZIP. It does not claim to have independently confirmed every petal against a live game client. The existing `needsVerification` flags are treated as unresolved.

## Current supplied database
- Total catalog records: **119**
- Records flagged `needsVerification`: **26**
- Records visible to players under the strict policy: **93**
- Total rarity combinations in the raw catalog: **1,027**
- Pullable rarity combinations after hiding pending records and excluding non-pullable Unique rarity: **727**
- Missing icon files for catalog records: **0**
- Duplicate IDs: **0**
- Duplicate display names: **0**

## Pending records (hidden)
The following remain in `data/petals.json` for future review and are not eligible for pulls or displayed in the collection book: 

| ID | Display name | Proposed starting rarity |
|---|---|---|
| `mecha-antennae` | Mecha Antennae | Rare |
| `bandage` | Bandage | Mythic |
| `bean` | Bean | Common |
| `broccoli` | Broccoli | Common |
| `magic-bubble` | Magic Bubble | Common |
| `magic-cactus` | Magic Cactus | Common |
| `clay` | Clay | Common |
| `magic-cotton` | Magic Cotton | Common |
| `crown` | Crown | Unique |
| `crown-pharaoh` | Crown (pharaoh icon) | Unique |
| `dust` | Dust | Common |
| `goggles` | Goggles | Common |
| `leaf-grey` | Leaf (grey icon) | Mythic |
| `magic-leaf` | Magic Leaf | Unusual |
| `lentil` | Lentil | Common |
| `lotus` | Lotus | Common |
| `mecha-missile` | Mecha Missile | Mythic |
| `mana-orb` | Mana Orb | Common |
| `sacrifice` | Sacrifice | Super |
| `sawblade` | Sawblade | Common |
| `splitter` | Splitter | Super |
| `blood-stinger` | Blood Stinger | Common |
| `magic-stinger` | Magic Stinger | Common |
| `totem` | Totem | Unusual |
| `triangle` | Triangle | Common |
| `web-star` | Web (blue star icon) | Rare |

## Changes made
1. Pending entries are excluded from rarity pools and collection completion.
2. Pull validation rejects pending entries, including direct attempts to inject them.
3. Inventory and profile counts ignore pending entries, including any pre-existing local save records.
4. Collection Book and unique-petal profile totals use the verified/visible catalog only.
5. The legacy `tools/build.py` screenshot transcription script is disabled because it could overwrite the curated database and assets.
6. Added tests for pending-entry exclusion and icon/ID integrity.

## Important limitation
The 93 currently visible entries are simply the entries not previously flagged by Claude. Their starting rarities have not all been independently re-verified in this patch. The count of 119 also differs from the wiki's stated 118-petal count and needs reconciliation before calling the catalog complete. The four screenshots remain the primary evidence to inspect for this reconciliation.
