const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const nice = (value = "") => String(value).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const location = (event) => [event.location?.city, event.location?.region, event.location?.country].filter(Boolean).join(", ") || "Location not set";

let allEvents = [];
let trendFilters = { periodDays: 30, category: "all", country: "all", region: "all" };

function renderTrendFilters() {
  const areaMap = new Map();
  allEvents.forEach((event) => {
    const country = event.location?.country || "";
    const region = event.location?.region || "";
    const value = JSON.stringify([country, region || "__none__"]);
    const label = [region || "Unspecified region", country || "Unknown country"].join(", ");
    areaMap.set(value, label);
  });
  const areaSelect = $("#wt-trend-area");
  const options = [...areaMap.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) =>
    `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`
  ).join("");
  areaSelect.innerHTML = '<option value="">All areas</option>' + options;
  areaSelect.value = trendFilters.country === "all" ? "" : JSON.stringify([trendFilters.country, trendFilters.region]);
  $("#wt-trend-days").value = String(trendFilters.periodDays);
  $("#wt-trend-category").value = trendFilters.category;
}

function renderEvents(events, title = "Recent records") {
  $("#wt-events-heading").textContent = title;
  $("#wt-event-count").textContent = `${events.length} records`;
  $("#wt-events").innerHTML = events.length ? events.map((event) => eventCard(event)).join("") : '<p class="wt-empty">No records to show.</p>';
}

function eventCard(event, showReview = false) {
  const source = event.primary_source_url || event.source_url;
  return `<article class="wt-event-card"><div class="wt-event-card__meta"><span>${nice(event.category)}</span><span>${new Date(event.occurred_at).toLocaleDateString()}</span><span class="wt-status wt-status--${escapeHtml(event.status)}">${nice(event.status)}</span></div><h3>${escapeHtml(event.title)}</h3><p>${escapeHtml(event.summary || "No summary recorded.")}</p><footer><span>${escapeHtml(location(event))}</span>${source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noreferrer">Source</a>` : ""}</footer>${showReview ? `<div class="wt-review-actions"><button data-review="verified" data-event="${escapeHtml(event.id)}">Verify</button><button class="secondary" data-review="dismissed" data-event="${escapeHtml(event.id)}">Dismiss</button></div>` : ""}</article>`;
}

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Atlas could not complete that request.");
  return data;
}

async function loadTracker() {
  const trendQuery = new URLSearchParams({ trend_days: String(trendFilters.periodDays) });
  if (trendFilters.category !== "all") trendQuery.set("trend_category", trendFilters.category);
  if (trendFilters.country !== "all") trendQuery.set("trend_country", trendFilters.country);
  if (trendFilters.region !== "all") trendQuery.set("trend_region", trendFilters.region);
  const [dashboard, events] = await Promise.all([request(`/api/weird-things/dashboard?${trendQuery}`), request("/api/weird-things/events")]);
  $("#wt-updated").textContent = `Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  $("#wt-summary").innerHTML = [["Captured", dashboard.summary.total_events], ["Verified", dashboard.summary.verified_events], ["Needs review", dashboard.summary.needs_review], ["Last 7 days", dashboard.summary.last_7_days]].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("");
  $("#wt-review-count").textContent = `${dashboard.reviewQueue.length} open`;
  $("#wt-pattern-count").textContent = `${dashboard.patterns.length} found`;
  allEvents = events.events;
  renderTrendFilters();
  $("#wt-review-queue").innerHTML = dashboard.reviewQueue.length ? dashboard.reviewQueue.map((event) => eventCard(event, true)).join("") : '<p class="wt-empty">Nothing waiting for review.</p>';
  $("#wt-patterns").innerHTML = dashboard.patterns.length ? dashboard.patterns.map((pattern) => `<article class="wt-pattern"><strong>${nice(pattern.category)} cluster</strong><p>${pattern.event_count} verified events in ${escapeHtml([pattern.area.region, pattern.area.country].filter(Boolean).join(", "))} in ${pattern.window_days} days.</p><small>${escapeHtml(pattern.note)}</small></article>`).join("") : '<p class="wt-empty">No verified clusters yet.</p>';
  const trendData = dashboard.trendComparison;
  const trends = trendData?.signals || [];
  const trendLabels = { new_recurrence: "New recurring activity", more_records: "More records than prior period", steady: "Same count as prior period", fewer_records: "Fewer records than prior period", no_recent_recurrence: "No recent recurrence" };
  $("#wt-trend-count").textContent = `${trends.length} signal${trends.length === 1 ? "" : "s"}`;
  $("#wt-trends").innerHTML = trends.length ? trends.map((signal) => {
    const ids = [...signal.current_event_ids, ...signal.previous_event_ids];
    const area = [signal.area.region, signal.area.country].filter(Boolean).join(", ");
    return `<article class="wt-trend"><div class="wt-trend__top"><strong>${nice(signal.category)} · ${escapeHtml(area)}</strong><span>${escapeHtml(trendLabels[signal.trend] || "Recorded activity")}</span></div><p><strong>${signal.current_count}</strong> verified in the latest ${trendData.period_days} days; <strong>${signal.previous_count}</strong> in the prior ${trendData.period_days} days.</p><button class="secondary" type="button" data-trend-ids="${escapeHtml(JSON.stringify(ids))}" data-trend-title="${escapeHtml(`${nice(signal.category)} · ${area}`)}">View matched records</button></article>`;
  }).join("") : '<p class="wt-empty">No recurring signals meet the two-record threshold yet.</p>';
  $("#wt-trends").querySelectorAll("[data-trend-ids]").forEach((button) => button.addEventListener("click", () => {
    const ids = new Set(JSON.parse(button.dataset.trendIds));
    renderEvents(allEvents.filter((event) => ids.has(event.id)), button.dataset.trendTitle);
    $("#wt-events").scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  renderEvents(allEvents);
  document.querySelectorAll("[data-review]").forEach((button) => button.addEventListener("click", async () => {
    const action = button.dataset.review;
    button.disabled = true;
    try { await request(`/api/weird-things/events/${encodeURIComponent(button.dataset.event)}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, reviewer: "Atlas owner", rationale: action === "verified" ? "Reviewed and verified in Atlas." : "Dismissed after review." }) }); await loadTracker(); }
    catch (error) { alert(error.message); button.disabled = false; }
  }));
}

$("#wt-intake-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("#wt-form-status"); status.textContent = "Adding…";
  const payload = { id: `wt-${Date.now()}`, title: $("#wt-title").value.trim(), category: $("#wt-category").value, occurred_at: $("#wt-date").value, source_url: $("#wt-source").value.trim(), contributor: "Atlas owner", location: { country: $("#wt-country").value.trim(), region: $("#wt-region").value.trim() }, summary: $("#wt-summary-text").value.trim() };
  try { await request("/api/weird-things/intake", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); event.target.reset(); status.textContent = "Added to review."; await loadTracker(); }
  catch (error) { status.textContent = error.message; }
});

$("#wt-trend-filters").addEventListener("change", () => {
  trendFilters.periodDays = Number($("#wt-trend-days").value);
  trendFilters.category = $("#wt-trend-category").value;
  const areaValue = $("#wt-trend-area").value;
  if (!areaValue) {
    trendFilters.country = "all";
    trendFilters.region = "all";
  } else {
    const [country, region] = JSON.parse(areaValue);
    trendFilters.country = country || "all";
    trendFilters.region = region || "__none__";
  }
  loadTracker().catch((error) => { $("#wt-updated").textContent = error.message; });
});
$("#wt-show-all-events").addEventListener("click", () => renderEvents(allEvents));
$("#wt-date").value = new Date().toISOString().slice(0, 10);
loadTracker().catch((error) => { $("#wt-updated").textContent = error.message; });
