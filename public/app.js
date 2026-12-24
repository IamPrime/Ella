const countryFilter = document.getElementById("countryFilter");
const seasonFilter = document.getElementById("seasonFilter");
const roleFilter = document.getElementById("roleFilter");
const outcomeFilter = document.getElementById("outcomeFilter");
const profilePanel = document.getElementById("profilePanel");
const statsPanel = document.getElementById("seasonStats");
const showContextPanel = document.getElementById("showContext");
const tooltip = document.getElementById("tooltip");
const mapRoot = document.getElementById("mapRoot");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomResetBtn = document.getElementById("zoomResetBtn");
const graphZoomInBtn = document.getElementById("graphZoomInBtn");
const graphZoomOutBtn = document.getElementById("graphZoomOutBtn");
const graphZoomResetBtn = document.getElementById("graphZoomResetBtn");
const timelinePlayerSelect = document.getElementById("timelinePlayerSelect");
const languageModeToggle = document.getElementById("languageModeToggle");
const analyticsMenuBtn = document.getElementById("analyticsMenuBtn");
const analyticsMenu = document.getElementById("analyticsMenu");
const tabNav = document.querySelector(".tab-nav");
const analyticsMenuHost = analyticsMenuBtn?.closest(".analytics-menu");
const liveStatus = document.getElementById("liveStatus");
const mapNote = document.getElementById("mapNote");
const leaderboardNote = document.getElementById("leaderboardNote");
const rankBySelect = document.getElementById("rankBySelect");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrowScreen = window.matchMedia("(max-width: 620px)");
const filtersBox = document.getElementById("filtersBox");
const filtersSummary = document.getElementById("filtersSummary");
// Phones start with the filters folded into their one-line summary; wider screens always show them.
if (filtersBox && narrowScreen.matches) filtersBox.open = false;
narrowScreen.addEventListener("change", (event) => {
  if (!event.matches && filtersBox) filtersBox.open = true;
  requestAnimationFrame(updateResponsiveTabs);
});

// Data comes from scraped sources, so every value interpolated into innerHTML goes through esc().
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

// Only http(s) links are rendered; anything else (javascript:, data:) becomes no link.
function safeUrl(url) {
  try {
    const parsed = new URL(url, window.location.href);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

function sourceLink(source) {
  if (!source) return tr("unknown");
  const href = safeUrl(source.url);
  const label = esc(source.title || source.url);
  return href ? `<a href="${esc(href)}" target="_blank" rel="noreferrer">${label}</a>` : label;
}

// Zoom animations collapse to an instant jump for people who ask for reduced motion.
function motionMs(ms) {
  return reduceMotion.matches ? 0 : ms;
}

// Edition names that differ from the map's country names (the world map calls Czechia "Czech Republic").
const COUNTRY_NAME_LOOKUP = {
  "Belgium (Flanders)": ["Belgium"],
  "Belgium (Wallonia)": ["Belgium"],
  Czechia: ["Czechia", "Czech Republic"],
  "India (Hindi)": ["India"],
  "India (Telugu)": ["India"],
  "United Kingdom": [
    "United Kingdom",
    "UK",
    "Great Britain",
    "United Kingdom of Great Britain and Northern Ireland",
    "England",
    "Scotland",
    "Wales",
    "Northern Ireland"
  ],
  "United States": ["United States of America", "United States", "USA"],
  Australia: ["Australia"],
  "New Zealand": ["New Zealand"],
  Canada: ["Canada"]
};

const COUNTRY_CODE_LOOKUP = {
  "United Kingdom": ["GB", "GBR", "UK"],
  "United States": ["US", "USA"],
  Australia: ["AU", "AUS"],
  "New Zealand": ["NZ", "NZL"],
  Canada: ["CA", "CAN"]
};

const COUNTRY_UI_LOCALE_FALLBACK = {
  "United Kingdom": "en-GB",
  "United States": "en-US",
  Australia: "en-AU",
  "New Zealand": "en-NZ",
  Canada: "en-CA",
  Netherlands: "nl-NL",
  Bulgaria: "bg-BG",
  "Belgium (Flanders)": "nl-BE",
  "Belgium (Wallonia)": "fr-BE",
  Czechia: "cs-CZ",
  Finland: "fi-FI",
  Denmark: "da-DK",
  Russia: "ru-RU",
  Estonia: "et-EE",
  Greece: "el-GR",
  France: "fr-FR",
  Germany: "de-DE",
  Hungary: "hu-HU",
  "India (Hindi)": "hi-IN",
  "India (Telugu)": "te-IN",
  Ireland: "en-IE",
  Israel: "he-IL",
  Italy: "it-IT",
  Norway: "nb-NO",
  Poland: "pl-PL",
  Portugal: "pt-PT",
  Romania: "ro-RO",
  Spain: "es-ES",
  Sweden: "sv-SE",
  "Canada (Québec)": "fr-CA",
  Ukraine: "uk-UA"
};

let worldGeoJson = null;
let currentContestants = [];
let selectedParticipationId = null;
let activeTab = "tab-map";
let showSources = false;
let graphSimulation = null;
let activeLocale = "en-US";
let activeCountryLanguages = ["English"];
let useCountryLanguageUi = true;
let activeUiLanguage = "en";
const languageKitsByCountry = new Map();
const RTL_LANGUAGES = ["he"];
const profileCache = new Map();

const LANGUAGE_TO_LOCALE = {
  english: "en-US",
  french: "fr-FR",
  dutch: "nl-NL",
  bulgarian: "bg-BG",
  czech: "cs-CZ",
  finnish: "fi-FI",
  danish: "da-DK",
  estonian: "et-EE",
  greek: "el-GR",
  german: "de-DE",
  hungarian: "hu-HU",
  hindi: "hi-IN",
  telugu: "te-IN",
  hebrew: "he-IL",
  italian: "it-IT",
  norwegian: "nb-NO",
  polish: "pl-PL",
  portuguese: "pt-PT",
  romanian: "ro-RO",
  russian: "ru-RU",
  spanish: "es-ES",
  swedish: "sv-SE",
  ukrainian: "uk-UA"
};

/* Map Setup */
const svg = d3
  .select("#mapRoot")
  .append("svg")
  .attr("role", "group")
  .style("width", "100%")
  .style("height", "100%");

const mapLayer = svg.append("g");
const pointsLayer = svg.append("g");
const labelsLayer = svg.append("g");

// Upper bound raised from 8x to 40x so small, tightly-clustered countries (e.g. UK)
// can be zoomed in far enough to separate individual contestant points.
const zoomBehavior = d3.zoom().scaleExtent([0.1, 40]).on("zoom", (event) => {
  mapLayer.attr("transform", event.transform);
  pointsLayer.attr("transform", event.transform);
  labelsLayer.attr("transform", event.transform);
});

svg.call(zoomBehavior).on("dblclick.zoom", null);

zoomInBtn.addEventListener("click", () => {
  svg.transition().duration(motionMs(180)).call(zoomBehavior.scaleBy, 1.4);
});

zoomOutBtn.addEventListener("click", () => {
  svg.transition().duration(motionMs(180)).call(zoomBehavior.scaleBy, 0.7);
});

zoomResetBtn.addEventListener("click", () => {
  svg.transition().duration(motionMs(220)).call(zoomBehavior.transform, d3.zoomIdentity);
});

/* Social Graph pan/zoom (re-bound each render since the graph SVG is rebuilt) */
let graphZoomBehavior = null;
let graphSvgSelection = null;

graphZoomInBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(motionMs(180)).call(graphZoomBehavior.scaleBy, 1.4);
});

graphZoomOutBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(motionMs(180)).call(graphZoomBehavior.scaleBy, 0.7);
});

graphZoomResetBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(motionMs(220)).call(graphZoomBehavior.transform, d3.zoomIdentity);
});

/* Tab Switching */
const tabButtons = document.querySelectorAll(".tab-btn, .analytics-menu-list button");
const analyticsTabButtons = [...tabButtons].filter((button) => button.dataset.tab);
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetTab = btn.dataset.tab;
    if (!targetTab) return;
    if (activeTab === targetTab) return;

    tabButtons.forEach((b) => {
      b.classList.remove("active");
      b.removeAttribute("aria-current");
    });
    document.querySelectorAll(".tab-content").forEach((panel) => panel.classList.remove("active"));

    btn.classList.add("active");
    btn.setAttribute("aria-current", "true");
    const activePanel = document.getElementById(targetTab);
    if (activePanel) activePanel.classList.add("active");

    activeTab = targetTab;
    if (analyticsMenu) analyticsMenu.hidden = true;
    if (analyticsMenuBtn) analyticsMenuBtn.setAttribute("aria-expanded", "false");
    syncAnalyticsMenuActive();
    handleTabActivation(targetTab);
  });
});

// Sub-tabs inside a tab: show one panel at a time, then re-render so charts size to the visible panel.
document.querySelectorAll(".subtabs").forEach((group) => {
  group.addEventListener("click", (event) => {
    const button = event.target.closest(".subtab-btn");
    if (!button || button.classList.contains("active")) return;
    group.querySelectorAll(".subtab-btn").forEach((b) => {
      const selected = b === button;
      b.classList.toggle("active", selected);
      b.setAttribute("aria-selected", String(selected));
      document.getElementById(b.getAttribute("aria-controls"))?.classList.toggle("active", selected);
    });
    handleTabActivation(activeTab);
  });
});

function setAnalyticsMenuOpen(open) {
  analyticsMenu.hidden = !open;
  analyticsMenuBtn.setAttribute("aria-expanded", String(open));
}

analyticsMenuBtn?.addEventListener("click", () => setAnalyticsMenuOpen(analyticsMenu.hidden));

// Escape closes the menu and returns focus to its button; a click anywhere outside closes it.
analyticsMenuHost?.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || analyticsMenu.hidden) return;
  setAnalyticsMenuOpen(false);
  analyticsMenuBtn.focus();
});

document.addEventListener("click", (event) => {
  if (analyticsMenu && !analyticsMenu.hidden && !analyticsMenuHost.contains(event.target)) setAnalyticsMenuOpen(false);
});

// Highlight "More analytics" while the active view is one of the tabs folded into its menu.
function syncAnalyticsMenuActive() {
  analyticsMenuBtn?.classList.toggle("active", Boolean(analyticsMenu?.querySelector(".active")));
}

function updateResponsiveTabs() {
  if (!tabNav || !analyticsMenu || !analyticsMenuHost || !analyticsMenuBtn) return;

  analyticsTabButtons.forEach((button) => tabNav.insertBefore(button, analyticsMenuHost));
  analyticsMenu.replaceChildren();
  analyticsMenuHost.hidden = false;

  const gap = Number.parseFloat(getComputedStyle(tabNav).gap) || 0;
  const availableWidth = tabNav.clientWidth;
  const tabWidth = (buttons) => buttons.reduce((width, button) => width + button.offsetWidth, 0) + Math.max(0, buttons.length - 1) * gap;
  const shownTabs = analyticsTabButtons.filter((button) => !button.hidden);
  const allFit = tabWidth(shownTabs) <= availableWidth || narrowScreen.matches;

  if (allFit) {
    analyticsMenuHost.hidden = true;
    analyticsMenu.hidden = true;
    analyticsMenuBtn.setAttribute("aria-expanded", "false");
    syncAnalyticsMenuActive();
    return;
  }

  const visibleTabs = [];
  for (const button of shownTabs) {
    const candidateTabs = [...visibleTabs, button];
    const itemCount = candidateTabs.length + 1;
    if (tabWidth(candidateTabs) + analyticsMenuBtn.offsetWidth + itemCount * gap > availableWidth && visibleTabs.length) break;
    visibleTabs.push(button);
  }

  shownTabs.slice(visibleTabs.length).forEach((button) => analyticsMenu.appendChild(button));
  analyticsMenu.hidden = true;
  analyticsMenuBtn.setAttribute("aria-expanded", "false");
  syncAnalyticsMenuActive();
}

if (typeof ResizeObserver !== "undefined" && document.querySelector(".main-display")) {
  let resizeFrame;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(updateResponsiveTabs);
  }).observe(document.querySelector(".main-display"));
}

function handleTabActivation(tabId) {
  if (tabId === "tab-map") {
    renderMap(currentContestants);
  } else if (tabId === "tab-leaderboard") {
    loadAndRenderLeaderboard();
  } else if (tabId === "tab-voting") {
    loadAndRenderVotingAnalytics();
  } else if (tabId === "tab-outcomes") {
    loadAndRenderOutcomeFunnel();
  } else if (["tab-survival", "tab-win-rates", "tab-eliminations", "tab-placements", "tab-diversity"].includes(tabId)) {
    loadAndRenderAdvancedAnalytics(tabId);
  } else if (tabId === "tab-timeline") {
    loadAndRenderTimeline();
  } else if (tabId === "tab-graph") {
    loadAndRenderSocialGraph();
  }
}

// Reads a colour token from styles.css :root, so SVG attributes and CSS share one palette.
// Attributes (not inline styles) keep CSS rules such as the keyboard focus ring able to override them.
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function roleColor(role) {
  if (role === "traitor") return cssVar("--role-traitor");
  if (role === "faithful") return cssVar("--role-faithful");
  return cssVar("--role-unknown");
}

function rolePill(role) {
  const known = role === "faithful" || role === "traitor" ? role : "unknown";
  return `<span class="role-pill ${known}">${esc(tr(role || "unknown"))}</span>`;
}

function tr(key) {
  const table = TRANSLATIONS[activeUiLanguage] || TRANSLATIONS.en;
  return table[key] ?? TRANSLATIONS.en[key] ?? key;
}

function normalizeLanguageName(raw) {
  if (!raw) return "english";
  return String(raw)
    .split("(")[0]
    .trim()
    .toLowerCase();
}

function preferredKitLanguage(languages) {
  const normalized = (languages || []).map((entry) => ({ raw: entry, normalized: normalizeLanguageName(entry) }));
  const nonEnglish = normalized.find((entry) => entry.normalized !== "english");
  return (nonEnglish || normalized[0] || { raw: "English" }).raw;
}

function localeFromLanguage(language, country) {
  const normalized = normalizeLanguageName(language);
  const mapped = LANGUAGE_TO_LOCALE[normalized];
  if (!mapped) return COUNTRY_UI_LOCALE_FALLBACK[country] || "en-US";

  if (normalized === "french" && (country === "Canada" || country === "Canada (Québec)")) return "fr-CA";
  if (normalized === "dutch" && country === "Belgium (Flanders)") return "nl-BE";
  if (normalized === "french" && country === "Belgium (Wallonia)") return "fr-BE";
  return mapped;
}

function applyStaticTranslations() {
  const update = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };

  update("subtitleText", tr("appSubtitle"));
  update("filtersTitleText", tr("filters"));
  update("countryLabelText", tr("country"));
  update("seasonLabelText", tr("season"));
  update("roleLabelText", tr("role"));
  update("outcomeLabelText", tr("outcome"));
  update("roleOptionAllText", tr("allRoles"));
  update("roleOptionFaithfulText", tr("faithful"));
  update("roleOptionTraitorText", tr("traitor"));
  update("outcomeOptionAllText", tr("allOutcomes"));
  update("outcomeOptionWinnerText", tr("winner"));
  update("outcomeOptionFinaleText", tr("finale"));
  update("outcomeOptionBanishmentText", tr("banishment"));
  update("outcomeOptionMurderText", tr("murder"));
  update("outcomeOptionQuitText", tr("quit"));
  update("outcomeOptionRemovedText", tr("removed"));
  update("outcomeOptionEliminatedText", tr("eliminated"));
  update("tabMapBtnText", tr("tabMap"));
  update("tabLeaderboardBtnText", tr("tabLeaderboard"));
  update("tabVotingBtnText", tr("tabVoting"));
  update("analyticsMenuBtn", tr("moreAnalytics"));
  update("tabOutcomeBtnText", tr("outcomeFunnel"));
  update("tabSurvivalBtnText", tr("survival"));
  update("tabWinRatesBtnText", tr("winRates"));
  update("tabEliminationsBtnText", tr("eliminationTimeline"));
  update("tabPlacementsBtnText", tr("placements"));
  update("tabDiversityBtnText", tr("diversity"));
  update("tabTimelineBtnText", tr("tabTimeline"));
  update("tabGraphBtnText", tr("tabGraph"));
  update("mapHintText", tr("mapHint"));
  update("contestantGeographyTitle", tr("contestantGeography"));
  update("contestantProfileTitle", tr("contestantProfile"));
  update("zoomResetBtn", tr("reset"));
  update("graphZoomResetBtn", tr("reset"));
  update("outcomeFunnelTitle", tr("outcomeFunnelTitle"));
  update("outcomeFunnelHint", tr("outcomeFunnelHint"));
  update("survivalTitle", tr("survivalTitle"));
  update("survivalHint", tr("survivalHint"));
  update("winRatesTitle", tr("winRatesTitle"));
  update("winRatesHint", tr("winRatesHint"));
  update("eliminationsTitle", tr("eliminationsTitle"));
  update("eliminationsHint", tr("eliminationsHint"));
  update("placementsTitle", tr("placementsTitle"));
  update("placementsHint", tr("placementsHint"));
  update("diversityTitle", tr("diversityTitle"));
  update("diversityHint", tr("diversityHint"));
  update("subChartBtn", tr("subChart"));
  update("subTableBtn", tr("subTable"));
  update("subRoundTableBtn", tr("roundtable"));
  update("subSummaryBtn", tr("subSummary"));
  update("subAccuracyBtn", tr("subAccuracy"));
  update("subVoteLogBtn", tr("subVoteLog"));
  update("languageModeEnglishText", tr("modeEnglish"));
  update("languageModeCountryText", tr("modeCountry"));
  update("leaderboardTitle", tr("leaderboardTitle"));
  update("leaderboardHint", tr("leaderboardHint"));
  update("votingTitle", tr("votingTitle"));
  update("votingHint", tr("votingHint"));
  update("timelineTitle", tr("timelineTitle"));
  update("timelineHint", tr("timelineHint"));
  update("selectPlayerText", tr("selectPlayer"));
  update("graphTitle", tr("graphTitle"));
  update("graphHint", tr("graphHint"));
  update("rankByLabel", tr("rankBy"));
  update("languageLabelText", tr("languageModeLabel"));
  update("legendFaithful", tr("faithful"));
  update("legendTraitor", tr("traitor"));
  update("legendWinner", tr("winner"));
  if (rankBySelect) ["total", "traitors", "faithfuls", "winners"].forEach((key, i) => { rankBySelect.options[i].textContent = tr(key); });
  ["zoomInBtn", "graphZoomInBtn"].forEach((id) => setLabel(id, tr("zoomIn")));
  ["zoomOutBtn", "graphZoomOutBtn"].forEach((id) => setLabel(id, tr("zoomOut")));
  // The name keeps the visible words (WCAG 2.5.3); the longer explanation is the description.
  if (languageModeToggle) languageModeToggle.setAttribute("aria-label", `${tr("modeEnglish")} / ${tr("modeCountry")}`);
  update("languageSwitchHint", tr("languageSwitchLabel"));
  mapRoot.querySelector("svg")?.setAttribute("aria-label", tr("contestantGeography"));
  requestAnimationFrame(updateResponsiveTabs);
}

// Icon-only buttons: the accessible name and the hover tooltip say the same thing.
function setLabel(id, label) {
  const node = document.getElementById(id);
  if (!node) return;
  node.setAttribute("aria-label", label);
  node.title = label;
}

function humanizeLocationType(locationType) {
  if (!locationType) return tr("unknown");
  return locationType
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function resolveLanguageKit(country) {
  const existing = languageKitsByCountry.get(country);
  if (existing) {
    return {
      country,
      languages: Array.isArray(existing.languages) && existing.languages.length ? existing.languages : ["English"],
      ui_locale: existing.ui_locale || COUNTRY_UI_LOCALE_FALLBACK[country] || "en-US"
    };
  }

  return {
    country,
    languages: ["English"],
    ui_locale: COUNTRY_UI_LOCALE_FALLBACK[country] || "en-US"
  };
}

function englishLocaleForCountry(country) {
  const fallback = COUNTRY_UI_LOCALE_FALLBACK[country] || "en-US";
  return String(fallback).startsWith("en-") ? fallback : "en-US";
}

function applyCountryLanguageKit(country) {
  const kit = resolveLanguageKit(country);
  const selectedLanguage = useCountryLanguageUi ? preferredKitLanguage(kit.languages) : "English";
  activeLocale = useCountryLanguageUi
    ? localeFromLanguage(selectedLanguage, country)
    : englishLocaleForCountry(country);
  activeCountryLanguages = kit.languages;
  const languagePrefix = String(activeLocale).split("-")[0].toLowerCase();
  activeUiLanguage = TRANSLATIONS[languagePrefix] ? languagePrefix : "en";
  document.documentElement.lang = String(activeLocale).split("-")[0];
  document.documentElement.dir = RTL_LANGUAGES.includes(activeUiLanguage) ? "rtl" : "ltr";

  applyStaticTranslations();
}

function humanizeTimestamp(isoValue) {
  if (!isoValue) return tr("unknown");
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return isoValue;

  return new Intl.DateTimeFormat(activeLocale || undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short"
  }).format(parsed);
}

async function jsonFetch(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (networkErr) {
    console.error(`jsonFetch network error for ${url}:`, networkErr);
    throw new Error("Unable to reach the server. Please check your connection and try again.");
  }

  if (!res.ok) {
    console.error(`jsonFetch failed for ${url}: ${res.status} ${res.statusText}`);
    throw new Error("Unable to retrieve data right now. Please try again shortly.");
  }

  return res.json();
}

function buildQueryString() {
  const params = new URLSearchParams();
  if (countryFilter.value) params.set("country", countryFilter.value);
  if (seasonFilter.value) params.set("seasonId", seasonFilter.value);
  if (roleFilter.value) params.set("role", roleFilter.value);
  if (outcomeFilter.value) params.set("outcome", outcomeFilter.value);
  return params.toString();
}

function clearSelect(select) {
  while (select.options.length > 0) {
    select.remove(0);
  }
}

function fillCountryFilter(countries) {
  clearSelect(countryFilter);
  countries.forEach((country) => {
    const option = document.createElement("option");
    option.value = country;
    option.textContent = country;
    countryFilter.appendChild(option);
  });
}

function fillSeasonFilter(seasons) {
  const currentValue = seasonFilter.value;
  clearSelect(seasonFilter);

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = tr("allSeasonsInCountry");
  seasonFilter.appendChild(allOption);

  seasons
    .sort((a, b) => a.season_number - b.season_number)
    .forEach((season) => {
      const option = document.createElement("option");
      option.value = season.id;
      option.textContent = `${season.franchise_name} - ${tr("season")} ${season.season_number}`;
      seasonFilter.appendChild(option);
    });

  if ([...seasonFilter.options].some((o) => o.value === currentValue)) {
    seasonFilter.value = currentValue;
  } else {
    seasonFilter.value = "all";
  }
}

function renderStats(stats) {
  statsPanel.innerHTML = "";
  const rows = [
    [tr("franchises"), stats.franchises],
    [tr("seasons"), stats.seasons],
    [tr("contestants"), stats.contestants],
    [tr("traitors"), stats.traitors],
    [tr("faithfuls"), stats.faithfuls],
    [tr("winners"), stats.winners],
    [tr("cities"), stats.cities],
    [tr("countries"), stats.countries]
  ];

  rows.forEach(([label, value]) => {
    const row = document.createElement("div");
    row.innerHTML = `<strong>${label}:</strong> ${value}`;
    statsPanel.appendChild(row);
  });
}

function renderShowContext(context) {
  const hosts = context.hosts && context.hosts.length ? context.hosts.join(", ") : tr("unknown");
  const venues = context.venues && context.venues.length ? context.venues.join(", ") : tr("unknown");

  showContextPanel.innerHTML = `
    <div><strong>${tr("host")}:</strong> ${esc(hosts)}</div>
    <div><strong>${tr("location")}:</strong> ${esc(venues)}</div>
  `;
}

// "Ghent, , Belgium" / "India, null, India" -> "Ghent, Belgium" / "India". Returns escaped HTML.
// A birthplace says so: it is where someone came from, not necessarily where they live.
function bornPrefix(row) {
  return row.location_type === "born_in" ? `${tr("bornIn")}: ` : "";
}

function placeLabel(...parts) {
  return esc([...new Set(parts.filter((part) => part && part !== "null"))].join(", ") || tr("unknown"));
}

function tooltipHtml(point) {
  return [
    `<strong>${esc(point.name)}</strong>`,
    `${esc(point.franchise_name)} S${esc(point.season_number)} | <span style="text-transform:capitalize">${point.final_role ? tr(point.final_role) : ""}</span>`,
    bornPrefix(point) + placeLabel(point.city, point.region),
    `${tr("outcome")}: ${tr(point.exit_type || "active")}`
  ].join("<br />");
}

function showTooltip(event, htmlContent) {
  showTooltipAt(event.clientX, event.clientY, htmlContent);
}

function showTooltipAt(x, y, htmlContent) {
  tooltip.hidden = false;
  tooltip.innerHTML = htmlContent;
  tooltip.style.left = `${x + 14}px`;
  tooltip.style.top = `${y + 14}px`;
}

// Map points and graph nodes: focusable, named, and opened with Enter or Space, with the
// hover tooltip shown next to the focused element.
function makeKeyboardTarget(selection, label, html, onActivate) {
  selection
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", label)
    .on("focus", (event, d) => {
      const box = event.currentTarget.getBoundingClientRect();
      showTooltipAt(box.right, box.top, html(d));
    })
    .on("blur", hideTooltip)
    .on("keydown", (event, d) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      onActivate(d);
    });
}

function hideTooltip() {
  tooltip.hidden = true;
}

function dimensions(element) {
  const target = element || mapRoot;
  const bounds = target.getBoundingClientRect();
  return {
    width: Math.max(320, Math.floor(bounds.width || 600)),
    height: Math.max(340, Math.floor(bounds.height || 400))
  };
}

function featureForCountry(country) {
  if (!worldGeoJson || !Array.isArray(worldGeoJson.features)) {
    return null;
  }
  const aliases = (COUNTRY_NAME_LOOKUP[country] || [country]).map((entry) => entry.toLowerCase().trim());
  const codes = (COUNTRY_CODE_LOOKUP[country] || []).map((entry) => entry.toUpperCase().trim());
  return worldGeoJson.features.find((feature) => featureMatchesCountry(feature, aliases, codes)) || null;
}

function featureMatchesCountry(feature, aliases, codes) {
  const properties = feature.properties || {};
  const names = [
    properties.name,
    properties.admin,
    properties.sovereignt,
    properties.formal_en,
    properties.name_en,
    properties.brk_name
  ]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase().trim());

  const featureCodes = [properties.iso_a2, properties.iso_a3]
    .filter(Boolean)
    .map((value) => String(value).toUpperCase().trim());

  const nameMatch = aliases.some((alias) => names.includes(alias));
  const codeMatch = codes.some((code) => featureCodes.includes(code));
  return nameMatch || codeMatch;
}

function isCountrySelectedFeature(feature, country, selectedFeature) {
  if (selectedFeature && feature === selectedFeature) {
    return true;
  }
  const aliases = (COUNTRY_NAME_LOOKUP[country] || [country]).map((entry) => entry.toLowerCase().trim());
  const codes = (COUNTRY_CODE_LOOKUP[country] || []).map((entry) => entry.toUpperCase().trim());
  return featureMatchesCountry(feature, aliases, codes);
}

// A country's largest landmass: France without French Guiana, the United States without Alaska.
function mainland(feature) {
  if (feature.geometry.type !== "MultiPolygon") return feature;
  const polygons = feature.geometry.coordinates.map((coordinates) => ({ type: "Polygon", coordinates }));
  return { type: "Feature", properties: feature.properties, geometry: d3.greatest(polygons, (polygon) => d3.geoArea(polygon)) };
}

function pointFeatureCollection(contestants) {
  return {
    type: "FeatureCollection",
    features: contestants.map((point) => ({
      type: "Feature",
      properties: { id: point.participation_id },
      geometry: {
        type: "Point",
        coordinates: [point.longitude, point.latitude]
      }
    }))
  };
}

/* ==========================================================================
   TAB 1: D3 Map Visualization
   ========================================================================== */
function renderMap(contestants) {
  if (!worldGeoJson) return;
  const mapContestants = (contestants || []).filter((c) => c.latitude !== null && c.longitude !== null);
  const unplaced = (contestants || []).length - mapContestants.length;
  mapNote.hidden = !unplaced;
  mapNote.textContent = tr("noCityOnRecord").replace("{n}", unplaced);
  const { width, height } = dimensions(mapRoot);
  svg.attr("viewBox", `0 0 ${width} ${height}`);

  const projection = d3.geoMercator();
  const pathGenerator = d3.geoPath(projection);

  const activeCountry = countryFilter.value;
  const countryFeature = featureForCountry(countryFilter.value);
  // Fit to the contestants inside the country (a cast member from abroad would zoom out to the world).
  const home = countryFeature ? mapContestants.filter((c) => d3.geoContains(countryFeature, [c.longitude, c.latitude])) : [];
  const spread = new Set(home.map((c) => `${c.longitude},${c.latitude}`)).size > 1;
  const pad = Math.min(128, width / 6, height / 6);

  if (countryFeature && spread) {
    projection.fitExtent([[pad, pad], [width - pad, height - pad]], pointFeatureCollection(home));
  } else if (countryFeature) {
    projection.fitExtent([[64, 64], [width - 64, height - 64]], mainland(countryFeature));
  } else if (mapContestants.length > 1) {
    projection.fitExtent([[72, 72], [width - 72, height - 72]], pointFeatureCollection(mapContestants));
  } else {
    projection.fitExtent([[64, 64], [width - 64, height - 64]], {
      type: "FeatureCollection",
      features: worldGeoJson.features
    });
  }

  svg.call(zoomBehavior.transform, d3.zoomIdentity);

  mapLayer.selectAll("*").remove();
  pointsLayer.selectAll("*").remove();
  labelsLayer.selectAll("*").remove();

  mapLayer
    .append("rect")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", width)
    .attr("height", height)
    .attr("fill", cssVar("--map-ocean"));

  mapLayer
    .selectAll("path.country")
    .data(worldGeoJson.features)
    .join("path")
    .attr("class", "country")
    .attr("d", pathGenerator)
    .attr("fill", (feature) => {
      if (isCountrySelectedFeature(feature, activeCountry, countryFeature)) {
        return cssVar("--map-land-selected");
      }
      return cssVar("--map-land");
    })
    .attr("stroke", cssVar("--map-border"))
    .attr("stroke-width", (feature) => {
      if (isCountrySelectedFeature(feature, activeCountry, countryFeature)) {
        return 1.8;
      }
      return 0.6;
    });

  // Labels keep clear of every point and of each other.
  const placed = mapContestants.map((c) => projection([c.longitude, c.latitude])).filter(Boolean)
    .map(([px, py]) => ({ x: px - 8, y: py - 8, width: 16, height: 16 }));
  const labelled = new Set();
  const clear = (box) => !placed.some((b) => box.x < b.x + b.width && b.x < box.x + box.width && box.y < b.y + b.height && b.y < box.y + box.height);
  [...mapContestants].sort((a, b) => !a.city - !b.city).forEach((point) => {
    const projected = projection([point.longitude, point.latitude]);
    if (!projected) return;

    const [x, y] = projected;

    if (point.winner) {
      pointsLayer
        .append("circle")
        .attr("cx", x)
        .attr("cy", y)
        .attr("r", 11)
        .attr("fill", "none")
        .attr("stroke", cssVar("--winner-ring"))
        .attr("stroke-width", 2)
        .attr("pointer-events", "none");
    }

    const circle = pointsLayer
      .append("circle")
      .datum(point)
      .attr("class", "contestant-point")
      .attr("cx", x)
      .attr("cy", y)
      .attr("r", 7)
      .attr("fill", roleColor(point.final_role))
      .attr("fill-opacity", 0.9)
      .attr("stroke", cssVar("--point-stroke"))
      .attr("stroke-width", 1.4)
      .style("cursor", "pointer")
      .on("mousemove", (event) => showTooltip(event, tooltipHtml(point)))
      .on("mouseleave", hideTooltip)
      .on("click", () => selectContestantByPerson(point.person_id));
    makeKeyboardTarget(
      circle,
      `${point.name}, ${point.final_role ? tr(point.final_role) : ""}, ${[point.city, point.region].filter(Boolean).join(", ")}`,
      tooltipHtml,
      (d) => selectContestantByPerson(d.person_id)
    );

    const place = `${x},${y},${point.city || point.region}`;
    if (labelled.has(place)) return;
    labelled.add(place);
    const label = labelsLayer
      .append("text")
      .attr("x", x + 10)
      .attr("y", y - 9)
      .attr("font-size", 12)
      .attr("fill", cssVar("--chart-label"))
      .text(point.city || point.region);
    // Right of the point, else left of it, else no label (the point still has its tooltip).
    let box = label.node().getBBox();
    if (box.x + box.width > width - 4 || !clear(box)) {
      label.attr("x", x - 10).attr("text-anchor", "end");
      box = label.node().getBBox();
    }
    if (box.x < 4 || !clear(box)) label.remove();
    else placed.push(box);
  });

  // When nobody in the country has a city, they get one marker in the middle of it, not a dot each at a
  // made-up spot. Where some do have dots, the note under the map counts the rest.
  const centre = countryFeature && unplaced && !home.length ? projection(d3.geoCentroid(mainland(countryFeature))) : null;
  if (centre) {
    const [x, y] = centre;
    const marker = pointsLayer.append("g").attr("class", "country-marker").attr("pointer-events", "none");
    marker.append("circle").attr("cx", x).attr("cy", y).attr("r", 16)
      .attr("fill", cssVar("--map-ocean")).attr("fill-opacity", 0.75)
      .attr("stroke", cssVar("--chart-label")).attr("stroke-width", 1.4).attr("stroke-dasharray", "3 3");
    marker.append("text").attr("x", x).attr("y", y).attr("dy", "0.35em").attr("text-anchor", "middle")
      .attr("font-size", 12).attr("font-weight", 700).attr("fill", cssVar("--chart-label")).text(unplaced);
    marker.append("text").attr("x", x).attr("y", y + 32).attr("text-anchor", "middle")
      .attr("font-size", 12).attr("fill", cssVar("--chart-label")).text(tr("noCityOnRecord").replace("{n}", unplaced));
  }
}

/* ==========================================================================
   TAB 2: City Leaderboard (Bar Chart & Table)
   ========================================================================== */
async function loadAndRenderLeaderboard() {
  const chartBox = document.getElementById("leaderboardChart");
  const tableBox = document.getElementById("leaderboardTable");
  chartBox.innerHTML = `<div class='profile-empty'>${tr("loadingCityRankings")}</div>`;

  try {
    const query = buildQueryString();
    const metric = rankBySelect?.value || "total_contestants";
    const data = (await jsonFetch(`/api/leaderboard?${query}`))
      .filter((d) => d[metric] > 0)
      .sort((a, b) => b[metric] - a[metric] || b.total_contestants - a.total_contestants || a.city.localeCompare(b.city, activeLocale || undefined));
    // Tied cities share a rank (1, 1, 3), so alphabetical order is never read as a ranking.
    data.forEach((d, i) => { d.rank = i && d[metric] === data[i - 1][metric] ? data[i - 1].rank : i + 1; });

    const noCity = currentContestants.filter((c) => !c.city).length;
    leaderboardNote.hidden = !noCity;
    leaderboardNote.textContent = tr("noCityOnRecord").replace("{n}", noCity);

    if (!data.length) {
      chartBox.innerHTML = `<div class='profile-empty'>${tr("noCityData")}</div>`;
      tableBox.innerHTML = "";
      return;
    }
    const barColor = cssVar({ traitors_count: "--role-traitor", faithfuls_count: "--role-faithful", winners_count: "--winner-ring" }[metric] || "--ink-3");

    // Render D3 Bar Chart
    chartBox.innerHTML = "";
    const pad = parseFloat(getComputedStyle(chartBox).paddingLeft) * 2;
    const width = chartBox.clientWidth - pad || 550;
    const height = Math.max(data.length * 30 + 20, chartBox.clientHeight - pad); // fill the panel, scroll if longer

    const svgBar = d3
      .select("#leaderboardChart")
      .append("svg")
      .attr("width", width)
      .attr("height", height);

    const maxCount = d3.max(data, (d) => d[metric]) || 1;
    const labelWidth = Math.min(200, 16 + 7 * d3.max(data, (d) => d.city.length));
    const x = d3.scaleLinear().domain([0, maxCount]).range([labelWidth, width - 40]);
    const y = d3.scaleBand().domain(data.map((d) => d.city)).range([10, height - 10]).padding(0.25);

    // Bars
    svgBar
      .selectAll("rect.bar")
      .data(data)
      .join("rect")
      .attr("class", "bar")
      .attr("x", labelWidth)
      .attr("y", (d) => y(d.city))
      .attr("width", (d) => Math.max(4, x(d[metric]) - labelWidth))
      .attr("height", y.bandwidth())
      .attr("fill", barColor)
      .attr("rx", 4);

    // City Labels
    svgBar
      .selectAll("text.label")
      .data(data)
      .join("text")
      .attr("class", "label")
      .attr("x", labelWidth - 10)
      .attr("y", (d) => y(d.city) + y.bandwidth() / 2 + 4)
      .attr("text-anchor", "end")
      .attr("font-size", "13px")
      .attr("font-weight", "600")
      .attr("fill", cssVar("--ink-2"))
      .text((d) => d.city);

    // Value Labels
    svgBar
      .selectAll("text.value")
      .data(data)
      .join("text")
      .attr("class", "value")
      .attr("x", (d) => x(d[metric]) + 6)
      .attr("y", (d) => y(d.city) + y.bandwidth() / 2 + 4)
      .attr("font-size", "13px")
      .attr("font-weight", "700")
      .attr("fill", cssVar("--ink-2"))
      .text((d) => d[metric]);

    // Render Table
    tableBox.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th class="num">${tr("rank")}</th>
            <th>${tr("city")}</th>
            <th>${tr("country")}</th>
            <th class="num">${tr("total")}</th>
            <th class="num">${tr("faithfuls")}</th>
            <th class="num">${tr("traitors")}</th>
            <th class="num">${tr("winners")}</th>
            <th>${tr("contestants")}</th>
          </tr>
        </thead>
        <tbody>
          ${data
            .map(
              (item) => `
            <tr>
              <td class="num"><span class="rank-badge">${item.rank}</span></td>
              <td><strong>${esc(item.city)}</strong></td>
              <td>${esc(item.country)}</td>
              <td class="num"><strong>${item.total_contestants}</strong></td>
              <td class="num">${countPill(item.faithfuls_count, "faithful")}</td>
              <td class="num">${countPill(item.traitors_count, "traitor")}</td>
              <td class="num">${countPill(item.winners_count, "winner")}</td>
              <td class="names-cell">${item.contestants.map((c, i, all) => `<span class="name-item"><button type="button" class="link-btn" data-person-id="${esc(c.person_id)}">${esc(c.name)}</button>${i < all.length - 1 ? "," : ""}</span>`).join(" ")}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error("Failed to load leaderboard:", err);
    chartBox.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
    tableBox.innerHTML = "";
  }
}

// A zero is not a role: show it plainly, and colour only real counts.
function countPill(count, kind) {
  return count ? `<span class="role-pill ${kind}">${count}</span>` : `<span class="count-zero">0</span>`;
}

// Names in the leaderboard table open that contestant's profile.
document.getElementById("leaderboardTable").addEventListener("click", (event) => {
  const button = event.target.closest(".link-btn");
  if (button) selectContestantByPerson(button.dataset.personId);
});
rankBySelect?.addEventListener("change", loadAndRenderLeaderboard);

/* ==========================================================================
   TAB 3: Voting Analytics & Sabermetrics
   ========================================================================== */
async function loadAndRenderVotingAnalytics() {
  const summaryBox = document.getElementById("votingSummaryMetrics");
  const tableBox = document.getElementById("votingTableContainer");
  const logBox = document.getElementById("rawVoteLogContainer");

  summaryBox.innerHTML = `<div class='profile-empty'>${tr("computingVoting")}</div>`;
  roundTableView.innerHTML = summaryBox.innerHTML;

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/voting-analytics?${query}`);
    const { summary, contestants, raw_votes } = data;

    if (!summary.total_votes_cast) {
      [roundTableView, summaryBox, tableBox, logBox].forEach((box) => { box.innerHTML = `<div class='profile-empty'>${tr("noVoteData")}</div>`; });
      return;
    }

    renderRoundTable(raw_votes);

    summaryBox.innerHTML = `
      <div class="metric-card">
        <div class="metric-num">${summary.total_votes_cast}</div>
        <div class="metric-label">${tr("votesCast")}</div>
      </div>
      <div class="metric-card">
        <div class="metric-num">${summary.traitor_detection_accuracy}%</div>
        <div class="metric-label">${tr("traitorAccuracy")}</div>
      </div>
      <div class="metric-card">
        <div class="metric-num red">${summary.false_accusation_rate}%</div>
        <div class="metric-label">${tr("falseAccusations")}</div>
      </div>
      <div class="metric-card">
        <div class="metric-num">${summary.total_contestants}</div>
        <div class="metric-label">${tr("contestants")}</div>
      </div>
    `;

    tableBox.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>${tr("contestant")}</th>
            <th>${tr("role")}</th>
            <th>${tr("season")}</th>
            <th class="num">${tr("votesCast")}</th>
            <th class="num">${tr("traitorHits")}</th>
            <th class="num">${tr("falseAccusations")}</th>
            <th class="num">${tr("votesReceived")}</th>
            <th class="num">${tr("majorityPct")}</th>
            <th class="num">${tr("accuracyPct")}</th>
          </tr>
        </thead>
        <tbody>
          ${contestants
            .map(
              (c) => `
            <tr>
              <td><button type="button" class="link-btn" data-person-id="${esc(c.person_id)}">${esc(c.name)}</button></td>
              <td>${rolePill(c.final_role)}</td>
              <td>${esc(c.season_title)}</td>
              <td class="num">${c.votes_cast}</td>
              <td class="num">${c.correct_traitor_votes}</td>
              <td class="num">${c.votes_on_faithfuls}</td>
              <td class="num">${c.votes_received}</td>
              <td class="num"><strong>${c.majority_alignment_rate}%</strong></td>
              <td class="num"><strong>${c.accuracy_rate}%</strong></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;

    logBox.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th class="num">${tr("episode")}</th>
            <th>${tr("voter")}</th>
            <th>${tr("voterRole")}</th>
            <th>${tr("targetAccused")}</th>
            <th>${tr("targetRole")}</th>
            <th>${tr("voteType")}</th>
          </tr>
        </thead>
        <tbody>
          ${raw_votes
            .map(
              (v) => `
            <tr>
              <td class="num">${esc(v.episode)}</td>
              <td><strong>${esc(v.voter_name)}</strong></td>
              <td>${rolePill(v.voter_role)}</td>
              <td><strong>${esc(v.target_name)}</strong></td>
              <td>${rolePill(v.target_role)}</td>
              <td>${esc(tr(v.vote_type))}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error("Failed to load voting analytics:", err);
    [roundTableView, summaryBox, tableBox, logBox].forEach((box) => { box.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`; });
  }
}

/* Round table: one round's votes as slates around the table, turned over one by one.
   The name with most votes sits in the middle; each slate opens the voter's profile. */
const roundTableView = document.getElementById("roundTableView");
let selectedRoundKey = null;

function renderRoundTable(votes) {
  const rounds = d3
    .groups(votes, (v) => `${v.season_id}|${v.episode}|${v.round}`)
    .sort(([, [a]], [, [b]]) =>
      a.season_title.localeCompare(b.season_title, activeLocale || undefined, { numeric: true }) || a.episode - b.episode || a.round - b.round);
  if (!rounds.some(([key]) => key === selectedRoundKey)) selectedRoundKey = rounds[0][0];

  const options = rounds
    .map(([key, [v]]) => `<option value="${esc(key)}" ${key === selectedRoundKey ? "selected" : ""}>${esc(v.season_title)} · ${tr("episode")} ${esc(v.episode)}${v.round > 1 ? ` · ${tr("revote")}` : ""}</option>`)
    .join("");
  roundTableView.innerHTML = `
    <div class="round-picker">
      <label><span>${tr("roundtable")}</span><select id="roundSelect">${options}</select></label>
      <p class="hint">${tr("slatesHint")}</p>
    </div>
    <div class="round-table"></div>`;

  const draw = () => drawRound(rounds.find(([key]) => key === selectedRoundKey)[1]);
  roundTableView.querySelector("#roundSelect").addEventListener("change", (event) => {
    selectedRoundKey = event.target.value;
    draw();
  });
  draw();
}

function drawRound(votes) {
  const tally = d3.rollups(votes, (group) => group.length, (v) => v.target_name).sort((a, b) => b[1] - a[1]);
  const top = tally.filter(([, count]) => count === tally[0][1]).map(([name]) => name);
  // The night's result, when the data records it: the most-voted player was banished that episode.
  const leader = top.length === 1 ? votes.find((v) => v.target_name === top[0]) : null;
  const result = leader && leader.target_exit_type === "banishment" && leader.target_exit_episode === leader.episode
    ? `${tr("banished")} · ${tr(leader.target_role)}`
    : "";
  const centre = `
    <div class="round-centre">
      <strong>${top.map(esc).join(" / ")}</strong>
      <span>${tr("votesReceived")}: ${tally[0][1]} / ${votes.length}</span>
      ${result ? `<span class="round-result">${esc(result)}</span>` : ""}
    </div>`;
  const traitorPill = (v) => (v.voter_role === "traitor" ? rolePill("traitor") : "");

  // One slate per vote, in the order recorded.
  const slates = votes.map((v, i) => `
    <li style="--i:${i}">
      <button type="button" class="slate${top.includes(v.target_name) ? " with-room" : ""}" data-person-id="${esc(v.voter_person_id)}"
        aria-label="${esc(v.voter_name)}${v.voter_role === "traitor" ? ` (${tr("traitor")})` : ""}: ${esc(v.target_name)}">
        <span class="slate-target">${esc(v.target_name)}</span>
        <span class="slate-voter">${esc(v.voter_name)}</span>${traitorPill(v)}
      </button>
    </li>`);
  // Too many slates for the table: one stack per name written, opening to the voters who wrote it.
  const stacks = tally.map(([name, count], i) => {
    const traitors = votes.filter((v) => v.target_name === name && v.voter_role === "traitor").length;
    return `
    <li style="--i:${i}">
      <details class="slate stack${top.includes(name) ? " with-room" : ""}">
        <summary><span class="slate-target">${esc(name)}</span><span class="slate-voter"><span aria-hidden="true">× ${count}</span><span class="visually-hidden">${tr("votesReceived")}: ${count}</span></span>${traitors ? `<span class="stack-traitors">${rolePill("traitor")} ${traitors}</span>` : ""}</summary>
        <ul class="stack-voters">${votes
          .filter((v) => v.target_name === name)
          .map((v) => `<li><button type="button" class="link-btn" data-person-id="${esc(v.voter_person_id)}">${esc(v.voter_name)}</button> ${traitorPill(v)}</li>`)
          .join("")}</ul>
      </details>
    </li>`;
  });

  const table = roundTableView.querySelector(".round-table");
  // Seats the items on an ellipse sized from the table and the rendered slates; true when no two
  // neighbours overlap (they must clear each other across or down, with a small gap).
  const seat = (items, compact = false) => {
    table.classList.remove("crowded");
    table.classList.toggle("compact", compact);
    table.innerHTML = `${centre}<ol class="slates" style="--n:${items.length}">${items.join("")}</ol>`;
    const { width, height } = table.getBoundingClientRect();
    // Layout sizes, not getBoundingClientRect: the turn-over animation starts each slate edge-on.
    const slateNodes = [...table.querySelectorAll(".slate")];
    const w = Math.max(...slateNodes.map((node) => node.offsetWidth));
    const h = Math.max(...slateNodes.map((node) => node.offsetHeight));
    // A table, not a racetrack: the longer radius is at most 15% longer than the shorter one.
    const room = [width / 2 - w / 2 - 4, height / 2 - h / 2 - 4];
    const [rx, ry] = room.map((r) => Math.min(r, Math.min(...room) * 1.15));
    table.style.setProperty("--rx", `${rx}px`);
    table.style.setProperty("--ry", `${ry}px`);
    const at = (i) => {
      const a = (i / items.length) * 2 * Math.PI - Math.PI / 2;
      return [rx * Math.cos(a), ry * Math.sin(a)];
    };
    return items.length < 2 || items.every((_, i) => {
      const [[x1, y1], [x2, y2]] = [at(i), at((i + 1) % items.length)];
      return Math.abs(x2 - x1) >= w + 6 || Math.abs(y2 - y1) >= h + 6;
    });
  };
  const single = seat(slates) || seat(slates, true);
  if (!single && !seat(stacks)) table.classList.add("crowded");
  roundTableView.querySelector(".hint").textContent = tr(single ? "slatesHint" : "stacksHint");
}

roundTableView.addEventListener("click", (event) => {
  const target = event.target.closest("[data-person-id]");
  if (target?.dataset.personId) selectContestantByPerson(target.dataset.personId);
});

// Contestant names in the accuracy table open that contestant's profile.
document.getElementById("votingTableContainer").addEventListener("click", (event) => {
  const button = event.target.closest(".link-btn");
  if (button) selectContestantByPerson(button.dataset.personId);
});

/* ===========================================================================
   TAB 4: Outcome Funnel
   =========================================================================== */
async function loadAndRenderOutcomeFunnel() {
  const root = document.getElementById("outcomeFunnelRoot");
  root.innerHTML = `<div class='profile-empty'>${tr("loadingFunnel")}</div>`;

  try {
    const funnel = await jsonFetch(`/api/outcome-funnel?${buildQueryString()}`);
    if (!funnel.total) {
      root.innerHTML = `<div class='profile-empty'>${tr("noMatchingContestants")}</div>`;
      return;
    }

    const row = (label, value, type) => {
      const share = Math.round((value / funnel.total) * 100);
      return `
        <div class="funnel-row">
          <span>${label}</span><strong>${value}</strong>
          <div class="funnel-bar-track"><div class="funnel-bar ${type}" style="width: ${share}%"></div></div>
        </div>`;
    };

    root.innerHTML = `
      <section class="funnel-stage funnel-total"><h3>${tr("fullCast")}</h3><strong>${funnel.total}</strong></section>
      <section class="funnel-stage"><h3>${tr("startingRoles")}</h3>${row(tr("faithful"), funnel.starting_roles.faithful, "faithful")}${row(tr("traitor"), funnel.starting_roles.traitor, "traitor")}</section>
      <section class="funnel-stage"><h3>${tr("eliminations")}</h3>${row(tr("murdered"), funnel.outcomes.murder, "murder")}${row(tr("banished"), funnel.outcomes.banishment, "banishment")}${row(tr("quit"), funnel.outcomes.quit, "quit")}${row(tr("removed"), funnel.outcomes.removed, "removed")}${row(tr("eliminated"), funnel.outcomes.eliminated, "eliminated")}</section>
      <section class="funnel-stage"><h3>${tr("endgame")}</h3>${row(tr("finalists"), funnel.outcomes.finalists, "finalists")}${row(tr("winners"), funnel.outcomes.winners, "winners")}</section>
    `;
  } catch (err) {
    console.error("Failed to load outcome funnel:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

async function loadAndRenderAdvancedAnalytics(tabId) {
  const rootByTab = {
    "tab-survival": "survivalRoot",
    "tab-win-rates": "winRatesRoot",
    "tab-eliminations": "eliminationsRoot",
    "tab-placements": "placementsRoot",
    "tab-diversity": "diversityRoot"
  };
  const root = document.getElementById(rootByTab[tabId]);
  if (!root) return;
  root.innerHTML = `<div class='profile-empty'>${tr("loadingAnalytics")}</div>`;

  try {
    const data = await jsonFetch(`/api/advanced-analytics?${buildQueryString()}`);
    const bar = (label, value, max, type, suffix = "") => `
      <div class="analytics-bar-line"><span>${label}</span><div class="analytics-bar-track"><div class="analytics-bar ${type}" style="width: ${max ? Math.round((value / max) * 100) : 0}%"></div></div><strong>${value}${suffix}</strong></div>`;
    const section = (label, bars) => `<section class="analytics-chart-row"><div class="analytics-chart-label">${esc(label)}</div><div class="analytics-bars">${bars}</div></section>`;
    const empty = `<div class='profile-empty'>${tr("noMatchingData")}</div>`;

    if (tabId === "tab-survival") {
      const max = Math.max(1, ...data.survival.flatMap((row) => [row.faithful || 0, row.traitor || 0]));
      root.innerHTML = data.survival.length ? data.survival.map((row) => section(row.label, `${bar(tr("faithful"), row.faithful ?? 0, max, "faithful")}${bar(tr("traitor"), row.traitor ?? 0, max, "traitor")}`)).join("") : empty;
      return;
    }
    if (tabId === "tab-win-rates") {
      root.innerHTML = data.win_rates.length ? data.win_rates.map((row) => section(row.label, `${bar(tr("faithful"), row.faithful.rate, 100, "faithful", "%")}${bar(tr("traitor"), row.traitor.rate, 100, "traitor", "%")}`)).join("") : empty;
      return;
    }
    if (tabId === "tab-eliminations") {
      const max = Math.max(1, ...data.elimination_timeline.flatMap((row) => [row.murder, row.banishment, row.quit, row.removed, row.eliminated, row.finale]));
      root.innerHTML = data.elimination_timeline.length ? data.elimination_timeline.map((row) => section(`${tr("episode")} ${row.episode ?? "?"}`, `${bar(tr("murdered"), row.murder, max, "murder")}${bar(tr("banished"), row.banishment, max, "banishment")}${bar(tr("quit"), row.quit, max, "quit")}${bar(tr("removed"), row.removed, max, "removed")}${bar(tr("eliminated"), row.eliminated, max, "eliminated")}${bar(tr("finale"), row.finale, max, "finale")}`)).join("") : empty;
      return;
    }
    if (tabId === "tab-placements") {
      const max = Math.max(1, ...data.placements.flatMap((row) => [row.faithful, row.traitor]));
      root.innerHTML = data.placements.length ? data.placements.map((row) => section(row.placement ? `#${row.placement}` : tr("unknown"), `${bar(tr("faithful"), row.faithful, max, "faithful")}${bar(tr("traitor"), row.traitor, max, "traitor")}`)).join("") : empty;
      return;
    }
    const max = Math.max(1, ...data.diversity.flatMap((row) => [row.cities, row.regions]));
    root.innerHTML = data.diversity.length ? data.diversity.map((row) => section(row.label, `${bar(tr("citiesLabel"), row.cities, max, "cities")}${bar(tr("regionsLabel"), row.regions, max, "regions")}`)).join("") : empty;
  } catch (err) {
    console.error("Failed to load advanced analytics:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   TAB 4: Player Journey Timeline
   ========================================================================== */
function populateTimelineSelector() {
  const currentSelection = timelinePlayerSelect.value;
  clearSelect(timelinePlayerSelect);

  currentContestants.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.person_id;
    opt.textContent = `${c.name} (${c.franchise_name || ""} S${c.season_number || ""} - ${c.final_role ? tr(c.final_role) : ""})`;
    timelinePlayerSelect.appendChild(opt);
  });

  if (selectedParticipationId) {
    const match = currentContestants.find((c) => c.participation_id === selectedParticipationId);
    if (match) timelinePlayerSelect.value = match.person_id;
  } else if ([...timelinePlayerSelect.options].some((o) => o.value === currentSelection)) {
    timelinePlayerSelect.value = currentSelection;
  }
}

timelinePlayerSelect.addEventListener("change", () => {
  loadAndRenderTimeline();
});

async function loadAndRenderTimeline() {
  populateTimelineSelector();
  const personId = timelinePlayerSelect.value;
  const container = document.getElementById("playerTimelineRoot");

  if (!personId) {
    container.innerHTML = `<div class='profile-empty'>${tr("noContestantsSelection")}</div>`;
    return;
  }

  container.innerHTML = `<div class='profile-empty'>${tr("loadingTimeline")}</div>`;

  try {
    const data = await jsonFetch(`/api/people/${personId}/timeline`);
    const { person, timeline } = data;

    if (!timeline.length) {
      container.innerHTML = `<div class='profile-empty'>${tr("noEvents").replace("{name}", esc(person.name))}</div>`;
      return;
    }

    container.innerHTML = timeline
      .map((item) => {
        let tagClass = "event";
        if (item.category === "vote_cast") tagClass = "vote_cast";
        if (item.category === "vote_received") tagClass = "vote_received";

        return `
        <div class="timeline-card">
          <div class="timeline-badge-col">
            <span>${tr("episode")}</span>
            ${esc(item.episode)}
          </div>
          <div class="timeline-content">
            <span class="timeline-tag ${tagClass}">${esc(item.type.replace(/_/g, " "))}</span>
            <div class="timeline-title">${esc(item.title)}</div>
          </div>
        </div>
      `;
      })
      .join("");
  } catch (err) {
    console.error("Failed to load timeline:", err);
    container.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   TAB 5: Social / Voting Force-Directed Graph
   ========================================================================== */

// Soft containment force: only nudges a node once it drifts past the padded
// viewBox edge, pulling it back proportional to the overshoot. Nodes well
// inside the bounds are left untouched, so normal clustering/spacing is
// unaffected — this just stops weakly-connected outliers from being flung
// off-screen by the charge force with nothing pulling them back.
function forceContain(width, height, padding = 40, strength = 0.06) {
  let nodes;
  function force() {
    for (const d of nodes) {
      if (d.x < padding) d.vx += (padding - d.x) * strength;
      else if (d.x > width - padding) d.vx += (width - padding - d.x) * strength;
      if (d.y < padding) d.vy += (padding - d.y) * strength;
      else if (d.y > height - padding) d.vy += (height - padding - d.y) * strength;
    }
  }
  force.initialize = (_nodes) => {
    nodes = _nodes;
  };
  return force;
}

async function loadAndRenderSocialGraph() {
  const root = document.getElementById("graphRoot");
  root.innerHTML = `<div class='profile-empty'>${tr("generatingGraph")}</div>`;

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/voting-graph?${query}`);
    const { nodes = [], links = [] } = data;

    if (!nodes.length) {
      root.innerHTML = `<div class='profile-empty'>${tr("noContestantsSelection")}</div>`;
      return;
    }
    if (!links.length) {
      root.innerHTML = `<div class='profile-empty'>${tr("noVoteData")}</div>`;
      return;
    }

    root.innerHTML = "";
    const { width, height } = dimensions(root);

    const svgGraph = d3
      .select("#graphRoot")
      .append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "group")
      .attr("aria-label", tr("graphTitle"))
      .style("width", "100%")
      .style("height", "100%");

    // Everything pannable/zoomable lives inside this layer so outlier nodes
    // pushed outside the viewBox by the force simulation stay reachable.
    const graphLayer = svgGraph.append("g").attr("class", "graph-content");

    graphZoomBehavior = d3.zoom().scaleExtent([0.1, 40]).on("zoom", (event) => {
      graphLayer.attr("transform", event.transform);
    });

    svgGraph.call(graphZoomBehavior).on("dblclick.zoom", null);
    svgGraph.call(graphZoomBehavior.transform, d3.zoomIdentity);
    graphSvgSelection = svgGraph;

    // Arrow marker definition
    graphLayer
      .append("defs")
      .append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 20)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", cssVar("--graph-edge"));

    if (graphSimulation) graphSimulation.stop();

    const cleanNodes = nodes.map((d) => ({ ...d }));
    const cleanLinks = links.map((d) => ({ ...d }));

    graphSimulation = d3
      .forceSimulation(cleanNodes)
      .force(
        "link",
        d3.forceLink(cleanLinks).id((d) => d.id).distance(120)
      )
      .force("charge", d3.forceManyBody().strength(-280))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(35))
      .force("contain", forceContain(width, height));

    const link = graphLayer
      .append("g")
      .selectAll("line")
      .data(cleanLinks)
      .join("line")
      .attr("stroke", cssVar("--graph-edge"))
      .attr("stroke-opacity", 0.6)
      .attr("stroke-width", (d) => Math.min(6, 1.5 + (d.value || 1) * 0.8))
      .attr("marker-end", "url(#arrowhead)");

    const node = graphLayer
      .append("g")
      .selectAll("g")
      .data(cleanNodes)
      .join("g")
      .attr("class", "graph-node")
      .style("cursor", "pointer")
      .call(
        d3
          .drag()
          .on("start", (event, d) => {
            if (!event.active) graphSimulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            if (!event.active) graphSimulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    node
      .append("circle")
      .attr("r", 15)
      .attr("fill", (d) => roleColor(d.role))
      .attr("stroke", (d) => (d.winner ? cssVar("--winner-ring") : cssVar("--point-stroke")))
      .attr("stroke-width", (d) => (d.winner ? 3.5 : 1.5));

    node
      .append("text")
      .attr("y", 26)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("fill", cssVar("--chart-label"))
      .text((d) => d.name);

    const nodeTooltip = (d) => `<strong>${esc(d.name)}</strong><br/>${esc(d.season_title)}<br/>${tr("role")}: ${esc(tr(d.role || "unknown"))}`;
    node
      .on("mousemove", (event, d) => showTooltip(event, nodeTooltip(d)))
      .on("mouseleave", hideTooltip)
      .on("click", (event, d) => {
        selectContestantByPerson(d.person_id);
      });
    makeKeyboardTarget(node, (d) => `${d.name}, ${tr(d.role || "unknown")}`, nodeTooltip, (d) => selectContestantByPerson(d.person_id));

    const ticked = () => {
      link
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    };
    graphSimulation.on("tick", ticked);

    // Reduced motion: settle the layout off-screen and draw it once instead of animating it.
    if (reduceMotion.matches) {
      graphSimulation.stop().tick(300);
      ticked();
    }
  } catch (err) {
    console.error("Failed to load social graph:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   Profile Accordion & List Management
   ========================================================================== */
function profileSummary(row) {
  const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
  const role = `${tr(row.starting_role || "unknown")} ${arrow} ${tr(row.final_role || "unknown")}`;
  const outcome = tr(row.exit_type || "unknown");
  const place = row.city || row.region;
  return `${esc(row.franchise_name)} S${esc(row.season_number)} | ${esc(role)} | ${esc(outcome)}${place ? ` | ${esc(place)}` : ""}`;
}

function renderProfileDetails(payload, activeContestant) {
  const { person, participations, locations, claims } = payload;

  const participationRows = participations
    .sort((a, b) => {
      if (a.country === b.country) {
        return a.season_number - b.season_number;
      }
      return (a.country || "").localeCompare(b.country || "", activeLocale || undefined);
    })
    .map((part) => {
      return `
        <div class="claim">
          <div><strong>${tr("season")}:</strong> ${esc(part.season_title)}</div>
          <div><strong>${tr("country")}:</strong> ${esc(part.country || tr("unknown"))}</div>
          <div><strong>${tr("startRole")}:</strong> ${tr(part.starting_role || "unknown")}</div>
          <div><strong>${tr("finalRole")}:</strong> ${tr(part.final_role || "unknown")}</div>
          ${part.starting_episode != null
            ? `<div><strong>${tr("episodes")}:</strong> ${esc(part.starting_episode)}–${esc(part.exit_episode ?? "?")}</div>`
            : `<div><strong>${tr("exitEpisode")}:</strong> ${esc(part.exit_episode ?? tr("unknown"))}</div>`}
          <div><strong>${tr("placement")}:</strong> ${esc(part.placement ?? tr("unknown"))}</div>
          <div><strong>${tr("outcome")}:</strong> ${tr(part.exit_type || "unknown")}</div>
          <div><strong>${tr("winner")}:</strong> ${tr(part.winner ? "yes" : "no")}</div>
        </div>
      `;
    })
    .join("");

  const locationRows = locations
    .map((locationRow) => {
      const location = locationRow.location;
      const source = locationRow.source;
      return `
        <div class="claim">
          <div><strong>${tr("locationType")}:</strong> ${locationRow.location_type === "based_in" ? tr("basedIn") : locationRow.location_type === "born_in" ? tr("bornIn") : esc(humanizeLocationType(locationRow.location_type))}</div>
          <div><strong>${tr("location")}:</strong> ${location ? placeLabel(location.city, location.region, location.country) : tr("unknown")}</div>
          <div><strong>${tr("coordinates")}:</strong> ${location ? `${esc(location.latitude)}, ${esc(location.longitude)}` : tr("unknown")}</div>
          <div><strong>${tr("primary")}:</strong> ${tr(locationRow.is_primary ? "yes" : "no")}</div>
          ${showSources ? `<div><strong>${tr("source")}:</strong> ${sourceLink(source)}</div>` : ""}
          ${showSources ? `<div><strong>${tr("retrieved")}:</strong> ${source ? humanizeTimestamp(source.retrieved_at) : tr("unknown")}</div>` : ""}
        </div>
      `;
    })
    .join("");

  const claimRows = claims.length
    ? claims
        .map((claim) => {
          return `
            <div class="claim">
              <div><strong>${tr("entity")}:</strong> ${esc(claim.entity_type)}</div>
              <div><strong>${tr("field")}:</strong> ${esc(claim.field)}</div>
              <div><strong>${tr("value")}:</strong> ${esc(claim.value)}</div>
              <div><strong>${tr("confidence")}:</strong> ${esc(claim.confidence ?? "n/a")}</div>
              <div><strong>${tr("source")}:</strong> ${sourceLink(claim.source)}</div>
            </div>
          `;
        })
        .join("")
    : `<p class="profile-empty">${tr("noClaims")}</p>`;

  return `
    <div class="profile-head">
      <h3 class="profile-name">${esc(person.name)}</h3>
      <p class="profile-sub">${esc(person.occupation || tr("unknownOccupation"))}</p>
      <p class="profile-sub">${bornPrefix(activeContestant)}${placeLabel(activeContestant.city, activeContestant.region, activeContestant.country)}</p>
    </div>
    <div class="row"><strong>${tr("season")}:</strong> ${esc(activeContestant.franchise_name)} S${esc(activeContestant.season_number)}</div>
    <div class="row"><strong>${tr("outcome")}:</strong> ${tr(activeContestant.exit_type || "unknown")}</div>
    <div class="row"><strong>${tr("participations")}:</strong> ${participations.length}</div>
    <h3>${tr("participationHistory")}</h3>
    ${participationRows || `<p class="profile-empty">${tr("noParticipations")}</p>`}
    <h3>${tr("locationsTitle")}</h3>
    ${locationRows || `<p class="profile-empty">${tr("noLocations")}</p>`}
    ${showSources ? `<h3>${tr("provenanceClaims")}</h3>${claimRows}` : ""}
  `;
}

async function loadProfile(personId) {
  try {
    if (!profileCache.has(personId)) {
      const payload = await jsonFetch(`/api/people/${personId}`);
      profileCache.set(personId, payload);
    }
    return profileCache.get(personId);
  } catch (error) {
    return null;
  }
}

function renderContestantList(contestants) {
  currentContestants = contestants;

  if (!currentContestants.length) {
    profilePanel.innerHTML = `<div class="profile-empty">${tr("noMatchingContestants")}</div>`;
    return;
  }

  if (selectedParticipationId && !currentContestants.some((row) => row.participation_id === selectedParticipationId)) {
    selectedParticipationId = null;
  }

  const itemsHtml = currentContestants
    .map((row) => {
      const isActive = row.participation_id === selectedParticipationId;
      return `
        <div class="contestant-item ${isActive ? "active" : ""}" data-participation-id="${esc(row.participation_id)}">
          <button class="contestant-header" data-participation-id="${esc(row.participation_id)}" type="button" aria-expanded="${isActive ? "true" : "false"}">
            <span class="contestant-title">${esc(row.name)}</span>
            <span class="contestant-summary">${profileSummary(row)}</span>
          </button>
          <div class="contestant-source"><strong>${tr("source")}:</strong> ${sourceLink(row.source)}</div>
          <div class="contestant-body" data-detail-id="${esc(row.participation_id)}">${isActive ? `<div class="profile-empty">${tr("loadingProfile")}</div>` : ""}</div>
        </div>
      `;
    })
    .join("");

  profilePanel.innerHTML = `
    <div class="profile-toolbar">
      <label class="sources-toggle">
        <input id="sourcesToggle" type="checkbox" ${showSources ? "checked" : ""} />
        ${tr("showSources")}
      </label>
      <span class="profile-count">${tr("contestantsFound").replace("{n}", currentContestants.length)}</span>
    </div>
    <div class="contestant-list${showSources ? " show-sources" : ""}">${itemsHtml}</div>
  `;

  const toggle = document.getElementById("sourcesToggle");
  if (toggle) {
    toggle.addEventListener("change", (event) => {
      showSources = event.target.checked;
      // Show each row's source in place, and redraw only the open profile: rebuilding the list would reset its scroll.
      profilePanel.querySelector(".contestant-list")?.classList.toggle("show-sources", showSources);
      hydrateActiveContestant();
    });
  }

  const headers = profilePanel.querySelectorAll(".contestant-header");
  headers.forEach((header) => {
    header.addEventListener("click", () => {
      if (selectedParticipationId === header.dataset.participationId) {
        selectedParticipationId = null;
      } else {
        selectedParticipationId = header.dataset.participationId;
      }
      const participationId = header.dataset.participationId;
      renderContestantList(currentContestants);
      // The list was rebuilt, so move focus to the new copy of the button that was pressed.
      profilePanel.querySelector(`.contestant-header[data-participation-id="${CSS.escape(participationId)}"]`)?.focus();
      hydrateActiveContestant();
    });
  });
}

async function hydrateActiveContestant() {
  if (!selectedParticipationId) return;

  const activeContestant = currentContestants.find((row) => row.participation_id === selectedParticipationId);
  if (!activeContestant) return;

  const detailNode = profilePanel.querySelector(`[data-detail-id="${CSS.escape(selectedParticipationId)}"]`);
  if (!detailNode) return;

  detailNode.innerHTML = `<div class="profile-empty">${tr("loadingProfile")}</div>`;
  const payload = await loadProfile(activeContestant.person_id);
  if (!payload) {
    detailNode.innerHTML = `<div class="profile-empty">${tr("profileUnavailable")}</div>`;
    return;
  }

  detailNode.innerHTML = renderProfileDetails(payload, activeContestant);
}

function selectContestantByPerson(personId) {
  const match = currentContestants.find((row) => row.person_id === personId);
  if (!match) return;

  selectedParticipationId = match.participation_id;
  renderContestantList(currentContestants);
  hydrateActiveContestant();
  // Focus stays on the map or table the user came from; the profile scrolls into view and is announced.
  profilePanel
    .querySelector(`.contestant-item[data-participation-id="${CSS.escape(match.participation_id)}"]`)
    ?.scrollIntoView({ block: "start", behavior: reduceMotion.matches ? "auto" : "smooth" });
  if (liveStatus) liveStatus.textContent = match.name;

  if (activeTab === "tab-timeline") {
    timelinePlayerSelect.value = personId;
    loadAndRenderTimeline();
  }
}

let refreshToken = 0;
async function refresh() {
  const token = ++refreshToken;
  const query = buildQueryString();
  let contestants, stats, context;
  try {
    [contestants, stats, context] = await Promise.all([
      jsonFetch(`/api/contestants?${query}`),
      jsonFetch(`/api/statistics?${query}`),
      jsonFetch(`/api/filter-context?${query}`)
    ]);
  } catch (error) {
    if (token !== refreshToken) return;
    console.error("Failed to refresh:", error);
    // Don't leave the previous selection's data on screen as if it matched the new filters.
    currentContestants = [];
    statsPanel.innerHTML = "";
    showContextPanel.innerHTML = "";
    profilePanel.innerHTML = `<div class="profile-empty">${tr("loadError")} <button type="button" class="link-btn" data-retry>${tr("retry")}</button></div>`;
    if (liveStatus) liveStatus.textContent = tr("loadError");
    handleTabActivation(activeTab);
    return;
  }
  if (token !== refreshToken) return;

  currentContestants = contestants;
  hideEmptyTabs(stats);
  if (filtersSummary) {
    filtersSummary.textContent = [countryFilter.value, seasonFilter.selectedOptions[0]?.textContent, tr("contestantsFound").replace("{n}", contestants.length)]
      .filter(Boolean)
      .join(" · ");
  }
  // Announced to screen readers: the visible count re-renders inside the list, which is not reliably read out.
  if (liveStatus) liveStatus.textContent = tr("contestantsFound").replace("{n}", contestants.length);
  renderStats(stats);
  renderShowContext(context);
  renderContestantList(contestants);
  await hydrateActiveContestant();
  handleTabActivation(activeTab);
}

profilePanel.addEventListener("click", (event) => {
  if (event.target.closest("[data-retry]")) refresh();
});

// Each tab and the statistic it needs. A tab whose statistic is zero for this selection has nothing
// to show, so it is hidden; a missing statistic is unknown and leaves the tab alone.
const TAB_NEEDS = {
  "tab-leaderboard": "places", "tab-voting": "votes", "tab-outcomes": "exits", "tab-graph": "votes",
  "tab-survival": "exitEpisodes", "tab-win-rates": "winners", "tab-eliminations": "exitEpisodes",
  "tab-placements": "placements", "tab-diversity": "places", "tab-timeline": "events"
};

function hideEmptyTabs(stats) {
  analyticsTabButtons.forEach((button) => {
    button.hidden = stats[TAB_NEEDS[button.dataset.tab]] === 0;
  });
  if (document.querySelector(`[data-tab="${activeTab}"]`)?.hidden) document.querySelector('[data-tab="tab-map"]').click();
  updateResponsiveTabs();
}

async function loadCountryScopedSeasons() {
  const country = countryFilter.value;
  const seasons = await jsonFetch(`/api/seasons?country=${encodeURIComponent(country)}`);
  if (country === countryFilter.value) fillSeasonFilter(seasons); // ignore a reply for a country no longer selected
}

countryFilter.addEventListener("change", async () => {
  applyCountryLanguageKit(countryFilter.value);
  try {
    await loadCountryScopedSeasons();
  } catch (error) {
    console.error("Failed to load seasons:", error); // refresh() below shows the error to the user
  }
  await refresh();
});

if (languageModeToggle) {
  languageModeToggle.checked = useCountryLanguageUi;
  languageModeToggle.addEventListener("change", async () => {
    useCountryLanguageUi = Boolean(languageModeToggle.checked);
    applyCountryLanguageKit(countryFilter.value);
    await refresh();
  });
}

[seasonFilter, roleFilter, outcomeFilter].forEach((el) => {
  el.addEventListener("change", refresh);
});

// Redraw once the window stops resizing: each redraw rebuilds the map, re-fetches the
// leaderboard or restarts the graph simulation, which is too heavy to run per resize event.
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (activeTab === "tab-map") renderMap(currentContestants);
    if (activeTab === "tab-leaderboard") loadAndRenderLeaderboard();
    if (activeTab === "tab-graph") loadAndRenderSocialGraph();
    if (activeTab === "tab-voting") loadAndRenderVotingAnalytics(); // re-seats the round table for the new size
  }, 200);
});

(async function init() {
  try {
    const [countries, languageKitsPayload, geo] = await Promise.all([
      jsonFetch("/api/countries"),
      jsonFetch("/api/language-kits"),
      // Pinned to a commit so upstream changes to the repo cannot break the map.
      jsonFetch("https://raw.githubusercontent.com/holtzy/D3-graph-gallery/8f12759d589c09248d841795293be9197308531b/DATA/world.geojson")
    ]);

    worldGeoJson = geo;
    const languageKits = Array.isArray(languageKitsPayload) ? languageKitsPayload : [];
    languageKits.forEach((kit) => {
      if (kit && kit.country) {
        languageKitsByCountry.set(kit.country, {
          languages: Array.isArray(kit.languages) ? kit.languages : ["English"],
          ui_locale: kit.ui_locale || COUNTRY_UI_LOCALE_FALLBACK[kit.country] || "en-US"
        });
      }
    });
    fillCountryFilter(countries);

    if (countries.length > 0) {
      countryFilter.value = countries[0];
      applyCountryLanguageKit(countryFilter.value);
    }

    await loadCountryScopedSeasons();
    await refresh();
  } catch (error) {
    console.error("Failed to initialize app:", error);
    profilePanel.innerHTML = `<div class="profile-empty">${tr("appLoadError")}</div>`;
  }
})();
