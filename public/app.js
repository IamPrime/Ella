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
const clearFiltersBtn = document.getElementById("clearFiltersBtn");
const languageSwitch = document.querySelector(".language-switch");
const graphSeasonSelect = document.getElementById("graphSeasonSelect");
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
labelsLayer.attr("pointer-events", "none");
// Redraw the points for the new scale once a zoom settles, so clusters split and points keep their size.
zoomBehavior.on("end", (event) => {
  if (mapPoints && Math.abs(event.transform.k - drawnZoom) > 0.01) drawPoints(event.transform.k);
});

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
    if (!btn.dataset.tab || btn.dataset.tab === activeTab) return;
    showTab(btn.dataset.tab);
    syncUrl(true);
    handleTabActivation(activeTab);
  });
});

function showTab(tabId) {
  activeTab = tabId;
  analyticsTabButtons.forEach((button) => {
    const active = button.dataset.tab === tabId;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  document.querySelectorAll(".tab-content").forEach((panel) => panel.classList.toggle("active", panel.id === tabId));
  if (analyticsMenu) analyticsMenu.hidden = true;
  if (analyticsMenuBtn) analyticsMenuBtn.setAttribute("aria-expanded", "false");
  syncAnalyticsMenuActive();
  scrollTabIntoRow();
}

// On phones the tab row scrolls sideways; keep the open tab in it (without moving the page).
function scrollTabIntoRow() {
  const button = tabNav.querySelector(`:scope > [data-tab="${activeTab}"]`);
  if (!button) return;
  const [row, tab] = [tabNav.getBoundingClientRect(), button.getBoundingClientRect()];
  if (tab.left < row.left || tab.right > row.right) tabNav.scrollLeft += tab.left + tab.width / 2 - row.left - row.width / 2;
}

// Sub-tabs inside a tab: show one panel at a time, then re-render so charts size to the visible panel.
document.querySelectorAll(".subtabs").forEach((group) => {
  group.addEventListener("click", (event) => {
    const button = event.target.closest(".subtab-btn");
    if (!button || button.classList.contains("active")) return;
    showSubtab(button);
    syncUrl();
    handleTabActivation(activeTab);
  });
});

function showSubtab(button) {
  button.closest(".subtabs").querySelectorAll(".subtab-btn").forEach((b) => {
    const selected = b === button;
    b.classList.toggle("active", selected);
    b.setAttribute("aria-selected", String(selected));
    document.getElementById(b.getAttribute("aria-controls"))?.classList.toggle("active", selected);
  });
}

/* With every country selected, no view may quietly stand for just one of them: Votes opens on a comparison
   of countries, the list runs A to Z, Timeline and the round table list every season, and Network shows them
   all in miniature. Drawing one season or round takes a choice, and the filters below undo it. */
const everyCountry = () => !countryFilter.value && (!seasonFilter.value || seasonFilter.value === "all");
const seasonLabel = (row) => (countryFilter.value ? row.season_title : `${countryName(row.season_country)} · ${row.season_title}`);
function forgetChoices() {
  selectedRoundKey = null;
  graphSeason = null;
  if (everyCountry()) selectedParticipationId = null;
}
const subCountriesBtn = document.getElementById("subCountriesBtn");
const subRoundTableBtn = document.getElementById("subRoundTableBtn");
let comparingCountries = false;

function updateVoteSubtabs() {
  const compare = everyCountry();
  subCountriesBtn.hidden = !compare;
  if (compare === comparingCountries) return;
  comparingCountries = compare;
  if (compare && !selectedRoundKey) showSubtab(subCountriesBtn);
  if (!compare && subCountriesBtn.classList.contains("active")) showSubtab(subRoundTableBtn);
}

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

// Each view load takes a number; a reply that arrives after a newer load has started is dropped, so a slow
// answer can't overwrite the current selection.
let viewLoad = 0;

function handleTabActivation(tabId) {
  viewLoad += 1;
  if (tabId === "tab-map") {
    renderMap(currentContestants);
  } else if (tabId === "tab-leaderboard") {
    loadAndRenderLeaderboard();
  } else if (tabId === "tab-voting") {
    loadAndRenderVotingAnalytics();
  } else if (tabId === "tab-outcomes") {
    loadAndRenderOutcomeFunnel();
  } else if (tabId === "tab-roles" || tabId === "tab-diversity") {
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
  update("clearFiltersBtn", tr("clearFilters"));
  update("tabMapBtnText", tr("tabMap"));
  update("tabLeaderboardBtnText", tr("citiesLabel"));
  update("tabVotingBtnText", tr("tabVoting"));
  update("analyticsMenuBtn", tr("moreAnalytics"));
  update("tabOutcomeBtnText", tr("outcomeFunnel"));
  update("tabRolesBtnText", tr("tabRoles"));
  update("tabDiversityBtnText", tr("diversity"));
  update("tabTimelineBtnText", tr("tabTimeline"));
  update("tabGraphBtnText", tr("tabGraph"));
  update("mapHintText", tr("mapHint"));
  update("contestantGeographyTitle", tr("contestantGeography"));
  update("contestantProfileTitle", tr("contestantProfile"));
  update("zoomResetBtn", tr("reset"));
  update("graphZoomResetBtn", tr("reset"));
  update("outcomeFunnelTitle", tr("outcomeFunnel"));
  update("outcomeFunnelHint", tr("outcomeFunnelHint"));
  update("whenTheyLeftTitle", tr("whenTheyLeft"));
  update("whenTheyLeftHint", tr("whenTheyLeftHint"));
  update("rolesTitle", tr("rolesTitle"));
  update("rolesHint", tr("rolesHint"));
  update("diversityTitle", tr("diversityTitle"));
  update("diversityHint", tr("diversityHint"));
  update("subChartBtn", tr("subChart"));
  update("subTableBtn", tr("subTable"));
  update("subCountriesBtn", tr("countries"));
  update("subRoundTableBtn", tr("roundtable"));
  update("subAccuracyBtn", tr("subAccuracy"));
  update("subVoteLogBtn", tr("subVoteLog"));
  update("leaderboardTitle", tr("leaderboardTitle"));
  update("leaderboardHint", tr("leaderboardHint"));
  update("votingTitle", tr("votingTitle"));
  update("votingHint", tr("votingHint"));
  update("timelineTitle", tr("timelineTitle"));
  update("timelineHint", tr("timelineHint"));
  update("selectPlayerText", tr("selectPlayer"));
  update("graphTitle", tr("graphTitle"));
  update("graphHint", tr("graphHint"));
  update("graphSeasonText", tr("season"));
  update("rankByLabel", tr("rankBy"));
  update("languageLabelText", tr("languageModeLabel"));
  update("legendFaithful", tr("faithful"));
  update("legendTraitor", tr("traitor"));
  update("legendWinner", tr("winner"));
  if (rankBySelect) ["total", "traitors", "faithfuls", "winners"].forEach((key, i) => { rankBySelect.options[i].textContent = tr(key); });
  ["zoomInBtn", "graphZoomInBtn"].forEach((id) => setLabel(id, tr("zoomIn")));
  ["zoomOutBtn", "graphZoomOutBtn"].forEach((id) => setLabel(id, tr("zoomOut")));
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

// Country names in the interface language. The browser knows every country's name, so none need translating
// here: the data's English name gives the ISO code, and the code gives the name in the active language.
const REGION_CODES = (() => {
  const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  const codes = {};
  for (let a = 65; a <= 90; a += 1) for (let b = 65; b <= 90; b += 1) {
    const code = String.fromCharCode(a, b);
    const name = english.of(code);
    if (name && !codes[name]) codes[name] = code;
  }
  return { ...codes, "United Kingdom": "GB", Czechia: "CZ", Russia: "RU" };
})();

// "Belgium (Flanders)" keeps its bracket; a language in brackets ("India (Hindi)") is translated too.
function countryName(raw) {
  const [, base, detail] = /^(.*?)(?: \((.+)\))?$/.exec(String(raw ?? "")) || [];
  const code = REGION_CODES[base];
  if (!code) return raw;
  const name = new Intl.DisplayNames(activeLocale, { type: "region" }).of(code);
  if (!detail) return name;
  const language = LANGUAGE_TO_LOCALE[detail.toLowerCase()];
  return `${name} (${language ? languageName(language, activeLocale) : detail})`;
}

function languageName(locale, inLocale = locale) {
  const name = new Intl.DisplayNames(inLocale, { type: "language" }).of(locale.split("-")[0]);
  return name.charAt(0).toLocaleUpperCase(inLocale) + name.slice(1);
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
  const languagePrefix = String(activeLocale).split("-")[0].toLowerCase();
  activeUiLanguage = TRANSLATIONS[languagePrefix] ? languagePrefix : "en";
  document.documentElement.lang = String(activeLocale).split("-")[0];
  document.documentElement.dir = RTL_LANGUAGES.includes(activeUiLanguage) ? "rtl" : "ltr";

  // The switch names the language it switches to, in that language, and only shows when there is one.
  const countryLocale = localeFromLanguage(preferredKitLanguage(kit.languages), country);
  languageSwitch.hidden = countryLocale.startsWith("en");
  const own = languageName(countryLocale);
  document.getElementById("languageModeCountryText").textContent = own;
  // The name keeps the visible words (WCAG 2.5.3); the longer explanation is the description.
  languageModeToggle.setAttribute("aria-label", `English / ${own}`);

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

let allCountries = [];
function fillCountryFilter(countries = allCountries) {
  allCountries = countries;
  const current = countryFilter.value;
  const named = countries
    .map((country) => ({ country, name: countryName(country) }))
    .sort((a, b) => a.name.localeCompare(b.name, activeLocale));
  countryFilter.innerHTML = [{ country: "", name: tr("allCountries") }, ...named]
    .map(({ country, name }) => `<option value="${esc(country)}" data-search="${esc(country || "All countries")}">${esc(name)}</option>`)
    .join("");
  countryFilter.value = current;
}

function fillSeasonFilter(seasons) {
  const currentValue = seasonFilter.value;
  // Two countries can share a franchise name ("De Verraders"), so the full list names the country too.
  const label = (season) => [!countryFilter.value && countryName(season.country), season.franchise_name, `${tr("season")} ${season.season_number}`].filter(Boolean).join(" · ");
  seasonFilter.innerHTML = `<option value="all">${esc(tr("allSeasonsInCountry"))}</option>`
    + [...seasons]
      .sort((a, b) => label(a).localeCompare(label(b), activeLocale, { numeric: true }))
      .map((season) => `<option value="${esc(season.id)}" data-search="${esc(season.country)}">${esc(label(season))}</option>`)
      .join("");
  seasonFilter.value = currentValue;
  if (!seasonFilter.value) seasonFilter.value = "all";
}

/* The address holds the whole view (filters, tab, open player, round, language), so it can be shared,
   bookmarked and stepped through with the Back button. */
function syncUrl(push = false) {
  const params = new URLSearchParams();
  if (countryFilter.value) params.set("country", countryFilter.value);
  if (seasonFilter.value && seasonFilter.value !== "all") params.set("season", seasonFilter.value);
  if (roleFilter.value) params.set("role", roleFilter.value);
  if (outcomeFilter.value) params.set("outcome", outcomeFilter.value);
  if (activeTab !== "tab-map") params.set("view", activeTab.replace("tab-", ""));
  if (activeTab === "tab-voting" && selectedRoundKey && subRoundTableBtn.classList.contains("active")) params.set("round", selectedRoundKey);
  if (selectedParticipationId) params.set("player", selectedParticipationId);
  if (!useCountryLanguageUi) params.set("lang", "en");
  const query = params.toString();
  const url = query ? `?${query}` : window.location.pathname;
  if (query !== window.location.search.slice(1)) window.history[push ? "pushState" : "replaceState"](null, "", url);

  const tabLabel = document.querySelector(`[data-tab="${activeTab}"]`)?.textContent;
  const place = seasonFilter.value && seasonFilter.value !== "all" ? seasonFilter.selectedOptions[0].textContent : countryName(countryFilter.value);
  document.title = [tabLabel, place, "Ella · The Traitors"].filter(Boolean).join(" · ");
}

// Sets every control from the address. Values that don't exist fall back to "all", never to an empty view.
async function applyUrl() {
  const params = new URLSearchParams(window.location.search);
  const choose = (select, value, fallback) => {
    select.value = value ?? fallback;
    if (select.selectedIndex < 0) select.value = fallback;
  };
  useCountryLanguageUi = params.get("lang") !== "en";
  languageModeToggle.checked = useCountryLanguageUi;
  choose(countryFilter, params.get("country"), "");
  applyCountryLanguageKit(countryFilter.value);
  fillCountryFilter();
  await loadCountryScopedSeasons();
  choose(seasonFilter, params.get("season"), "all");
  choose(roleFilter, params.get("role"), "");
  choose(outcomeFilter, params.get("outcome"), "");
  selectedParticipationId = params.get("player");
  selectedRoundKey = params.get("round");
  graphSeason = null;
  comparingCountries = null; // decide the open Votes panel afresh
  if (selectedRoundKey) showSubtab(subRoundTableBtn);
  const view = `tab-${params.get("view")}`;
  showTab(TAB_NEEDS[view] ? view : "tab-map");
  await refresh();
}

window.addEventListener("popstate", () => {
  applyUrl().catch((error) => console.error("Failed to restore the view:", error));
});

const filtersAreSet = () => (seasonFilter.value && seasonFilter.value !== "all") || roleFilter.value || outcomeFilter.value;
const clearButton = () => `<button type="button" class="link-btn" data-clear-filters>${esc(tr("clearFilters"))}</button>`;

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-clear-filters]");
  if (!button) return;
  seasonFilter.value = "all";
  roleFilter.value = "";
  outcomeFilter.value = "";
  forgetChoices();
  syncUrl(true);
  refresh();
  document.getElementById("countryFilterInput").focus({ preventScroll: true }); // the button that was pressed is about to disappear
});

// Traitors and Faithfuls change during the game (recruitment), so each shows start → end when they differ.
function renderStats(stats) {
  const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
  // Start → end only when both are recorded for the same number of players; otherwise "0 → 5" would read as five recruits.
  const comparable = stats.starting_traitors + stats.starting_faithfuls === stats.traitors + stats.faithfuls;
  const startEnd = (start, end) => (!comparable || start === end ? end : `${start} ${arrow} ${end}`);
  const rows = [
    [tr("franchises"), stats.franchises],
    [tr("seasons"), stats.seasons],
    [tr("contestants"), stats.contestants],
    [tr("traitors"), startEnd(stats.starting_traitors, stats.traitors)],
    [tr("faithfuls"), startEnd(stats.starting_faithfuls, stats.faithfuls)],
    [tr("winners"), stats.winners],
    [tr("cities"), stats.cities || "–"],
    [tr("countries"), stats.countries]
  ];
  const changed = comparable && stats.starting_traitors !== stats.traitors;
  statsPanel.innerHTML = rows.map(([label, value]) => `<div><strong>${esc(label)}:</strong> ${esc(value)}</div>`).join("")
    + (changed ? `<p class="stats-note">${esc(tr("rolesStartEnd"))}</p>` : "")
    // The Votes and Network tabs are hidden without votes; say why.
    + (stats.votes === 0 && stats.contestants ? `<p class="stats-note">${esc(tr("noVoteData"))}</p>` : "");
}

function renderShowContext(context) {
  const hosts = context.hosts && context.hosts.length ? context.hosts.join(", ") : tr("unknown");
  const venues = context.venues && context.venues.length ? context.venues.join(", ") : tr("unknown");

  // Seasons that have not passed the source cross-checks say so before anyone relies on them.
  const unverified = context.unverified && context.unverified.length
    ? `<p class="unverified-note"><span class="unverified-pill">${esc(tr("unverified"))}</span> ${esc(tr("unverifiedNotice").replace("{seasons}", context.unverified.join(", ")))}</p>`
    : "";
  // Across every country the hosts and castles are a list of dozens, so they show once a country is chosen.
  showContextPanel.innerHTML = unverified + (countryFilter.value ? `
    <div><strong>${tr("host")}:</strong> ${esc(hosts)}</div>
    <div><strong>${tr("location")}:</strong> ${esc(venues)}</div>` : "");
  showContextPanel.hidden = !showContextPanel.innerHTML.trim();
}

// "Ghent, , Belgium" / "India, null, India" -> "Ghent, Belgium" / "India". Returns escaped HTML.
// A birthplace says so: it is where someone came from, not necessarily where they live.
function bornPrefix(row) {
  return row.location_type === "born_in" ? `${tr("bornIn")}: ` : "";
}

function placeLabel(...parts) {
  const country = parts.pop();
  const within = parts.filter((part) => part && part !== "null" && part !== country);
  return esc([...new Set([...within, country && countryName(country)].filter(Boolean))].join(", ") || tr("unknown"));
}

function tooltipHtml(point) {
  return [
    `<strong>${esc(point.name)}</strong>`,
    `${esc(point.franchise_name)} S${esc(point.season_number)} | <span style="text-transform:capitalize">${point.final_role ? tr(point.final_role) : ""}</span>`,
    bornPrefix(point) + placeLabel(point.city, point.region, point.country),
    `${tr("outcome")}: ${tr(point.exit_type || "active")}`
  ].join("<br />");
}

function showTooltip(event, htmlContent) {
  showTooltipAt(event.clientX, event.clientY, htmlContent);
}

function showTooltipAt(x, y, htmlContent) {
  tooltip.hidden = false;
  tooltip.innerHTML = htmlContent;
  // Beside the pointer, flipped to its other side near the right or bottom edge.
  const { offsetWidth: w, offsetHeight: h } = tooltip;
  tooltip.style.left = `${Math.max(4, x + 14 + w > window.innerWidth ? x - w - 14 : x + 14)}px`;
  tooltip.style.top = `${Math.max(4, y + 14 + h > window.innerHeight ? y - h - 14 : y + 14)}px`;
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
  if (contestants && !contestants.length && refreshToken) {
    mapNote.hidden = false;
    mapNote.innerHTML = `${esc(tr("noMatchingContestants"))} ${filtersAreSet() ? clearButton() : ""}`;
  }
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
  } else {
    projection.fitExtent([[12, 12], [width - 12, height - 12]], {
      type: "FeatureCollection",
      features: worldGeoJson.features
    });
  }

  // With every country selected, all the countries that have an edition are lit.
  const lit = activeCountry ? new Set([countryFeature]) : new Set(allCountries.map(featureForCountry));

  mapPoints = null; // the reset below must not redraw the previous selection's points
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
      if (lit.has(feature)) {
        return cssVar("--map-land-selected");
      }
      return cssVar("--map-land");
    })
    .attr("stroke", cssVar("--map-border"))
    .attr("vector-effect", "non-scaling-stroke") // borders stay hairlines when zoomed in
    .attr("stroke-width", (feature) => {
      if (lit.has(feature)) {
        return 1.8;
      }
      return 0.6;
    });

  // Points are drawn by drawPoints(), which merges points too close to tell apart into one numbered marker
  // and redraws on zoom so markers keep their screen size and split as you zoom in.
  mapPoints = mapContestants
    .map((point) => ({ point, xy: projection([point.longitude, point.latitude]) }))
    .filter(({ xy }) => xy)
    .map(({ point, xy: [x, y] }) => ({ point, x, y }));
  expandedPlaces.clear();
  drawPoints(1);

  // When nobody in the country has a city, they get one marker in the middle of it, not a dot each at a
  // made-up spot. Where some do have dots, the note under the map counts the rest.
  const centre = countryFeature && unplaced && !home.length ? projection(d3.geoCentroid(mainland(countryFeature))) : null;
  if (centre) {
    const [x, y] = centre;
    const marker = labelsLayer.append("g").datum([x, y]).attr("class", "country-marker").attr("transform", `translate(${x},${y})`);
    marker.append("circle").attr("r", 16)
      .attr("fill", cssVar("--map-ocean")).attr("fill-opacity", 0.75)
      .attr("stroke", cssVar("--chart-label")).attr("stroke-width", 1.4).attr("stroke-dasharray", "3 3");
    marker.append("text").attr("dy", "0.35em").attr("text-anchor", "middle")
      .attr("font-size", 12).attr("font-weight", 700).attr("fill", cssVar("--chart-label")).text(unplaced);
    marker.append("text").attr("y", 32).attr("text-anchor", "middle")
      .attr("font-size", 12).attr("fill", cssVar("--chart-label")).text(tr("noCityOnRecord").replace("{n}", unplaced));
  }
}

/* Map points. Sizes are divided by the zoom scale k so they stay the same on screen. Each point sits on a
   transparent 24px hit circle so it can be tapped. Points closer than that merge into a cluster: selecting it
   zooms in to split it, or, when its players share one spot, fans them out around it. */
let mapPoints = null;
let drawnZoom = 1;
const expandedPlaces = new Set();

function drawPoints(k) {
  drawnZoom = k;
  pointsLayer.selectAll("*").remove();
  // The country marker keeps its screen size too.
  labelsLayer.selectAll("g.country-marker").attr("transform", ([x, y]) => `translate(${x},${y}) scale(${1 / k})`);
  const clusters = clusterPoints(k);

  clusters.forEach((cluster) => {
    if (cluster.members.length === 1) return drawPoint(cluster.members[0].point, cluster.x, cluster.y, k);
    const spread = d3.max(cluster.members, (m) => Math.hypot(m.x - cluster.x, m.y - cluster.y));
    const sameSpot = spread * k < 2 || k >= 39;
    const key = `${Math.round(cluster.x)},${Math.round(cluster.y)}`;
    if (sameSpot && expandedPlaces.has(key)) return fanOut(cluster, key, k);
    drawCluster(cluster, sameSpot, key, k);
  });
  drawPlaceLabels(clusters, k);
}

const clusterRadius = (n) => (n > 1 ? 12 + Math.min(n, 30) * 0.25 : 11);

// Merges points whose markers would overlap at zoom k, largest first, until none do.
function clusterPoints(k) {
  let clusters = d3.groups(mapPoints, (p) => `${p.x},${p.y}`).map(([, members]) => ({ x: members[0].x, y: members[0].y, members }));
  for (let merged = true; merged;) {
    merged = false;
    clusters.sort((a, b) => b.members.length - a.members.length);
    const kept = [];
    clusters.forEach((c) => {
      const near = kept.find((o) => Math.hypot(o.x - c.x, o.y - c.y) * k < clusterRadius(o.members.length) + clusterRadius(c.members.length));
      if (!near) return kept.push(c);
      merged = true;
      near.members = [...near.members, ...c.members];
      near.x = d3.mean(near.members, (m) => m.x);
      near.y = d3.mean(near.members, (m) => m.y);
    });
    clusters = kept;
  }
  return clusters;
}

// Names the places that stand alone at this zoom, clear of every marker and of each other; zooming in names more.
function drawPlaceLabels(clusters, k) {
  labelsLayer.selectAll("text.place-label").remove();
  const { width, height } = dimensions(mapRoot);
  const view = d3.zoomTransform(svg.node());
  const [left, top] = view.invert([4, 4]);
  const [right, bottom] = view.invert([width - 4, height - 4]);
  const placed = clusters.map(({ x, y, members }) => {
    const r = (clusterRadius(members.length) + 1) / k;
    return { x: x - r, y: y - r, width: 2 * r, height: 2 * r };
  });
  const clear = (box) => box.x >= left && box.x + box.width <= right && box.y >= top && box.y + box.height <= bottom
    && !placed.some((b) => box.x < b.x + b.width && b.x < box.x + box.width && box.y < b.y + b.height && b.y < box.y + box.height);
  clusters.forEach(({ x, y, members }) => {
    const names = new Set(members.map((m) => m.point.city || m.point.region));
    const [name] = names;
    if (names.size > 1 || !name || x < left || x > right || y < top || y > bottom) return;
    const gap = (clusterRadius(members.length) + 4) / k;
    const label = labelsLayer.append("text").attr("class", "place-label")
      .attr("y", y).attr("dy", "0.35em").attr("font-size", 12 / k).attr("fill", cssVar("--chart-label")).text(name);
    // Right of the point, else left of it, else no label (the point still has its tooltip).
    const fits = [["start", x + gap], ["end", x - gap]].some(([anchor, at]) => {
      label.attr("text-anchor", anchor).attr("x", at);
      return clear(label.node().getBBox());
    });
    if (fits) placed.push(label.node().getBBox());
    else label.remove();
  });
}

function drawPoint(point, x, y, k) {
  const group = pointsLayer.append("g").attr("class", "map-point")
    .style("cursor", "pointer")
    .on("mousemove", (event) => showTooltip(event, tooltipHtml(point)))
    .on("mouseleave", hideTooltip)
    .on("click", () => selectContestantByPerson(point.person_id));
  group.append("circle").attr("cx", x).attr("cy", y).attr("r", 12 / k).attr("fill", "transparent");
  if (point.winner) {
    group.append("circle").attr("cx", x).attr("cy", y).attr("r", 11 / k)
      .attr("fill", "none").attr("stroke", cssVar("--winner-ring")).attr("stroke-width", 2 / k);
  }
  const circle = group.append("circle")
    .datum(point)
    .attr("class", "contestant-point")
    .attr("cx", x).attr("cy", y).attr("r", 7 / k)
    .attr("fill", roleColor(point.final_role)).attr("fill-opacity", 0.9)
    .attr("stroke", cssVar("--point-stroke")).attr("stroke-width", 1.4 / k);
  makeKeyboardTarget(
    circle,
    `${point.name}, ${point.final_role ? tr(point.final_role) : ""}, ${[point.city, point.region].filter(Boolean).join(", ")}`,
    tooltipHtml,
    (d) => selectContestantByPerson(d.person_id)
  );
}

function clusterHtml(cluster) {
  const traitors = cluster.members.filter((m) => m.point.final_role === "traitor").length;
  const names = cluster.members.map((m) => esc(m.point.name));
  const shown = names.slice(0, 8).join("<br />");
  return `<strong>${esc(tr("clusterLabel").replace("{n}", cluster.members.length))}</strong><br />${traitors ? `${esc(tr("traitors"))}: ${traitors}<br />` : ""}${shown}${names.length > 8 ? `<br />+${names.length - 8}` : ""}`;
}

function drawCluster(cluster, sameSpot, key, k) {
  const open = () => {
    hideTooltip();
    if (sameSpot) {
      expandedPlaces.add(key);
      drawPoints(drawnZoom);
      return;
    }
    // Zoom so the cluster's points are about 40px apart, centred on the cluster.
    const { width, height } = dimensions(mapRoot);
    const spread = Math.max(1, d3.max(cluster.members, (m) => Math.hypot(m.x - cluster.x, m.y - cluster.y)));
    const scale = Math.min(40, Math.max(k * 2, (Math.min(width, height) / 4) / spread));
    const transform = d3.zoomIdentity.translate(width / 2, height / 2).scale(scale).translate(-cluster.x, -cluster.y);
    svg.transition().duration(motionMs(350)).call(zoomBehavior.transform, transform);
  };
  const n = cluster.members.length;
  const radius = clusterRadius(n) / k;
  const traitorShare = cluster.members.filter((m) => m.point.final_role === "traitor").length / n;
  const group = pointsLayer.append("g").attr("class", "map-cluster")
    .style("cursor", "pointer")
    .on("mousemove", (event) => showTooltip(event, clusterHtml(cluster)))
    .on("mouseleave", hideTooltip)
    .on("click", open);
  group.append("circle").attr("cx", cluster.x).attr("cy", cluster.y).attr("r", radius)
    .attr("fill", cssVar("--surface")).attr("stroke", cssVar("--point-stroke")).attr("stroke-width", 1.4 / k);
  // A crimson arc for the share of Traitors among them: the only colour, so it still means a role.
  if (traitorShare > 0) {
    const arc = d3.arc().innerRadius(radius - 3 / k).outerRadius(radius).startAngle(0).endAngle(traitorShare * 2 * Math.PI);
    group.append("path").attr("d", arc()).attr("transform", `translate(${cluster.x},${cluster.y})`).attr("fill", cssVar("--role-traitor"));
  }
  group.append("text").attr("x", cluster.x).attr("y", cluster.y).attr("dy", "0.35em").attr("text-anchor", "middle")
    .attr("font-size", 11 / k).attr("font-weight", 700).attr("fill", cssVar("--ink-strong")).text(n);
  makeKeyboardTarget(group, `${tr("clusterLabel").replace("{n}", n)} ${cluster.members.map((m) => m.point.name).join(", ")}`, () => clusterHtml(cluster), open);
}

// Players who share one spot (same town) fan out in a ring around it, each with its own point.
function fanOut(cluster, key, k) {
  const n = cluster.members.length;
  const ring = Math.max(18, n * 4) / k;
  const hub = pointsLayer.append("g").attr("class", "map-fan");
  cluster.members.forEach((m, i) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = [cluster.x + ring * Math.cos(angle), cluster.y + ring * Math.sin(angle)];
    hub.append("line").attr("x1", cluster.x).attr("y1", cluster.y).attr("x2", x).attr("y2", y)
      .attr("stroke", cssVar("--line-strong")).attr("stroke-width", 1 / k);
    drawPoint(m.point, x, y, k);
  });
  hub.append("circle").attr("cx", cluster.x).attr("cy", cluster.y).attr("r", 3 / k).attr("fill", cssVar("--chart-label"));
}

/* ==========================================================================
   TAB 2: City Leaderboard (Bar Chart & Table)
   ========================================================================== */
async function loadAndRenderLeaderboard() {
  const chartBox = document.getElementById("leaderboardChart");
  const tableBox = document.getElementById("leaderboardTable");
  const load = viewLoad;
  chartBox.innerHTML = `<div class='profile-empty'>${tr("loadingCityRankings")}</div>`;

  try {
    const query = buildQueryString();
    const metric = rankBySelect?.value || "total_contestants";
    const cities = await jsonFetch(`/api/leaderboard?${query}`);
    if (load !== viewLoad) return;
    const data = cities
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
    const width = Math.max(240, chartBox.clientWidth - pad); // 0 wide while the table is the open panel
    const height = Math.max(data.length * 30 + 20, chartBox.clientHeight - pad); // fill the panel, scroll if longer

    const svgBar = d3
      .select("#leaderboardChart")
      .append("svg")
      .attr("width", width)
      .attr("height", height);

    const maxCount = d3.max(data, (d) => d[metric]) || 1;
    const labelWidth = Math.min(200, 16 + 7 * d3.max(data, (d) => d.city.length));
    const x = d3.scaleLinear().domain([0, maxCount]).range([labelWidth, width - 40]);
    const place = (d) => `${d.city}|${d.country}`; // two countries can share a city name
    const y = d3.scaleBand().domain(data.map(place)).range([10, height - 10]).padding(0.25);

    // Bars
    svgBar
      .selectAll("rect.bar")
      .data(data)
      .join("rect")
      .attr("class", "bar")
      .attr("x", labelWidth)
      .attr("y", (d) => y(place(d)))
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
      .attr("y", (d) => y(place(d)) + y.bandwidth() / 2 + 4)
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
      .attr("y", (d) => y(place(d)) + y.bandwidth() / 2 + 4)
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
              <td>${esc(countryName(item.country))}</td>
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
    makeSortable(tableBox);
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load leaderboard:", err);
    chartBox.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
    tableBox.innerHTML = "";
  }
}

// A zero is not a role: show it plainly, and colour only real counts.
function countPill(count, kind) {
  return count ? `<span class="role-pill ${kind}">${count}</span>` : `<span class="count-zero">0</span>`;
}

// A contestant's name anywhere in the main column (table, slate, timeline) opens that contestant's profile.
document.querySelector(".main-display").addEventListener("click", (event) => {
  const button = event.target.closest("[data-person-id]");
  if (button?.dataset.personId) selectContestantByPerson(button.dataset.personId);
});
const nameButton = (personId, name) => (personId ? `<button type="button" class="link-btn" data-person-id="${esc(personId)}">${esc(name)}</button>` : `<strong>${esc(name)}</strong>`);

rankBySelect?.addEventListener("change", () => handleTabActivation(activeTab));

/* Column headings sort their table: numbers largest first, text A to Z, again to reverse. Missing values
   ("–") always go last. With two heading rows, the lower one starts at the second column. */
function makeSortable(box) {
  const table = box.querySelector("table");
  if (!table) return;
  const rows = [...table.tHead.rows];
  const columns = [...rows.at(-1).cells].map((th, i) => [th, i + rows.length - 1]);
  if (rows.length > 1) columns.push([rows[0].cells[0], 0]);
  columns.forEach(([th, column]) => {
    const numeric = th.classList.contains("num");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sort-btn";
    button.append(...th.childNodes);
    th.append(button);
    button.addEventListener("click", () => {
      const current = th.getAttribute("aria-sort");
      const next = current ? (current === "ascending" ? "descending" : "ascending") : numeric ? "descending" : "ascending";
      columns.forEach(([other]) => other.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", next);
      const direction = next === "ascending" ? 1 : -1;
      const key = (row) => {
        const text = row.cells[column].textContent.trim();
        return numeric ? Number.parseFloat(text) : text;
      };
      const keyed = [...table.tBodies[0].rows].map((row) => [key(row), row]);
      keyed.sort(([a], [b]) => {
        if (!numeric) return direction * a.localeCompare(b, activeLocale, { numeric: true });
        return Number.isNaN(a) - Number.isNaN(b) || direction * (a - b) || 0;
      });
      table.tBodies[0].append(...keyed.map(([, row]) => row));
    });
  });
}

// "–" for a value the data doesn't record, read out as "Not recorded".
const orDash = (v, unit = "") => (v === null || v === undefined ? `<span class="count-zero" aria-label="${esc(tr("notRecorded"))}" role="img">–</span>` : `${esc(v)}${unit}`);

/* ==========================================================================
   TAB 3: Votes
   ========================================================================== */
async function loadAndRenderVotingAnalytics() {
  const tableBox = document.getElementById("votingTableContainer");
  const logBox = document.getElementById("rawVoteLogContainer");

  const load = viewLoad;
  roundTableView.innerHTML = `<div class='profile-empty'>${tr("computingVoting")}</div>`;

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/voting-analytics?${query}`);
    if (load !== viewLoad) return;
    const { summary, countries, contestants, raw_votes } = data;

    if (!raw_votes.length) {
      [roundTableView, tableBox, logBox].forEach((box) => { box.innerHTML = `<div class='profile-empty'>${tr("noVoteData")}</div>`; });
      return;
    }

    renderRoundTable(raw_votes, summary);
    renderVotingCountries(countries);

    // Columns with nothing to say are left out: accuracy where no season records its Traitors well enough,
    // and unknown roles where every role is known.
    const judged = contestants.some((c) => c.accuracy_rate !== null);
    const unknowns = contestants.some((c) => c.votes_on_unknown);
    tableBox.innerHTML = `
      <table class="data-table pin-first">
        <thead>
          <tr>
            <th>${tr("contestant")}</th>
            <th>${tr("role")}</th>
            <th>${tr("season")}</th>
            <th class="num">${tr("votesCast")}</th>
            ${judged ? `<th class="num">${tr("traitorHits")}</th><th class="num">${tr("falseAccusations")}</th>` : ""}
            ${unknowns ? `<th class="num">${unknownRole()}</th>` : ""}
            <th class="num">${tr("votesReceived")}</th>
            <th class="num">${tr("majorityPct")}</th>
            ${judged ? `<th class="num">${tr("accuracyPct")}</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${contestants
            .map(
              (c) => `
            <tr>
              <td>${nameButton(c.person_id, c.name)}</td>
              <td>${rolePill(c.final_role)}</td>
              <td>${esc(c.season_title)}</td>
              <td class="num">${c.votes_cast}</td>
              ${judged ? `<td class="num">${orDash(c.roles_recorded ? c.correct_traitor_votes : null)}</td><td class="num">${orDash(c.roles_recorded ? c.votes_on_faithfuls : null)}</td>` : ""}
              ${unknowns ? `<td class="num">${c.votes_on_unknown}</td>` : ""}
              <td class="num">${c.votes_received}</td>
              <td class="num"><strong>${orDash(c.majority_alignment_rate, "%")}</strong></td>
              ${judged ? `<td class="num"><strong>${orDash(c.accuracy_rate, "%")}</strong></td>` : ""}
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
            <th>${tr("season")}</th>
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
            .filter((v) => v.matches)
            .map(
              (v) => `
            <tr>
              <td>${esc(v.season_title)}</td>
              <td class="num">${esc(v.episode)}</td>
              <td>${nameButton(v.voter_person_id, v.voter_name)}</td>
              <td>${rolePill(v.voter_role)}</td>
              <td>${nameButton(v.target_person_id, v.target_name)}</td>
              <td>${rolePill(v.target_role)}</td>
              <td>${esc(tr(v.vote_type))}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
    makeSortable(tableBox);
    makeSortable(logBox);
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load voting analytics:", err);
    [roundTableView, tableBox, logBox].forEach((box) => { box.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`; });
  }
}

/* Round table: one round's votes as slates around the table, turned over one by one.
   The name with most votes sits in the middle; each slate opens the voter's profile. */
const roundTableView = document.getElementById("roundTableView");
let selectedRoundKey = null;

// "Target role – Not recorded": votes that can't be called right or wrong.
const unknownRole = () => `${esc(tr("targetRole"))} – ${esc(tr("notRecorded").toLocaleLowerCase(activeLocale))}`;

// Every country with recorded votes, side by side; a country's name opens it.
const votingCountries = document.getElementById("votingCountries");
function renderVotingCountries(rows) {
  if (!everyCountry()) return;
  if (!rows.length) {
    votingCountries.innerHTML = `<div class='profile-empty'>${tr("noVoteData")}</div>`;
    return;
  }
  votingCountries.innerHTML = `
    <table class="data-table pin-first">
      <thead><tr><th>${tr("country")}</th><th class="num">${tr("seasons")}</th><th class="num">${tr("votesCast")}</th><th class="num">${tr("traitorHits")}</th><th class="num">${tr("falseAccusations")}</th><th class="num">${unknownRole()}</th><th class="num">${tr("accuracyPct")}</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row"><button type="button" class="link-btn" data-country="${esc(r.country)}">${esc(countryName(r.country))}</button></th><td class="num">${r.seasons}</td><td class="num">${r.votes_cast}</td><td class="num">${r.correct_traitor_votes}</td><td class="num">${r.votes_on_faithfuls}</td><td class="num">${r.votes_on_unknown}</td><td class="num"><strong>${orDash(r.accuracy_rate, "%")}</strong></td></tr>`).join("")}</tbody>
    </table>`;
  makeSortable(votingCountries);
}
votingCountries.addEventListener("click", (event) => {
  const button = event.target.closest("[data-country]");
  if (!button) return;
  countryFilter.value = button.dataset.country;
  countryFilter.dispatchEvent(new Event("change"));
  subRoundTableBtn.focus(); // the table that held the button is about to close
});

// The names written most often in one round, and how often each was written.
function tallyVotes(votes) {
  const tally = d3.rollups(votes, (group) => group.length, (v) => v.target_name).sort((a, b) => b[1] - a[1]);
  return { tally, top: tally.filter(([, count]) => count === tally[0][1]).map(([name]) => name) };
}

// Opens on the first round of the newest season, or, with every country selected, on a list of all rounds;
// a link or an earlier choice can name another round.
function renderRoundTable(votes, summary) {
  const seasons = d3
    .groups(votes, (v) => v.season_id)
    .sort(([, [a]], [, [b]]) => (everyCountry() ? seasonLabel(a).localeCompare(seasonLabel(b), activeLocale, { numeric: true }) : 0) || (b.season_aired || "").localeCompare(a.season_aired || "") || b.season_number - a.season_number)
    .map(([, group]) => ({
      title: seasonLabel(group[0]),
      rounds: d3.groups(group, (v) => `${v.season_id}|${v.episode}|${v.round}`).sort(([, [a]], [, [b]]) => a.episode - b.episode || a.round - b.round)
    }));
  const rounds = seasons.flatMap((season) => season.rounds);
  const position = () => rounds.findIndex(([key]) => key === selectedRoundKey);
  if (position() < 0) selectedRoundKey = everyCountry() ? null : rounds[0][0];

  const roundName = ([v]) => `${seasonLabel(v)} · ${tr("episode")} ${v.episode}${v.round > 1 ? ` (${tr("revote")})` : ""}`;
  const options = (everyCountry() ? `<option value="">${esc(tr("allSeasonsInCountry"))}</option>` : "")
    + rounds.map(([key, group]) => `<option value="${esc(key)}" data-search="${esc(group[0].season_country)}">${esc(roundName(group))}</option>`).join("");
  // The whole selection in one sentence, with each rate defined where it is read.
  const summaryLine = summary.total_votes_cast ? tr("votingSummary")
    .replace("{votes}", summary.total_votes_cast)
    .replace("{hit}", summary.traitor_detection_accuracy)
    .replace("{miss}", summary.false_accusation_rate) + (summary.unknown_role_rate ? ` ${unknownRole()}: ${summary.unknown_role_rate}%.` : "") : "";
  const step = (id, key, path) => `<button type="button" class="step-btn" id="${id}" aria-label="${esc(tr(key))}" title="${esc(tr(key))}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  roundTableView.innerHTML = `
    <p class="voting-summary">${esc(summaryLine)}</p>
    <div class="round-picker">
      <label for="roundSelectInput">${tr("roundtable")}</label>
      <div class="round-steps">${step("prevRound", "prevRound", "M10 3 5 8l5 5")}<select id="roundSelect">${options}</select>${step("nextRound", "nextRound", "m6 3 5 5-5 5")}</div>
      <p class="hint">${tr("slatesHint")}</p>
    </div>
    <div class="round-table"></div>
    <div class="table-box round-list" hidden></div>`;

  const select = roundTableView.querySelector("#roundSelect");
  const [prev, next] = ["#prevRound", "#nextRound"].map((id) => roundTableView.querySelector(id));
  typeahead(select);
  const list = roundTableView.querySelector(".round-list");
  const show = (index) => {
    const listing = index < 0;
    selectedRoundKey = listing ? null : rounds[index][0];
    select.value = selectedRoundKey ?? "";
    list.hidden = !listing;
    roundTableView.querySelector(".round-table").hidden = listing;
    roundTableView.querySelector(".hint").hidden = listing;
    // aria-disabled, not disabled: focus stays on the button at the first and last round.
    prev.setAttribute("aria-disabled", String(index <= 0));
    next.setAttribute("aria-disabled", String(index === rounds.length - 1));
    syncUrl();
    if (!listing) return drawRound(rounds[index][1]);
    list.innerHTML = `
      <table class="data-table">
        <thead><tr><th>${tr("roundtable")}</th><th>${tr("targetAccused")}</th><th class="num">${tr("votesReceived")}</th></tr></thead>
        <tbody>${rounds.map(([key, group]) => {
          const { tally, top } = tallyVotes(group);
          return `<tr><th scope="row"><button type="button" class="link-btn" data-round="${esc(key)}">${esc(roundName(group))}</button></th><td>${top.map(esc).join(" / ")}</td><td class="num">${tally[0][1]} / ${group.length}</td></tr>`;
        }).join("")}</tbody>
      </table>`;
    makeSortable(list);
  };
  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-round]");
    if (!button) return;
    selectedRoundKey = button.dataset.round;
    show(position());
    announce();
    next.focus(); // the list that held the button has closed
  });
  const announce = () => { liveStatus.textContent = `${select.selectedOptions[0].textContent}: ${roundTableView.querySelector(".round-centre strong")?.textContent ?? ""}`; };
  select.addEventListener("change", () => { selectedRoundKey = select.value; show(position()); if (selectedRoundKey) announce(); });
  prev.addEventListener("click", () => { if (position() > 0) { show(position() - 1); announce(); } });
  next.addEventListener("click", () => { if (position() < rounds.length - 1) { show(position() + 1); announce(); } });
  show(position());
}

function drawRound(votes) {
  const { tally, top } = tallyVotes(votes);
  // The night's result, when the data records it: the most-voted player was banished that episode.
  const leader = top.length === 1 ? votes.find((v) => v.target_name === top[0]) : null;
  const result = leader && leader.target_exit_type === "banishment" && leader.target_exit_episode === leader.episode
    ? `${tr("banished")} · ${tr(leader.target_role)}`
    : "";
  const centre = `
    <div class="round-centre">
      <strong>${top.map(esc).join(" / ")}</strong>
      <span>${tr("votesReceived")}: ${tally[0][1]}&nbsp;/&nbsp;${votes.length}</span>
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
    // An open stack's list drops towards the middle of the table, so it never leaves the panel.
    table.querySelectorAll(".slates > li").forEach((li, i) => {
      const [x, y] = at(i);
      li.classList.toggle("opens-up", y > 1);
      li.classList.toggle("on-left", x < -w / 2);
      li.classList.toggle("on-right", x > w / 2);
    });
    return items.length < 2 || items.every((_, i) => {
      const [[x1, y1], [x2, y2]] = [at(i), at((i + 1) % items.length)];
      return Math.abs(x2 - x1) >= w + 6 || Math.abs(y2 - y1) >= h + 6;
    });
  };
  const single = seat(slates) || seat(slates, true);
  if (!single && !seat(stacks)) table.classList.add("crowded");
  roundTableView.querySelector(".hint").textContent = tr(single ? "slatesHint" : "stacksHint");
  // One list open at a time; they share the middle of the table.
  const stacksShown = [...table.querySelectorAll(".stack")];
  stacksShown.forEach((stack) => stack.addEventListener("toggle", () => {
    if (stack.open) stacksShown.forEach((other) => { if (other !== stack) other.open = false; });
  }));
}

/* ===========================================================================
   TAB 4: Outcome Funnel
   =========================================================================== */
async function loadAndRenderOutcomeFunnel() {
  const root = document.getElementById("outcomeFunnelRoot");
  const grid = document.getElementById("eliminationsRoot");
  const load = viewLoad;
  root.innerHTML = `<div class='profile-empty'>${tr("loadingFunnel")}</div>`;
  grid.innerHTML = "";

  try {
    const [funnel, analytics] = await Promise.all([
      jsonFetch(`/api/outcome-funnel?${buildQueryString()}`),
      jsonFetch(`/api/advanced-analytics?${buildQueryString()}`)
    ]);
    if (load !== viewLoad) return;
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
    // Every group adds up to the cast: players with no recorded exit or final get their own bar.
    const notRecorded = funnel.not_recorded ? row(tr("notRecorded"), funnel.not_recorded, "unrecorded") : "";

    // A group with nobody in it (say, Endgame while filtering to murders) is left out.
    const stage = (title, rows, counted) => (counted ? `<section class="funnel-stage"><h3>${title}</h3>${rows}</section>` : "");
    const { starting_roles: start, outcomes: out } = funnel;
    const startNotRecorded = start.not_recorded ? row(tr("notRecorded"), start.not_recorded, "unrecorded") : "";
    root.innerHTML = `
      <section class="funnel-stage funnel-total"><h3>${tr("fullCast")}</h3><strong>${funnel.total}</strong></section>
      ${stage(tr("startingRoles"), (start.faithful ? row(tr("faithful"), start.faithful, "faithful") : "") + (start.traitor ? row(tr("traitor"), start.traitor, "traitor") : "") + startNotRecorded, funnel.total)}
      ${stage(tr("eliminations"), [["murdered", "murder"], ["banished", "banishment"], ["quit", "quit"], ["removed", "removed"], ["eliminated", "eliminated"]].filter(([, exit]) => out[exit]).map(([label, exit]) => row(tr(label), out[exit], exit)).join("") + notRecorded, funnel.total - out.finalists)}
      ${stage(tr("endgame"), row(tr("finalists"), out.finalists, "finalists") + row(tr("winners"), out.winners, "winners"), out.finalists)}
    `;
    grid.innerHTML = eliminationGrid(analytics.eliminations);
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load outcome funnel:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

// When they left: one row per episode, one column per way of leaving that occurs, blanks for none.
function eliminationGrid({ columns, rows }) {
  if (!rows.length) return `<div class='profile-empty'>${tr("noMatchingData")}</div>`;
  const label = { murder: "murdered", banishment: "banished", quit: "quit", removed: "removed", eliminated: "eliminated", finale: "finalists" };
  const cell = (n, exit) => (n ? `<td class="num"><span class="exit-count ${exit}">${n}</span></td>` : `<td class="num"><span class="visually-hidden">0</span></td>`);
  return `
    <table class="data-table exit-grid">
      <thead><tr><th class="num">${tr("episode")}</th>${columns.map((exit) => `<th class="num">${tr(label[exit])}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row" class="num">${r.episode ?? tr("notRecorded")}</th>${columns.map((exit) => cell(r.counts[exit], exit)).join("")}</tr>`).join("")}</tbody>
    </table>`;
}

// How each role fared and Geographic Diversity: one table per view, units in the headings, and the
// number of players behind every median.
async function loadAndRenderAdvancedAnalytics(tabId) {
  const root = document.getElementById(tabId === "tab-roles" ? "rolesRoot" : "diversityRoot");
  if (!root) return;
  const load = viewLoad;
  root.innerHTML = `<div class='profile-empty'>${tr("loadingAnalytics")}</div>`;

  try {
    const data = await jsonFetch(`/api/advanced-analytics?${buildQueryString()}`);
    if (load !== viewLoad) return;
    const rows = (tabId === "tab-roles" ? data.roles : data.diversity)
      .sort((a, b) => seasonLabel(a).localeCompare(seasonLabel(b), activeLocale, { numeric: true }));
    if (!rows.length) {
      root.innerHTML = `<div class='profile-empty'>${tr("noMatchingData")}</div>`;
      return;
    }

    if (tabId === "tab-roles") {
      // A role nobody here had, or a median no season records, gets no columns.
      const roles = ["faithful", "traitor"].filter((role) => rows.some((r) => r[role].players));
      const withEpisode = rows.some((r) => roles.some((role) => r[role].exit_episode !== null));
      const width = withEpisode ? 4 : 3;
      // Two of these columns share the row, so the heading is only the bracketed part of "Left (median ep.)".
      const median = tr("leftEpisode").match(/\((.*)\)/)[1];
      const medianHead = median[0].toLocaleUpperCase(activeLocale) + median.slice(1);
      const roleHead = `<th class="num group-start">${tr("contestants")}</th>${withEpisode ? `<th class="num" title="${esc(tr("leftEpisode"))}">${esc(medianHead)}</th>` : ""}<th class="num">${tr("finalists")}</th><th class="num">${tr("won")}</th>`;
      const roleCells = (stats) => {
        const known = (v) => orDash(stats.players ? v : null);
        return `<td class="num group-start">${stats.players}</td>${withEpisode ? `<td class="num">${known(stats.exit_episode)}</td>` : ""}<td class="num">${known(stats.finalists)}</td><td class="num">${known(stats.won)}</td>`;
      };
      root.innerHTML = `
        <table class="data-table roles-table pin-first">
          <thead>
            <tr><th rowspan="2">${tr("season")}</th>${roles.map((role) => `<th colspan="${width}" class="group ${role}">${rolePill(role)}</th>`).join("")}</tr>
            <tr>${roles.map(() => roleHead).join("")}</tr>
          </thead>
          <tbody>${rows.map((r) => `<tr><th scope="row">${esc(seasonLabel(r))}</th>${roles.map((role) => roleCells(r[role])).join("")}</tr>`).join("")}</tbody>
        </table>`;
      makeSortable(root);
      return;
    }

    const columns = [["cities", "citiesLabel"], ["regions", "regionsLabel"]].filter(([key]) => rows.some((r) => r[key]));
    root.innerHTML = `
      <table class="data-table">
        <thead><tr><th>${tr("season")}</th><th class="num">${tr("contestants")}</th>${columns.map(([, label]) => `<th class="num">${tr(label)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((r) => `<tr><th scope="row">${esc(seasonLabel(r))}</th><td class="num">${r.contestants}</td>${columns.map(([key]) => `<td class="num">${orDash(r[key])}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>`;
    makeSortable(root);
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load advanced analytics:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   TAB 4: Player Journey Timeline
   ========================================================================== */
function populateTimelineSelector() {
  const open = currentContestants.find((c) => c.participation_id === selectedParticipationId);
  timelinePlayerSelect.innerHTML = `<option value="">${esc(tr("fullCast"))}</option>` + currentContestants
    .map((c) => `<option value="${esc(c.participation_id)}">${esc(c.name)} (${esc(c.franchise_name)} S${esc(c.season_number)})</option>`)
    .join("");
  timelinePlayerSelect.value = open?.participation_id || "";
}

// Choosing a player here opens their profile too, so the two columns always show the same person.
timelinePlayerSelect.addEventListener("change", () => openContestant(timelinePlayerSelect.value || null));

const TIMELINE_EXITS = { murder: "murdered", banishment: "banished", quit: "quit", removed: "removed", eliminated: "eliminated", finale: "finalists", winner: "winners" };
const timelineCard = (episode, lines) => `
  <li class="timeline-card">
    <div class="timeline-badge-col"><span>${tr("episode")}</span>${esc(episode ?? "–")}</div>
    <ul class="timeline-lines">${lines}</ul>
  </li>`;
const timelineLine = (label, value) => `<li><span class="timeline-label">${esc(label)}</span>${value}</li>`;
const timelineNames = (people) => `<span class="timeline-names">${people.map((p) => `<span class="name-item">${nameButton(p.person_id, p.name)}${p.role === "traitor" ? ` ${rolePill("traitor")}` : ""}</span>`).join(", ")}</span>`;

// With no player chosen: each season, episode by episode, who left and how.
function castTimeline() {
  const exitOf = (c) => (c.winner ? "winner" : c.exit_type);
  const left = currentContestants.filter((c) => TIMELINE_EXITS[exitOf(c)]).map((c) => ({ ...c, role: c.final_role }));
  return d3.groups(left, (c) => c.season_id)
    .sort(([, [a]], [, [b]]) => seasonLabel(a).localeCompare(seasonLabel(b), activeLocale, { numeric: true }))
    .map(([, cast]) => {
      const episodes = d3.groups(cast, (c) => c.exit_episode).sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity));
      return `
        <section class="timeline-season">
          <h3 class="section-title">${esc(seasonLabel(cast[0]))}</h3>
          <ol class="timeline">${episodes.map(([episode, group]) => timelineCard(episode, Object.keys(TIMELINE_EXITS)
            .map((exit) => [exit, group.filter((c) => exitOf(c) === exit)])
            .filter(([, people]) => people.length)
            .map(([exit, people]) => timelineLine(tr(TIMELINE_EXITS[exit]), timelineNames(people)))
            .join(""))).join("")}</ol>
        </section>`;
    }).join("");
}

async function loadAndRenderTimeline() {
  populateTimelineSelector();
  const personId = currentContestants.find((c) => c.participation_id === timelinePlayerSelect.value)?.person_id;
  const container = document.getElementById("playerTimelineRoot");

  if (!personId) {
    container.innerHTML = castTimeline() || `<div class='profile-empty'>${tr("noMatchingData")}</div>`;
    return;
  }

  const load = viewLoad;
  container.innerHTML = `<div class='profile-empty'>${tr("loadingTimeline")}</div>`;

  try {
    const data = await jsonFetch(`/api/people/${personId}/timeline`);
    if (load !== viewLoad) return;
    const { person, timeline } = data;

    if (!timeline.length) {
      container.innerHTML = `<div class='profile-empty'>${tr("noEvents").replace("{name}", esc(person.name))}</div>`;
      return;
    }

    const line = timelineLine;
    const EXIT_LABEL = { murdered: "murdered", banishment: "banished", quit: "quit", removed: "removed", eliminated: "eliminated", finale: "finale", winner: "winner" };
    const eventLine = (event, finalRole) => {
      const note = event.note ? `<span class="timeline-note" lang="en">${esc(event.note)}</span>` : "";
      if (event.type === "joined" || event.type === "traitor_selected") return line(tr("startRole"), rolePill(event.role) + note);
      if (event.type === "traitor_recruited") return line(tr("recruited"), rolePill("traitor") + note);
      const label = esc(tr(EXIT_LABEL[event.type] || "unknown"));
      return line(tr("outcome"), (event.type === "winner" ? `<span class="role-pill winner">${label}</span>` : `<strong>${label}</strong>`) + (finalRole && finalRole !== "unknown" ? ` ${rolePill(finalRole)}` : "") + note);
    };
    // What happened in order: the start, the round table (votes cast, then votes received), then the night's exit.
    const START = ["joined", "traitor_selected"];
    const voteLines = (label, votes) => d3.groups(votes, (v) => v.revote)
      .map(([revote, group]) => line(`${label}${revote ? ` (${tr("revote")})` : ""}`, timelineNames(group))).join("");

    const seasons = d3.groups(timeline, (item) => item.season_title);
    container.innerHTML = seasons.map(([title, items]) => `
      <h3 class="section-title">${esc(title)}</h3>
      <ol class="timeline">${items.map((item) => timelineCard(item.episode,
        item.events.filter((e) => START.includes(e.type)).map((e) => eventLine(e)).join("")
        + voteLines(tr("votesCast"), item.votes_cast)
        + voteLines(tr("votesReceived"), item.votes_received)
        + item.events.filter((e) => !START.includes(e.type)).map((e) => eventLine(e, item.final_role)).join(""))).join("")}
      </ol>`).join("");
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load timeline:", err);
    container.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   TAB 5: Who voted for whom (one season at a time: players only ever vote within their own season)
   ========================================================================== */
let graphSeason = null; // the season chosen here; "" is all of them in miniature, null is no choice yet
function chooseGraphSeason(id) {
  graphSeason = id;
  handleTabActivation(activeTab);
}
graphSeasonSelect.addEventListener("change", () => chooseGraphSeason(graphSeasonSelect.value));
document.getElementById("graphRoot").addEventListener("click", (event) => {
  const button = event.target.closest("[data-season]");
  if (!button) return;
  chooseGraphSeason(button.dataset.season);
  document.getElementById("graphSeasonSelectInput").focus(); // the miniature that was pressed has closed
});

// One season's votes in miniature: the cast in a ring, a line for each pair where one named the other.
function miniNetwork(cast, links) {
  const at = new Map(cast.map((n, i) => {
    const a = (i / cast.length) * 2 * Math.PI - Math.PI / 2;
    return [n.id, [100 + 86 * Math.cos(a), 100 + 86 * Math.sin(a)].map((v) => v.toFixed(1))];
  }));
  const lines = links.map((l) => `M${at.get(l.source)}L${at.get(l.target)}`).join("");
  const dots = cast.map((n) => {
    const [x, y] = at.get(n.id);
    return `<circle cx="${x}" cy="${y}" r="6" fill="${roleColor(n.role)}"/>${n.winner ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${cssVar("--winner-ring")}" stroke-width="2"/>` : ""}`;
  }).join("");
  return `
    <li><button type="button" class="mini-network" data-season="${esc(cast[0].season_id)}">
      <svg viewBox="0 0 200 200" aria-hidden="true"><path d="${lines}" fill="none" stroke="${cssVar("--graph-edge")}" stroke-opacity="0.55"/>${dots}</svg>
      <strong>${esc(seasonLabel(cast[0]))}</strong>
      <span>${tr("votesCast")}: ${d3.sum(links, (l) => l.value)}</span>
    </button></li>`;
}

// Set while a graph is drawn: picks out one player's votes, or everyone's when given nothing.
let emphasiseInGraph = null;

async function loadAndRenderSocialGraph() {
  const root = document.getElementById("graphRoot");
  const load = viewLoad;
  root.innerHTML = `<div class='profile-empty'>${tr("generatingGraph")}</div>`;
  emphasiseInGraph = null;

  try {
    const { nodes: allNodes = [], links: allLinks = [] } = await jsonFetch(`/api/voting-graph?${buildQueryString()}`);
    if (load !== viewLoad) return;

    const nodeById = new Map(allNodes.map((n) => [n.id, n]));
    const withVotes = new Set(allLinks.map((l) => nodeById.get(l.source).season_id));
    const seasons = d3.groups(allNodes.filter((n) => withVotes.has(n.season_id)), (n) => n.season_id);
    const openPlayer = nodeById.get(selectedParticipationId);
    const compare = everyCountry() && seasons.length > 1;
    seasons.sort(([, [a]], [, [b]]) => seasonLabel(a).localeCompare(seasonLabel(b), activeLocale, { numeric: true }));
    graphSeasonSelect.innerHTML = (compare ? `<option value="">${esc(tr("allSeasonsInCountry"))}</option>` : "") + seasons.map(([id, [n]]) => `<option value="${esc(id)}" data-search="${esc(n.season_country)}">${esc(seasonLabel(n))}</option>`).join("");
    graphSeasonSelect.value = withVotes.has(graphSeason) || (compare && graphSeason === "") ? graphSeason : openPlayer && withVotes.has(openPlayer.season_id) ? openPlayer.season_id : compare ? "" : d3.greatest(seasons, ([, [n]]) => n.season_aired || "")?.[0];
    graphSeasonSelect.closest("label").hidden = seasons.length < 2;

    if (!seasons.length) {
      root.innerHTML = `<div class='profile-empty'>${tr("noVoteData")}</div>`;
      return;
    }

    const overview = !graphSeasonSelect.value;
    document.querySelector("#tab-graph .map-tools").hidden = overview;
    document.getElementById("graphHint").textContent = tr(overview ? "networksHint" : "graphHint");
    if (overview) {
      graphSimulation?.stop();
      const linksBySeason = d3.group(allLinks, (l) => nodeById.get(l.source).season_id);
      root.innerHTML = `<ul class="network-grid">${seasons.map(([id, cast]) => miniNetwork(cast, linksBySeason.get(id))).join("")}</ul>`;
      return;
    }

    const nodes = allNodes.filter((n) => n.season_id === graphSeasonSelect.value);
    const ids = new Set(nodes.map((n) => n.id));
    const links = allLinks.filter((l) => ids.has(l.source) && ids.has(l.target));

    root.innerHTML = "";
    const { width, height } = dimensions(root);
    const svgGraph = d3.select(root).append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "group")
      .attr("aria-label", tr("graphTitle"))
      .style("width", "100%")
      .style("height", "100%");
    const graphLayer = svgGraph.append("g");

    graphZoomBehavior = d3.zoom().scaleExtent([0.5, 8]).on("zoom", (event) => graphLayer.attr("transform", event.transform));
    svgGraph.call(graphZoomBehavior).on("dblclick.zoom", null);
    graphSvgSelection = svgGraph;

    // Everything is sized from the room each player gets, so the whole cast fits the panel, phone or desktop.
    const room = Math.sqrt((width * height) / nodes.length);
    const r = Math.max(8, Math.min(14, room / 8));
    const margin = { x: Math.min(56, width / 7), top: r + 10, bottom: r + 22 };

    graphLayer.append("defs").append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10)
      .attr("markerUnits", "userSpaceOnUse")
      .attr("markerWidth", 9)
      .attr("markerHeight", 9)
      .attr("orient", "auto")
      .append("path").attr("d", "M0,-4L10,0L0,4").attr("fill", cssVar("--graph-edge"));

    if (graphSimulation) graphSimulation.stop();
    graphSimulation = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(room).strength(0.08))
      .force("charge", d3.forceManyBody().strength(-room * 4))
      .force("x", d3.forceX(width / 2).strength(0.06 * Math.min(1, height / width)))
      .force("y", d3.forceY(height / 2).strength(0.06 * Math.min(1, width / height)))
      .force("collision", d3.forceCollide().radius(room * 0.42))
      .stop();

    const link = graphLayer.append("g").attr("class", "graph-links").selectAll("path").data(links).join("path")
      .attr("fill", "none")
      .attr("stroke", cssVar("--graph-edge"))
      .attr("stroke-width", (d) => Math.min(6, 0.5 + d.value))
      .attr("marker-end", "url(#arrowhead)");

    // Narrow panels use first names, with an initial when two players share one ("James A.").
    const firstNames = d3.rollup(nodes, (group) => group.length, (d) => d.name.split(" ")[0]);
    const shortName = (d) => {
      const [first, ...rest] = d.name.split(" ");
      return firstNames.get(first) > 1 && rest.length ? `${first} ${rest.at(-1)[0]}.` : first;
    };
    const node = graphLayer.append("g").selectAll("g").data(nodes).join("g")
      .attr("class", "graph-node")
      .style("cursor", "pointer");
    node.append("circle").attr("class", "node-dot").attr("r", r)
      .attr("fill", (d) => roleColor(d.role))
      .attr("stroke", cssVar("--point-stroke")).attr("stroke-width", 1.4);
    // The winner's gold ring sits outside the dot, 2px clear of it, as on the map.
    node.filter((d) => d.winner).append("circle").attr("r", r + 4)
      .attr("fill", "none").attr("stroke", cssVar("--winner-ring")).attr("stroke-width", 2);
    node.append("text")
      .attr("y", r + 17)
      .attr("text-anchor", "middle")
      .attr("font-size", 11)
      .attr("font-weight", 600)
      .attr("fill", cssVar("--chart-label"))
      .text((d) => (room < 100 ? shortName(d) : d.name));

    const keepInside = () => nodes.forEach((d) => {
      d.x = Math.max(margin.x, Math.min(width - margin.x, d.x));
      d.y = Math.max(margin.top, Math.min(height - margin.bottom, d.y));
    });
    const draw = () => {
      keepInside();
      // Gentle arcs, so two players who named each other show two arrows; each stops at the edge of the dot.
      link.attr("d", ({ source: a, target: b }) => {
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const [mx, my] = [(a.x + b.x) / 2 - (b.y - a.y) * 0.12, (a.y + b.y) / 2 + (b.x - a.x) * 0.12];
        const toEdge = Math.hypot(b.x - mx, b.y - my) || length;
        const stop = b.winner ? r + 6 : r + 2;
        return `M${a.x},${a.y}Q${mx},${my} ${b.x - ((b.x - mx) / toEdge) * stop},${b.y - ((b.y - my) / toEdge) * stop}`;
      });
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    };

    // The layout settles before it is shown; it only moves while someone drags a player.
    for (let i = 0; i < 300; i += 1) {
      graphSimulation.tick();
      keepInside();
    }
    draw();
    graphSimulation.on("tick", draw);
    node.call(d3.drag()
      .on("start", (event) => { if (!event.active) graphSimulation.alphaTarget(0.1).restart(); })
      .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
      .on("end", (event) => { if (!event.active) graphSimulation.alphaTarget(0); }));

    emphasiseInGraph = (id) => {
      const focus = ids.has(id) ? id : null;
      const touches = (l) => l.source.id === focus || l.target.id === focus;
      const linked = new Set(links.filter(touches).flatMap((l) => [l.source.id, l.target.id]));
      link.attr("opacity", (l) => (focus ? (touches(l) ? 1 : 0.06) : 0.55));
      node.attr("opacity", (d) => (!focus || d.id === focus || linked.has(d.id) ? 1 : 0.3)).classed("selected", (d) => d.id === selectedParticipationId);
    };
    emphasiseInGraph(selectedParticipationId);

    const names = (list, end) => list.map((l) => `${esc(l[end].name)}${l.value > 1 ? ` × ${l.value}` : ""}`).join(", ") || "–";
    const nodeTooltip = (d) => [
      `<strong>${esc(d.name)}</strong> ${rolePill(d.role)}`,
      `${esc(tr("votesCast"))}: ${names(links.filter((l) => l.source === d), "target")}`,
      `${esc(tr("votesReceived"))}: ${names(links.filter((l) => l.target === d), "source")}`
    ].join("<br/>");
    node
      .on("mouseenter", (event, d) => emphasiseInGraph(d.id))
      .on("mousemove", (event, d) => showTooltip(event, nodeTooltip(d)))
      .on("mouseleave", () => { hideTooltip(); emphasiseInGraph?.(selectedParticipationId); })
      .on("click", (event, d) => openContestant(d.id));
    makeKeyboardTarget(node, (d) => `${d.name}, ${tr(d.role || "unknown")}`, nodeTooltip, (d) => openContestant(d.id));
    node.on("focusin", (event, d) => emphasiseInGraph(d.id)).on("focusout", () => emphasiseInGraph?.(selectedParticipationId));
  } catch (err) {
    if (load !== viewLoad) return;
    console.error("Failed to load the vote network:", err);
    root.innerHTML = `<div class='profile-empty'>${tr("loadError")}</div>`;
  }
}

/* ==========================================================================
   Profile Accordion & List Management
   ========================================================================== */
// "UK S2 | Faithful → Traitor | Banishment | Leeds": the arrow only when the role changed, and nothing
// for what isn't recorded beyond a plain "Role not recorded".
function profileSummary(row) {
  const outcome = row.exit_type && row.exit_type !== "unknown" ? tr(row.exit_type) : null;
  const place = row.city || (row.region !== row.country && row.region);
  return [`${row.franchise_name} S${row.season_number}`, roleChange(row), outcome, place].filter(Boolean).map(esc).join(" | ");
}

function roleChange(row) {
  const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
  const known = (role) => (role && role !== "unknown" ? role : null);
  const [start, end] = [known(row.starting_role), known(row.final_role)];
  if (!start && !end) return tr("roleNotRecorded");
  return !start || !end || start === end ? tr(end || start) : `${tr(start)} ${arrow} ${tr(end)}`;
}

// The open profile adds what the row above it doesn't say: job, age, hometown, then each season played,
// every part with its source beside it. "Show sources" adds every claim, with its confidence and date.
function renderProfileDetails(payload, contestant) {
  const { person, participations, locations, claims } = payload;
  const claimOf = (entityId, field) => claims.find((c) => c.entity_id === entityId && c.field === field);
  const fact = (label, value) => (value === null || value === undefined || value === "" ? "" : `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`);
  const sourceLine = (source) => (source ? `<p class="profile-source">${tr("source")}: ${sourceLink(source)}</p>` : "");

  const seasons = [...participations]
    .sort((a, b) => (a.country || "").localeCompare(b.country || "", activeLocale) || a.season_number - b.season_number)
    .map((part) => {
      const known = part.exit_type && part.exit_type !== "unknown";
      const episodes = part.starting_episode != null && part.exit_episode != null
        ? fact(tr("episodes"), `${esc(part.starting_episode)}–${esc(part.exit_episode)}`)
        : fact(tr("exitEpisode"), part.exit_episode != null ? esc(part.exit_episode) : null);
      return `
        <section class="profile-season">
          <h4>${esc(part.season_title || `${part.franchise_name} S${part.season_number}`)}</h4>
          <dl class="facts">
            ${fact(tr("role"), esc(roleChange(part)))}
            ${fact(tr("outcome"), known ? esc(tr(part.winner ? "winner" : part.exit_type)) : esc(tr("notRecorded")))}
            ${episodes}
            ${fact(tr("placement"), part.placement != null ? esc(part.placement) : null)}
            ${fact(tr("ageAtFilming"), esc(claimOf(part.id, "age_at_filming")?.value))}
          </dl>
          ${sourceLine(claimOf(part.id, "result")?.source || (part.season_id === contestant.season_id ? contestant.source : null))}
        </section>`;
    })
    .join("");

  const homes = locations
    .map(({ location, location_type: type, source }) => `
      <dl class="facts">${fact(tr(type === "born_in" ? "bornIn" : "basedIn"), location ? placeLabel(location.city, location.region, location.country) : esc(tr("unknown")))}</dl>
      ${sourceLine(source)}`)
    .join("");

  const claimLabel = { based_in: "basedIn", born_in: "bornIn", result: "outcome", age_at_filming: "ageAtFilming" };
  const claimRows = claims
    .map((claim) => `
      <li>
        <strong>${esc(claimLabel[claim.field] ? tr(claimLabel[claim.field]) : claim.field)}:</strong> ${esc(claim.value)}
        <span class="claim-meta">${sourceLink(claim.source)} · ${tr("confidence")} ${esc(claim.confidence ?? "–")}${claim.source?.retrieved_at ? ` · ${tr("retrieved")} ${esc(humanizeTimestamp(claim.source.retrieved_at))}` : ""}</span>
      </li>`)
    .join("");

  return `
    ${person.occupation ? `<p class="profile-job">${esc(person.occupation)}</p>` : ""}
    ${homes}
    ${seasons}
    ${TIMELINE_BUTTON.hidden ? "" : `<button type="button" class="ghost-btn" data-open-timeline>${esc(tr("tabTimeline"))}</button>`}
    ${showSources ? `<h4>${tr("provenanceClaims")}</h4>${claimRows ? `<ul class="claims">${claimRows}</ul>` : `<p class="profile-empty">${tr("noClaims")}</p>`}` : ""}
  `;
}
const TIMELINE_BUTTON = document.querySelector('[data-tab="tab-timeline"]');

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

// Find a contestant: case- and accent-insensitive match on the name, applied by hiding list items so
// the list (and the search box's focus) is not rebuilt on every keystroke.
let contestantQuery = "";
const fold = (text) => String(text || "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

function applyContestantSearch() {
  const query = fold(contestantQuery.trim());
  let shown = 0;
  profilePanel.querySelectorAll(".contestant-item").forEach((item) => {
    const match = !query || fold(item.dataset.name).includes(query);
    item.hidden = !match;
    if (match) shown += 1;
  });
  const empty = profilePanel.querySelector(".search-empty");
  if (empty) {
    empty.hidden = shown > 0;
    empty.textContent = tr("noSearchResults").replace("{q}", contestantQuery.trim());
  }
  const count = profilePanel.querySelector(".profile-count");
  if (count) count.textContent = tr("contestantsFound").replace("{n}", query ? `${shown} / ${currentContestants.length}` : currentContestants.length);
}

function renderContestantList(contestants) {
  currentContestants = contestants;
  if (!currentContestants.some((row) => row.participation_id === selectedParticipationId)) selectedParticipationId = null;

  if (!currentContestants.length) {
    profilePanel.innerHTML = `<div class="profile-empty">${tr("noMatchingContestants")} ${filtersAreSet() ? clearButton() : ""}</div>`;
    return;
  }

  const itemsHtml = currentContestants
    .map((row) => `
        <div class="contestant-item" data-participation-id="${esc(row.participation_id)}" data-name="${esc(row.name)}">
          <button class="contestant-header" type="button" aria-expanded="false">
            <span class="contestant-title">${esc(row.name)}${row.data_status === "unverified" ? ` <span class="unverified-pill">${esc(tr("unverified"))}</span>` : ""}</span>
            <span class="contestant-summary">${profileSummary(row)}</span>
          </button>
          <div class="contestant-source"><strong>${tr("source")}:</strong> ${sourceLink(row.source)}</div>
          <div class="contestant-body"></div>
        </div>`)
    .join("");

  profilePanel.innerHTML = `
    <label class="contestant-search">
      <span class="visually-hidden">${esc(tr("searchContestants"))}</span>
      <input id="contestantSearch" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(tr("searchContestants"))}" value="${esc(contestantQuery)}" />
    </label>
    <div class="profile-toolbar">
      <label class="sources-toggle">
        <input id="sourcesToggle" type="checkbox" ${showSources ? "checked" : ""} />
        ${tr("showSources")}
      </label>
      <span class="profile-count"></span>
    </div>
    <p class="profile-empty search-empty" role="status" hidden></p>
    <div class="contestant-list${showSources ? " show-sources" : ""}">${itemsHtml}</div>
  `;

  const search = document.getElementById("contestantSearch");
  search.addEventListener("input", () => {
    contestantQuery = search.value;
    applyContestantSearch();
  });
  applyContestantSearch();
  document.getElementById("sourcesToggle").addEventListener("change", (event) => {
    showSources = event.target.checked;
    profilePanel.querySelector(".contestant-list").classList.toggle("show-sources", showSources);
    fillOpenProfile();
  });
}

const contestantItem = (id) => profilePanel.querySelector(`.contestant-item[data-participation-id="${CSS.escape(id ?? "")}"]`);

// Opens one contestant's profile in the list (or, given null, closes the open one). The rest of the list is
// left alone, so its scroll position and the keyboard focus stay where they were.
function openContestant(id, { scroll = true } = {}) {
  const row = currentContestants.find((c) => c.participation_id === id);
  selectedParticipationId = row ? id : null;
  profilePanel.querySelectorAll(".contestant-item.active").forEach((item) => {
    item.classList.remove("active");
    item.querySelector(".contestant-header").setAttribute("aria-expanded", "false");
    item.querySelector(".contestant-body").replaceChildren();
  });
  syncUrl();
  emphasiseInGraph?.(selectedParticipationId);
  if (!row) return syncTimeline();

  // A search that would hide the chosen player is cleared, so the profile it opens is visible.
  if (!fold(row.name).includes(fold(contestantQuery.trim()))) {
    contestantQuery = "";
    document.getElementById("contestantSearch").value = "";
    applyContestantSearch();
  }
  const item = contestantItem(id);
  item.classList.add("active");
  item.querySelector(".contestant-header").setAttribute("aria-expanded", "true");
  fillOpenProfile();
  if (scroll) {
    // Focus stays on the map or table the user came from; the profile scrolls into view and is announced.
    item.scrollIntoView({ block: "start", behavior: reduceMotion.matches ? "auto" : "smooth" });
    liveStatus.textContent = row.name;
  }
  syncTimeline();
}

// The Timeline follows the open profile, and goes back to the whole cast when it closes.
function syncTimeline() {
  const open = currentContestants.find((c) => c.participation_id === selectedParticipationId);
  if (activeTab === "tab-timeline" && timelinePlayerSelect.value !== (open?.participation_id || "")) handleTabActivation(activeTab);
}

async function fillOpenProfile() {
  const id = selectedParticipationId;
  const row = currentContestants.find((c) => c.participation_id === id);
  const body = contestantItem(id)?.querySelector(".contestant-body");
  if (!row || !body) return;
  if (!profileCache.has(row.person_id)) body.innerHTML = `<div class="profile-empty">${tr("loadingProfile")}</div>`;
  const payload = await loadProfile(row.person_id);
  if (id !== selectedParticipationId || !body.isConnected) return; // another profile was opened meanwhile
  body.innerHTML = payload ? renderProfileDetails(payload, row) : `<div class="profile-empty">${tr("profileUnavailable")}</div>`;
}

profilePanel.addEventListener("click", (event) => {
  if (event.target.closest("[data-retry]")) refresh();
  if (event.target.closest("[data-open-timeline]")) {
    TIMELINE_BUTTON.click();
    if (window.matchMedia("(max-width: 1080px)").matches) tabNav.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
  }
  const header = event.target.closest(".contestant-header");
  if (!header) return;
  const id = header.parentElement.dataset.participationId;
  openContestant(id === selectedParticipationId ? null : id, { scroll: false });
});

// Votes and rankings name a person; someone who played twice opens at the season the view is showing.
function selectContestantByPerson(personId) {
  const inRound = activeTab === "tab-voting" ? selectedRoundKey?.split("|")[0] : null;
  const matches = currentContestants.filter((row) => row.person_id === personId);
  const match = matches.find((row) => row.season_id === inRound) || matches[0];
  if (match) openContestant(match.participation_id);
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
  clearFiltersBtn.hidden = !filtersAreSet();
  updateVoteSubtabs();
  if (everyCountry()) contestants.sort((a, b) => a.name.localeCompare(b.name, activeLocale));
  hideEmptyTabs(stats);
  if (filtersSummary) {
    filtersSummary.textContent = [countryFilter.selectedOptions[0]?.textContent, seasonFilter.value !== "all" && seasonFilter.selectedOptions[0]?.textContent, tr("contestantsFound").replace("{n}", contestants.length)]
      .filter(Boolean)
      .join(" · ");
  }
  // Announced to screen readers: the visible count re-renders inside the list, which is not reliably read out.
  if (liveStatus) liveStatus.textContent = tr("contestantsFound").replace("{n}", contestants.length);
  renderStats(stats);
  renderShowContext(context);
  const open = selectedParticipationId;
  renderContestantList(contestants);
  if (open) openContestant(open);
  syncUrl();
  handleTabActivation(activeTab);
}

// Each tab and the statistic it needs. A tab is shown only when that statistic says there is data for this
// selection; the map always shows.
const TAB_NEEDS = {
  "tab-leaderboard": "cities", "tab-voting": "votes", "tab-outcomes": "exits", "tab-graph": "votes_between",
  "tab-roles": "roles", "tab-diversity": "places", "tab-timeline": "exits"
};

function hideEmptyTabs(stats) {
  analyticsTabButtons.forEach((button) => {
    const need = TAB_NEEDS[button.dataset.tab];
    button.hidden = Boolean(need) && !stats[need];
    // Roles compares two groups, so it needs the role of at least half the cast.
    if (button.dataset.tab === "tab-roles" && stats.roles * 2 < stats.contestants) button.hidden = true;
  });
  if (document.querySelector(`[data-tab="${activeTab}"]`)?.hidden) showTab("tab-map");
  updateResponsiveTabs();
}

async function loadCountryScopedSeasons() {
  const country = countryFilter.value;
  const seasons = await jsonFetch(`/api/seasons?country=${encodeURIComponent(country)}`);
  if (country === countryFilter.value) fillSeasonFilter(seasons); // ignore a reply for a country no longer selected
}

// A new country, or a new language, renames every control and reloads the season list.
async function changeCountryOrLanguage() {
  applyCountryLanguageKit(countryFilter.value);
  fillCountryFilter();
  try {
    await loadCountryScopedSeasons();
  } catch (error) {
    console.error("Failed to load seasons:", error); // refresh() below shows the error to the user
  }
  syncUrl(true);
  await refresh();
}
countryFilter.addEventListener("change", () => {
  seasonFilter.value = "all"; // a season from the previous country
  forgetChoices();
  changeCountryOrLanguage();
});

languageModeToggle.addEventListener("change", () => {
  useCountryLanguageUi = languageModeToggle.checked;
  changeCountryOrLanguage();
});

[seasonFilter, roleFilter, outcomeFilter].forEach((el) => {
  el.addEventListener("change", () => {
    if (el === seasonFilter) forgetChoices();
    syncUrl(true);
    refresh();
  });
});

/* ==========================================================================
   Type-to-filter fields: a long <select> gets a text field that opens the full list and narrows it as
   you type. The select stays, hidden, as the value every view reads and writes.
   ========================================================================== */
const comboList = document.createElement("ul");
comboList.id = "comboList";
comboList.setAttribute("role", "listbox");
comboList.popover = "manual"; // the top layer, so no scrolling column cuts the list off
document.body.append(comboList);
let combo = null; // the open field: { input, select, sync, matches, active }

function typeahead(select) {
  const box = document.createElement("span");
  box.className = "combo";
  const input = document.createElement("input");
  input.id = `${select.id}Input`;
  Object.entries({ type: "text", role: "combobox", autocomplete: "off", spellcheck: "false", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": "comboList" })
    .forEach(([name, value]) => input.setAttribute(name, value));
  const labelText = select.closest("label")?.querySelector("span[id]");
  if (labelText) input.setAttribute("aria-labelledby", labelText.id);
  select.before(box);
  box.append(input, select);
  select.hidden = true;

  // The field shows the chosen option, however the select came by it.
  const sync = () => { if (combo?.input !== input) input.value = input.title = select.selectedOptions[0]?.textContent ?? ""; };
  const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(select, "value", {
    configurable: true,
    get() { return native.get.call(this); },
    set(value) { native.set.call(this, value); sync(); }
  });
  new MutationObserver(sync).observe(select, { childList: true });
  sync();

  const open = (query = "") => {
    if (combo?.input !== input) {
      combo = { input, select, sync };
      input.setAttribute("aria-expanded", "true");
      comboList.showPopover();
    }
    fillCombo(query);
  };
  input.addEventListener("focus", () => input.select());
  input.addEventListener("click", () => { if (combo) return; input.select(); open(); });
  input.addEventListener("input", () => open(input.value));
  input.addEventListener("blur", closeCombo);
  input.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[event.key];
    if (step) {
      event.preventDefault();
      if (!combo) open();
      else activateOption(combo.active + step);
    } else if (event.key === "Enter" && combo) {
      event.preventDefault();
      chooseOption(combo.active);
    } else if (event.key === "Escape" && combo) {
      event.preventDefault();
      closeCombo();
      input.select();
    }
  });
}

// Every word typed must appear, in any order. A country also answers to its English name.
function fillCombo(query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  combo.matches = [...combo.select.options].filter((option) => {
    const text = fold(`${option.textContent} ${option.dataset.search ?? ""}`);
    return words.every((word) => text.includes(word));
  });
  comboList.innerHTML = combo.matches.length
    ? combo.matches.map((option, i) => `<li role="option" id="combo-${i}" aria-selected="false"${option.selected ? ' class="current"' : ""}>${esc(option.textContent)}</li>`).join("")
    : `<li role="option" aria-disabled="true" aria-selected="false">${esc(tr("noOptionMatches").replace("{q}", query.trim()))}</li>`;
  placeCombo();
  activateOption(words.length ? 0 : combo.matches.findIndex((option) => option.selected));
}

function activateOption(index) {
  if (!combo.matches.length) {
    combo.input.removeAttribute("aria-activedescendant");
    return;
  }
  comboList.querySelector('[aria-selected="true"]')?.setAttribute("aria-selected", "false");
  combo.active = Math.max(0, Math.min(combo.matches.length - 1, index));
  const item = comboList.children[combo.active];
  item.setAttribute("aria-selected", "true");
  item.scrollIntoView({ block: "nearest" });
  combo.input.setAttribute("aria-activedescendant", item.id);
}

function chooseOption(index) {
  const { select, matches } = combo;
  const option = matches[index];
  if (!option) return;
  const changed = !option.selected;
  option.selected = true;
  closeCombo();
  if (changed) select.dispatchEvent(new Event("change", { bubbles: true }));
}

function closeCombo() {
  if (!combo) return;
  const { input, sync } = combo;
  combo = null;
  comboList.hidePopover();
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
  sync();
}

// Under the field, or above it when there is more room there; always inside the window.
function placeCombo() {
  if (!combo) return;
  const field = combo.input.getBoundingClientRect();
  const height = window.visualViewport?.height ?? window.innerHeight;
  const [above, below] = [field.top - 12, height - field.bottom - 12];
  const up = below < 220 && above > below;
  Object.assign(comboList.style, { minWidth: `${field.width}px`, maxHeight: `${Math.min(360, up ? above : below)}px` });
  const width = comboList.offsetWidth;
  const start = document.documentElement.dir === "rtl" ? field.right - width : field.left;
  comboList.style.left = `${Math.max(8, Math.min(document.documentElement.clientWidth - width - 8, start))}px`;
  comboList.style.top = up ? "auto" : `${field.bottom + 4}px`;
  comboList.style.bottom = up ? `${window.innerHeight - field.top + 4}px` : "auto";
}
window.addEventListener("scroll", placeCombo, { capture: true, passive: true });
window.addEventListener("resize", placeCombo);
comboList.addEventListener("mousedown", (event) => event.preventDefault()); // keeps focus in the field
comboList.addEventListener("click", (event) => {
  const item = event.target.closest("li");
  if (item && combo) chooseOption([...comboList.children].indexOf(item));
});
[countryFilter, seasonFilter, timelinePlayerSelect, graphSeasonSelect].forEach(typeahead);

// Redraw once the window stops resizing: each redraw rebuilds the map, re-fetches the
// leaderboard or restarts the graph simulation, which is too heavy to run per resize event.
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (combo) return; // a phone's keyboard opening: redrawing would take away the field being typed in
    // The voting view re-seats the round table for the new size.
    if (["tab-map", "tab-leaderboard", "tab-graph", "tab-voting"].includes(activeTab)) handleTabActivation(activeTab);
  }, 200);
});

(async function init() {
  try {
    const [countries, languageKitsPayload, geo] = await Promise.all([
      jsonFetch("/api/countries"),
      jsonFetch("/api/language-kits"),
      // Country shapes (Natural Earth, public domain, via the D3 Graph Gallery) ship with the app.
      jsonFetch("/data/world.geojson")
    ]);

    // Nobody comes from Antarctica, and it would take a fifth of the world map.
    worldGeoJson = { ...geo, features: geo.features.filter((feature) => feature.properties.name !== "Antarctica") };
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
    await applyUrl();
  } catch (error) {
    console.error("Failed to initialize app:", error);
    profilePanel.innerHTML = `<div class="profile-empty">${tr("appLoadError")}</div>`;
  }
})();
