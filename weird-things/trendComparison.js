import { CATEGORIES } from "./weirdThingsTracker.js";

const DAY_MS = 86_400_000;
const SUPPORTED_PERIODS = [7, 30, 90];
const normalized = (value = "") => String(value).trim().toLowerCase();

function validDate(value, label) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) throw new Error(`${label} must be a valid date`);
  return parsed;
}

function periodKey(event) {
  const country = (event.location.country || "Unknown").trim();
  const region = (event.location.region || "Unspecified region").trim();
  return {
    key: [event.category, normalized(country), normalized(region)].join("|"),
    category: event.category,
    country,
    region
  };
}

/**
 * Compares verified event counts across adjacent periods for a selected
 * category and geographic area. Counts describe tracker records only.
 */
export function buildTrendComparison(tracker, referenceDate = new Date(), {
  periodDays = 30,
  minimumEvents = 2,
  category,
  country,
  region
} = {}) {
  const end = validDate(referenceDate, "referenceDate");
  if (!SUPPORTED_PERIODS.includes(periodDays)) throw new Error("periodDays must be 7, 30, or 90");
  if (!Number.isInteger(minimumEvents) || minimumEvents < 2) throw new Error("minimumEvents must be an integer of at least 2");
  if (category && !CATEGORIES.includes(category)) throw new Error("category is not supported");

  const currentStart = new Date(end.valueOf() - periodDays * DAY_MS);
  const previousStart = new Date(currentStart.valueOf() - periodDays * DAY_MS);
  const groups = new Map();

  tracker.listEvents({ status: "verified", category, country }).forEach((event) => {
    if (region !== undefined && region !== null) {
      const requestedRegion = region === "__none__" ? "" : normalized(region);
      if (normalized(event.location.region || "") !== requestedRegion) return;
    }
    const occurred = validDate(event.occurred_at, "occurred_at");
    const current = occurred >= currentStart && occurred <= end;
    const previous = occurred >= previousStart && occurred < currentStart;
    if (!current && !previous) return;

    const area = periodKey(event);
    const row = groups.get(area.key) || {
      category: area.category,
      area: { country: area.country, region: area.region },
      current_event_ids: [],
      previous_event_ids: []
    };
    (current ? row.current_event_ids : row.previous_event_ids).push(event.id);
    groups.set(area.key, row);
  });

  const signals = [...groups.values()]
    .map((row) => {
      const current_count = row.current_event_ids.length;
      const previous_count = row.previous_event_ids.length;
      const trend = current_count > previous_count
        ? (previous_count === 0 ? "new_recurrence" : "more_records")
        : current_count === previous_count
          ? "steady"
          : current_count === 0
            ? "no_recent_recurrence"
            : "fewer_records";
      return {
        ...row,
        current_count,
        previous_count,
        change: current_count - previous_count,
        trend
      };
    })
    .filter((row) => Math.max(row.current_count, row.previous_count) >= minimumEvents)
    .sort((a, b) => b.current_count - a.current_count || b.previous_count - a.previous_count || a.category.localeCompare(b.category));

  return {
    generated_at: end.toISOString(),
    period_days: periodDays,
    minimum_events: minimumEvents,
    filters: {
      category: category || null,
      country: country || null,
      region: region || null
    },
    current_window: { starts_at: currentStart.toISOString(), ends_at: end.toISOString() },
    previous_window: { starts_at: previousStart.toISOString(), ends_before: currentStart.toISOString() },
    signals,
    guardrail: "Counts include verified tracker records only. They describe what is recorded, not real-world prevalence, risk, prediction, or causation."
  };
}
