# Weird Things Tracker — Build 7: Trend Filters

## Complete

Build 7 makes the recurring-signal comparison configurable:

- Select 7-, 30-, or 90-day comparison windows.
- Filter trends by category and by country/region.
- Keep the minimum of two verified records in either window.
- Keep the matched-record drill-down; selected filters refresh the signal list.

Unreviewed and dismissed reports do not contribute to comparisons. Counts describe Atlas records, not real-world prevalence, risk, prediction, or causation.

## Payload validation repair

The payload validator previously defaulted to 16 segments, while the repository contains numbered parts 00 through 21 and Render assembles all matching parts. It now discovers all numbered segments, checks that they are nonempty and contiguous, validates the optional `ATLAS_EXPECTED_PARTS` override, then decodes and checks the complete archive.

## Files

- `weird-things/trendComparison.js`: period, category, and area filters
- `weird-things/dashboard.js` and `server.js`: filter parameters in the dashboard response
- `public/weird-things.html`, `public/weird-things.js`, and `public/weird-things.css`: filter controls and behavior
- `scripts/verify-atlas.sh`: dynamic segmented-payload validation
