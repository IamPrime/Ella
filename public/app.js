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
const languageKitBadge = document.getElementById("languageKitBadge");
const languageModeToggle = document.getElementById("languageModeToggle");
const analyticsMenuBtn = document.getElementById("analyticsMenuBtn");
const analyticsMenu = document.getElementById("analyticsMenu");
const tabNav = document.querySelector(".tab-nav");
const analyticsMenuHost = analyticsMenuBtn?.closest(".analytics-menu");

const COUNTRY_NAME_LOOKUP = {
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
  svg.transition().duration(180).call(zoomBehavior.scaleBy, 1.4);
});

zoomOutBtn.addEventListener("click", () => {
  svg.transition().duration(180).call(zoomBehavior.scaleBy, 0.7);
});

zoomResetBtn.addEventListener("click", () => {
  svg.transition().duration(220).call(zoomBehavior.transform, d3.zoomIdentity);
});

/* Social Graph pan/zoom (re-bound each render since the graph SVG is rebuilt) */
let graphZoomBehavior = null;
let graphSvgSelection = null;

graphZoomInBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(180).call(graphZoomBehavior.scaleBy, 1.4);
});

graphZoomOutBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(180).call(graphZoomBehavior.scaleBy, 0.7);
});

graphZoomResetBtn.addEventListener("click", () => {
  if (!graphSvgSelection || !graphZoomBehavior) return;
  graphSvgSelection.transition().duration(220).call(graphZoomBehavior.transform, d3.zoomIdentity);
});

/* Tab Switching */
const tabButtons = document.querySelectorAll(".tab-btn, .analytics-menu-list button");
const analyticsTabButtons = [...tabButtons].filter((button) => button.dataset.tab);
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetTab = btn.dataset.tab;
    if (!targetTab) return;
    if (activeTab === targetTab) return;

    tabButtons.forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((panel) => panel.classList.remove("active"));

    btn.classList.add("active");
    const activePanel = document.getElementById(targetTab);
    if (activePanel) activePanel.classList.add("active");

    activeTab = targetTab;
    if (analyticsMenu) analyticsMenu.hidden = true;
    if (analyticsMenuBtn) analyticsMenuBtn.setAttribute("aria-expanded", "false");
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

analyticsMenuBtn?.addEventListener("click", () => {
  const open = analyticsMenu.hidden;
  analyticsMenu.hidden = !open;
  analyticsMenuBtn.setAttribute("aria-expanded", String(open));
});

function updateResponsiveTabs() {
  if (!tabNav || !analyticsMenu || !analyticsMenuHost || !analyticsMenuBtn) return;

  analyticsTabButtons.forEach((button) => tabNav.insertBefore(button, analyticsMenuHost));
  analyticsMenu.replaceChildren();
  analyticsMenuHost.hidden = false;

  const gap = Number.parseFloat(getComputedStyle(tabNav).gap) || 0;
  const availableWidth = tabNav.clientWidth;
  const tabWidth = (buttons) => buttons.reduce((width, button) => width + button.offsetWidth, 0) + Math.max(0, buttons.length - 1) * gap;
  const allFit = tabWidth(analyticsTabButtons) <= availableWidth;

  if (allFit) {
    analyticsMenuHost.hidden = true;
    analyticsMenu.hidden = true;
    analyticsMenuBtn.setAttribute("aria-expanded", "false");
    return;
  }

  const visibleTabs = [];
  for (const button of analyticsTabButtons) {
    const candidateTabs = [...visibleTabs, button];
    const itemCount = candidateTabs.length + 1;
    if (tabWidth(candidateTabs) + analyticsMenuBtn.offsetWidth + itemCount * gap > availableWidth && visibleTabs.length) break;
    visibleTabs.push(button);
  }

  analyticsTabButtons.slice(visibleTabs.length).forEach((button) => analyticsMenu.appendChild(button));
  analyticsMenu.hidden = true;
  analyticsMenuBtn.setAttribute("aria-expanded", "false");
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

function roleColor(role) {
  if (role === "traitor") return "#be123c";
  if (role === "faithful") return "#0f766e";
  return "#334155";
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
  update("subSummaryBtn", tr("subSummary"));
  update("subAccuracyBtn", tr("subAccuracy"));
  update("subVoteLogBtn", tr("subVoteLog"));
  update("languageModeEnglishText", tr("modeEnglish"));
  update("languageModeCountryText", tr("modeCountry"));
  requestAnimationFrame(updateResponsiveTabs);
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

  applyStaticTranslations();

  if (languageKitBadge) {
    const kitText = kit.languages.join(", ");
    const mode = useCountryLanguageUi ? tr("modeCountry") : tr("modeEnglish");
    languageKitBadge.textContent = `${tr("languageModeLabel")}: ${mode} | ${tr("kitLabel")}: ${kitText} | ${tr("localeLabel")}: ${activeLocale}`;
  }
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
      option.textContent = `${season.franchise_name} - Season ${season.season_number}`;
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
    <div><strong>${tr("host")}:</strong> ${hosts}</div>
    <div><strong>${tr("location")}:</strong> ${venues}</div>
  `;
}

// "Ghent, , Belgium" / "India, null, India" -> "Ghent, Belgium" / "India"
function placeLabel(...parts) {
  return [...new Set(parts.filter((part) => part && part !== "null"))].join(", ") || tr("unknown");
}

function tooltipHtml(point) {
  return [
    `<strong>${point.name}</strong>`,
    `${point.franchise_name || ""} S${point.season_number || ""} | <span style="text-transform:capitalize">${point.final_role ? tr(point.final_role) : ""}</span>`,
    placeLabel(point.city, point.region),
    `${tr("outcome")}: ${tr(point.exit_type || "active")}`
  ].join("<br />");
}

function showTooltip(event, htmlContent) {
  tooltip.hidden = false;
  tooltip.innerHTML = htmlContent;
  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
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
  const { width, height } = dimensions(mapRoot);
  svg.attr("viewBox", `0 0 ${width} ${height}`);

  const projection = d3.geoMercator();
  const pathGenerator = d3.geoPath(projection);

  const activeCountry = countryFilter.value;
  const countryFeature = featureForCountry(countryFilter.value);
  const usePointFitForCountry = activeCountry === "United Kingdom" && mapContestants.length > 1;

  if (usePointFitForCountry) {
    projection.fitExtent([[128, 128], [width - 128, height - 128]], pointFeatureCollection(mapContestants));
  } else if (countryFeature) {
    projection.fitExtent([[64, 64], [width - 64, height - 64]], countryFeature);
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
    .attr("fill", "#dff5ff");

  mapLayer
    .selectAll("path.country")
    .data(worldGeoJson.features)
    .join("path")
    .attr("class", "country")
    .attr("d", pathGenerator)
    .attr("fill", (feature) => {
      if (isCountrySelectedFeature(feature, activeCountry, countryFeature)) {
        return "#d0f5e8";
      }
      return "#f8fbff";
    })
    .attr("stroke", "#97a6b5")
    .attr("stroke-width", (feature) => {
      if (isCountrySelectedFeature(feature, activeCountry, countryFeature)) {
        return 1.8;
      }
      return 0.6;
    });

  mapContestants.forEach((point) => {
    const projected = projection([point.longitude, point.latitude]);
    if (!projected) return;

    const [x, y] = projected;

    pointsLayer
      .append("circle")
      .attr("class", "contestant-point")
      .attr("cx", x)
      .attr("cy", y)
      .attr("r", 7)
      .attr("fill", roleColor(point.final_role))
      .attr("fill-opacity", 0.9)
      .attr("stroke", point.winner ? "#f59e0b" : "#ffffff")
      .attr("stroke-width", point.winner ? 3 : 1.4)
      .style("cursor", "pointer")
      .on("mousemove", (event) => showTooltip(event, tooltipHtml(point)))
      .on("mouseleave", hideTooltip)
      .on("click", () => selectContestantByPerson(point.person_id));

    labelsLayer
      .append("text")
      .attr("x", x + 10)
      .attr("y", y - 9)
      .attr("font-size", 10)
      .attr("fill", "#1f2937")
      .text(point.city);
  });
}

/* ==========================================================================
   TAB 2: City Leaderboard (Bar Chart & Table)
   ========================================================================== */
async function loadAndRenderLeaderboard() {
  const chartBox = document.getElementById("leaderboardChart");
  const tableBox = document.getElementById("leaderboardTable");
  chartBox.innerHTML = "<div class='profile-empty'>Loading city rankings...</div>";

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/leaderboard?${query}`);

    if (!data.length) {
      chartBox.innerHTML = "<div class='profile-empty'>No city data available for this filter.</div>";
      tableBox.innerHTML = "";
      return;
    }

    // Render D3 Bar Chart
    chartBox.innerHTML = "";
    const width = chartBox.clientWidth || 550;
    const height = Math.max(data.length * 30 + 20, chartBox.clientHeight - 30); // fill the panel, scroll if longer

    const svgBar = d3
      .select("#leaderboardChart")
      .append("svg")
      .attr("width", width)
      .attr("height", height);

    const maxCount = d3.max(data, (d) => d.total_contestants) || 1;
    const x = d3.scaleLinear().domain([0, maxCount]).range([120, width - 40]);
    const y = d3.scaleBand().domain(data.map((d) => d.city)).range([10, height - 10]).padding(0.25);

    // Bars
    svgBar
      .selectAll("rect.bar")
      .data(data)
      .join("rect")
      .attr("class", "bar")
      .attr("x", 120)
      .attr("y", (d) => y(d.city))
      .attr("width", (d) => Math.max(4, x(d.total_contestants) - 120))
      .attr("height", y.bandwidth())
      .attr("fill", "var(--accent)")
      .attr("rx", 4);

    // City Labels
    svgBar
      .selectAll("text.label")
      .data(data)
      .join("text")
      .attr("class", "label")
      .attr("x", 110)
      .attr("y", (d) => y(d.city) + y.bandwidth() / 2 + 4)
      .attr("text-anchor", "end")
      .attr("font-size", "11px")
      .attr("font-weight", "600")
      .attr("fill", "#334155")
      .text((d) => d.city);

    // Value Labels
    svgBar
      .selectAll("text.value")
      .data(data)
      .join("text")
      .attr("class", "value")
      .attr("x", (d) => x(d.total_contestants) + 6)
      .attr("y", (d) => y(d.city) + y.bandwidth() / 2 + 4)
      .attr("font-size", "11px")
      .attr("font-weight", "700")
      .attr("fill", "var(--accent)")
      .text((d) => d.total_contestants);

    // Render Table
    tableBox.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>City</th>
            <th>Country</th>
            <th>Total</th>
            <th>Faithfuls</th>
            <th>Traitors</th>
            <th>Winners</th>
          </tr>
        </thead>
        <tbody>
          ${data
            .map(
              (item, i) => `
            <tr>
              <td><span class="rank-badge">${i + 1}</span></td>
              <td><strong>${item.city}</strong></td>
              <td>${item.country}</td>
              <td><strong>${item.total_contestants}</strong></td>
              <td><span class="role-pill faithful">${item.faithfuls_count}</span></td>
              <td><span class="role-pill traitor">${item.traitors_count}</span></td>
              <td><span class="role-pill winner">${item.winners_count}</span></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error("Failed to load leaderboard:", err);
    chartBox.innerHTML = "<div class='profile-empty'>Unable to load the leaderboard right now. Please try again later.</div>";
    tableBox.innerHTML = "";
  }
}

/* ==========================================================================
   TAB 3: Voting Analytics & Sabermetrics
   ========================================================================== */
async function loadAndRenderVotingAnalytics() {
  const summaryBox = document.getElementById("votingSummaryMetrics");
  const tableBox = document.getElementById("votingTableContainer");
  const logBox = document.getElementById("rawVoteLogContainer");

  summaryBox.innerHTML = "<div class='profile-empty'>Computing voting metrics...</div>";

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/voting-analytics?${query}`);
    const { summary, contestants, raw_votes } = data;

    summaryBox.innerHTML = `
      <div class="metric-card">
        <div class="metric-num">${summary.total_votes_cast}</div>
        <div class="metric-label">Total Votes Cast</div>
      </div>
      <div class="metric-card">
        <div class="metric-num">${summary.traitor_detection_accuracy}%</div>
        <div class="metric-label">Traitor Accuracy</div>
      </div>
      <div class="metric-card">
        <div class="metric-num red">${summary.false_accusation_rate}%</div>
        <div class="metric-label">False Accusations</div>
      </div>
      <div class="metric-card">
        <div class="metric-num">${summary.total_contestants}</div>
        <div class="metric-label">Active Players</div>
      </div>
    `;

    tableBox.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Contestant</th>
            <th>Role</th>
            <th>Season</th>
            <th>Votes Cast</th>
            <th>Traitor Hits</th>
            <th>False Accusations</th>
            <th>Votes Received</th>
            <th>Majority %</th>
            <th>Accuracy %</th>
          </tr>
        </thead>
        <tbody>
          ${contestants
            .map(
              (c) => `
            <tr>
              <td><a href="javascript:void(0)" onclick="selectContestantByPerson('${c.person_id}')"><strong>${c.name}</strong></a></td>
              <td><span class="role-pill ${c.final_role || "unknown"}">${c.final_role || "unknown"}</span></td>
              <td>${c.season_title}</td>
              <td>${c.votes_cast}</td>
              <td>${c.correct_traitor_votes}</td>
              <td>${c.votes_on_faithfuls}</td>
              <td>${c.votes_received}</td>
              <td><strong>${c.majority_alignment_rate}%</strong></td>
              <td><strong>${c.accuracy_rate}%</strong></td>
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
            <th>Episode</th>
            <th>Voter</th>
            <th>Voter Role</th>
            <th>Target Accused</th>
            <th>Target Role</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          ${raw_votes
            .map(
              (v) => `
            <tr>
              <td>Ep ${v.episode}</td>
              <td><strong>${v.voter_name}</strong></td>
              <td><span class="role-pill ${v.voter_role}">${v.voter_role}</span></td>
              <td><strong>${v.target_name}</strong></td>
              <td><span class="role-pill ${v.target_role}">${v.target_role}</span></td>
              <td>${v.vote_type}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error("Failed to load voting analytics:", err);
    summaryBox.innerHTML = "<div class='profile-empty'>Unable to load voting analytics right now. Please try again later.</div>";
  }
}

/* ===========================================================================
   TAB 4: Outcome Funnel
   =========================================================================== */
async function loadAndRenderOutcomeFunnel() {
  const root = document.getElementById("outcomeFunnelRoot");
  root.innerHTML = "<div class='profile-empty'>Loading outcome funnel...</div>";

  try {
    const funnel = await jsonFetch(`/api/outcome-funnel?${buildQueryString()}`);
    if (!funnel.total) {
      root.innerHTML = "<div class='profile-empty'>No contestants match the current filters.</div>";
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
    root.innerHTML = "<div class='profile-empty'>Unable to load the outcome funnel right now. Please try again later.</div>";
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
  root.innerHTML = "<div class='profile-empty'>Loading analytics...</div>";

  try {
    const data = await jsonFetch(`/api/advanced-analytics?${buildQueryString()}`);
    const bar = (label, value, max, type, suffix = "") => `
      <div class="analytics-bar-line"><span>${label}</span><div class="analytics-bar-track"><div class="analytics-bar ${type}" style="width: ${max ? Math.round((value / max) * 100) : 0}%"></div></div><strong>${value}${suffix}</strong></div>`;
    const section = (label, bars) => `<section class="analytics-chart-row"><div class="analytics-chart-label">${label}</div><div class="analytics-bars">${bars}</div></section>`;
    const empty = "<div class='profile-empty'>No data matches the current filters.</div>";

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
    root.innerHTML = "<div class='profile-empty'>Unable to load analytics right now. Please try again later.</div>";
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
    opt.textContent = `${c.name} (${c.franchise_name || ""} S${c.season_number || ""} - ${c.final_role || ""})`;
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
    container.innerHTML = "<div class='profile-empty'>No contestants available for this selection.</div>";
    return;
  }

  container.innerHTML = "<div class='profile-empty'>Loading player timeline...</div>";

  try {
    const data = await jsonFetch(`/api/people/${personId}/timeline`);
    const { person, timeline } = data;

    if (!timeline.length) {
      container.innerHTML = `<div class='profile-empty'>No detailed events recorded for ${person.name}.</div>`;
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
            Ep ${item.episode}
            <span>Event</span>
          </div>
          <div class="timeline-content">
            <span class="timeline-tag ${tagClass}">${item.type.replace(/_/g, " ")}</span>
            <div class="timeline-title">${item.title}</div>
          </div>
        </div>
      `;
      })
      .join("");
  } catch (err) {
    console.error("Failed to load timeline:", err);
    container.innerHTML = "<div class='profile-empty'>Unable to load the timeline right now. Please try again later.</div>";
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
  root.innerHTML = "<div class='profile-empty'>Generating voting network graph...</div>";

  try {
    const query = buildQueryString();
    const data = await jsonFetch(`/api/voting-graph?${query}`);
    const { nodes = [], links = [] } = data;

    if (!nodes.length) {
      root.innerHTML = "<div class='profile-empty'>No contestants available for this selection.</div>";
      return;
    }

    root.innerHTML = "";
    const { width, height } = dimensions(root);

    const svgGraph = d3
      .select("#graphRoot")
      .append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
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
      .attr("fill", "#94a3b8");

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
      .attr("stroke", "#94a3b8")
      .attr("stroke-opacity", 0.6)
      .attr("stroke-width", (d) => Math.min(6, 1.5 + (d.value || 1) * 0.8))
      .attr("marker-end", "url(#arrowhead)");

    const node = graphLayer
      .append("g")
      .selectAll("g")
      .data(cleanNodes)
      .join("g")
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
      .attr("stroke", (d) => (d.winner ? "#f59e0b" : "#ffffff"))
      .attr("stroke-width", (d) => (d.winner ? 3.5 : 1.5));

    node
      .append("text")
      .attr("y", 26)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("fill", "#1e293b")
      .text((d) => d.name);

    node
      .on("mousemove", (event, d) => {
        showTooltip(
          event,
          `<strong>${d.name}</strong><br/>${d.season_title}<br/>Role: <span style="text-transform:capitalize">${d.role}</span>`
        );
      })
      .on("mouseleave", hideTooltip)
      .on("click", (event, d) => {
        selectContestantByPerson(d.person_id);
      });

    graphSimulation.on("tick", () => {
      link
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });
  } catch (err) {
    console.error("Failed to load social graph:", err);
    root.innerHTML = "<div class='profile-empty'>Unable to load the social graph right now. Please try again later.</div>";
  }
}

/* ==========================================================================
   Profile Accordion & List Management
   ========================================================================== */
function profileSummary(row) {
  const role = `${tr(row.starting_role || "unknown")} -> ${tr(row.final_role || "unknown")}`;
  const outcome = tr(row.exit_type || "unknown");
  return `${row.franchise_name} S${row.season_number} | ${role} | ${outcome}`;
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
          <div><strong>${tr("season")}:</strong> ${part.season_title}</div>
          <div><strong>${tr("country")}:</strong> ${part.country || tr("unknown")}</div>
          <div><strong>${tr("startRole")}:</strong> ${tr(part.starting_role || "unknown")}</div>
          <div><strong>${tr("finalRole")}:</strong> ${tr(part.final_role || "unknown")}</div>
          ${part.starting_episode != null
            ? `<div><strong>${tr("episodes")}:</strong> ${part.starting_episode}–${part.exit_episode ?? "?"}</div>`
            : `<div><strong>${tr("exitEpisode")}:</strong> ${part.exit_episode ?? tr("unknown")}</div>`}
          <div><strong>${tr("placement")}:</strong> ${part.placement ?? tr("unknown")}</div>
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
          <div><strong>${tr("locationType")}:</strong> ${locationRow.location_type === "based_in" ? tr("basedIn") : humanizeLocationType(locationRow.location_type)}</div>
          <div><strong>${tr("location")}:</strong> ${location ? placeLabel(location.city, location.region, location.country) : tr("unknown")}</div>
          <div><strong>${tr("coordinates")}:</strong> ${location ? `${location.latitude}, ${location.longitude}` : tr("unknown")}</div>
          <div><strong>${tr("primary")}:</strong> ${tr(locationRow.is_primary ? "yes" : "no")}</div>
          ${showSources ? `<div><strong>${tr("source")}:</strong> ${source ? `<a href="${source.url}" target="_blank" rel="noreferrer">${source.title || source.url}</a>` : tr("unknown")}</div>` : ""}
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
              <div><strong>${tr("entity")}:</strong> ${claim.entity_type}</div>
              <div><strong>${tr("field")}:</strong> ${claim.field}</div>
              <div><strong>${tr("value")}:</strong> ${claim.value}</div>
              <div><strong>${tr("confidence")}:</strong> ${claim.confidence ?? "n/a"}</div>
              <div><strong>${tr("source")}:</strong> ${claim.source ? `<a href="${claim.source.url}" target="_blank" rel="noreferrer">${claim.source.title || claim.source.url}</a>` : tr("unknown")}</div>
            </div>
          `;
        })
        .join("")
    : `<p class="profile-empty">${tr("noClaims")}</p>`;

  return `
    <div class="profile-head">
      <p class="profile-name">${person.name}</p>
      <p class="profile-sub">${person.occupation || tr("unknownOccupation")}</p>
      <p class="profile-sub">${placeLabel(activeContestant.city, activeContestant.region, activeContestant.country)}</p>
    </div>
    <div class="row"><strong>${tr("season")}:</strong> ${activeContestant.franchise_name || ""} S${activeContestant.season_number || ""}</div>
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
    profilePanel.innerHTML = "<div class=\"profile-empty\">No contestant profile available for the current filters.</div>";
    return;
  }

  if (selectedParticipationId && !currentContestants.some((row) => row.participation_id === selectedParticipationId)) {
    selectedParticipationId = null;
  }

  const itemsHtml = currentContestants
    .map((row) => {
      const isActive = row.participation_id === selectedParticipationId;
      return `
        <div class="contestant-item ${isActive ? "active" : ""}" data-participation-id="${row.participation_id}">
          <button class="contestant-header" data-participation-id="${row.participation_id}" type="button" aria-expanded="${isActive ? "true" : "false"}">
            <span class="contestant-title">${row.name}</span>
            <span class="contestant-summary">${profileSummary(row)}</span>
          </button>
          <div class="contestant-body" data-detail-id="${row.participation_id}">${isActive ? `<div class="profile-empty">${tr("loadingProfile")}</div>` : ""}</div>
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
    <div class="contestant-list">${itemsHtml}</div>
  `;

  const toggle = document.getElementById("sourcesToggle");
  if (toggle) {
    toggle.addEventListener("change", (event) => {
      showSources = event.target.checked;
      renderContestantList(currentContestants);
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
      renderContestantList(currentContestants);
      hydrateActiveContestant();
    });
  });
}

async function hydrateActiveContestant() {
  if (!selectedParticipationId) return;

  const activeContestant = currentContestants.find((row) => row.participation_id === selectedParticipationId);
  if (!activeContestant) return;

  const detailNode = profilePanel.querySelector(`[data-detail-id="${selectedParticipationId}"]`);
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

  if (activeTab === "tab-timeline") {
    timelinePlayerSelect.value = personId;
    loadAndRenderTimeline();
  }
}

async function refresh() {
  const query = buildQueryString();
  const [contestants, stats, context] = await Promise.all([
    jsonFetch(`/api/contestants?${query}`),
    jsonFetch(`/api/statistics?${query}`),
    jsonFetch(`/api/filter-context?${query}`)
  ]);

  currentContestants = contestants;
  renderStats(stats);
  renderShowContext(context);
  renderContestantList(contestants);
  await hydrateActiveContestant();
  handleTabActivation(activeTab);
}

async function loadCountryScopedSeasons() {
  const seasons = await jsonFetch(`/api/seasons?country=${encodeURIComponent(countryFilter.value)}`);
  fillSeasonFilter(seasons);
}

countryFilter.addEventListener("change", async () => {
  applyCountryLanguageKit(countryFilter.value);
  await loadCountryScopedSeasons();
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

window.addEventListener("resize", () => {
  if (activeTab === "tab-map") renderMap(currentContestants);
  if (activeTab === "tab-leaderboard") loadAndRenderLeaderboard();
  if (activeTab === "tab-graph") loadAndRenderSocialGraph();
});

(async function init() {
  try {
    const [countries, languageKitsPayload, geo] = await Promise.all([
      jsonFetch("/api/countries"),
      jsonFetch("/api/language-kits"),
      jsonFetch("https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson")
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
    profilePanel.innerHTML = "<div class=\"profile-empty\">Unable to load data right now. Please refresh the page or try again later.</div>";
  }
})();
