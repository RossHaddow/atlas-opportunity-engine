const DAY_MS = 86_400_000;

function validDate(value, label) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) throw new Error(`${label} must be a valid date`);
  return parsed;
}

function periodKey(event) {
  const country = (event.location.country || "Unknown").trim();
  const region = (event.location.region || "Unspecified region").trim();
  return {
    key: [event.category, country.toLowerCase(), region.toLowerCase()].join("|"),
    category: event.category,
    country,
    region
  };
}

/**
 * Compares verified event counts for the latest period with the preceding
 * period. Counts are descriptive and do not establish prevalence or risk.
 */
export function buildTrendComparison(tracker, referenceDate = new Date(), {
  periodDays = 30,
  minimumEvents = 2
} = {}) {
  const end = validDate(referenceDate, "referenceDate");
  if (!Number.isInteger(periodDays) || periodDays < 1) throw new Error("periodDays must be a positive integer");
  if (!Number.isInteger(minimumEvents) || minimumEvents < 2) throw new Error("minimumEvents must be an integer of at least 2");

  const currentStart = new Date(end.valueOf() - periodDays * DAY_MS);
  const previousStart = new Date(currentStart.valueOf() - periodDays * DAY_MS);
  const groups = new Map();

  tracker.listEvents({ status: "verified" }).forEach((event) => {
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
    current_window: { starts_at: currentStart.toISOString(), ends_at: end.toISOString() },
    previous_window: { starts_at: previousStart.toISOString(), ends_before: currentStart.toISOString() },
    signals,
    guardrail: "Counts include verified tracker records only. They describe what is recorded, not real-world prevalence, risk, prediction, or causation."
  };
}
