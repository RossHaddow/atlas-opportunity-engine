# Weird Things Tracker — Build 6: High-Level Trend Comparison

## Complete

Build 6 adds a 30-day comparison view for recurring signals. It groups **verified** tracker events by category and region, then compares the latest 30 days with the preceding 30 days.

A signal appears only when at least two verified events occur in either comparison window. Each row reports the two counts and labels the direction as new recurrence, more records, steady, fewer records, or no recent recurrence. The matched event IDs support a direct drill-down to the records.

## Safeguards

- Captured, needs-review, and dismissed reports do not affect trend counts.
- A single event is not treated as a recurring signal.
- Counts describe records in Atlas; they do not measure real-world prevalence, risk, or causation.
- No external feed, automated alert, or data collection was added.

## Files

- `weird-things/trendComparison.js`: comparison logic
- `weird-things/dashboard.js`: includes the comparison in the dashboard response
- `public/weird-things.html`, `public/weird-things.js`, and `public/weird-things.css`: trend panel and record drill-down
