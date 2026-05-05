// =================================================================
// Wealth & Education Explorer — D3 v7
// 7CCSMSDV individual project · May 2026
// =================================================================
//
// This file is intentionally written as a single readable script with
// section banners, so you can step through the structure section by
// section. It implements Design 1 from the report: three coordinated
// panels (choropleth, scatterplot, subnational dispersion strip) with
// brushing-and-linking driven by hover/click on any country.
//
// Inputs:
//   ../data/processed.json     produced by ../data_pipeline.py
//   countries-110m.json        from world-atlas (loaded from CDN)
//
// Code references explicitly acknowledged below where adapted:
//   - Map: based on standard d3 example "World map" using d3.geoNaturalEarth1
//     and topojson-client (Bostock, https://observablehq.com/@d3/world-map).
//   - Brushing-and-linking pattern: Heer & Shneiderman (2012),
//     Munzner (2014, ch. 14).
//
// =================================================================

// ---------- 1.  CONSTANTS & STATE -------------------------------------------

const CONTINENT_COLOR = {
  "Africa":       "#d4684f",
  "Asia/Pacific": "#f6c558",
  "America":      "#5b9bd5",
  "Europe":       "#6a4c93",
};

const INDICATOR_LABELS = {
  gov_exp_pct_gdp:           "Gov. spending (% GDP)",
  lit_rate_adult_pct:        "Adult literacy (%)",
  pri_comp_rate_pct:         "Primary completion (%)",
  pupil_teacher_primary:     "Pupil-teacher (primary)",
  pupil_teacher_secondary:   "Pupil-teacher (secondary)",
  school_enrol_primary_pct:  "Primary enrolment (%)",
  school_enrol_secondary_pct:"Secondary enrolment (%)",
  school_enrol_tertiary_pct: "Tertiary enrolment (%)",
};

// Mutable application state. Anytime any of these change, redraw().
const state = {
  year: 2014,
  indicator: "school_enrol_tertiary_pct",
  activeContinents: new Set(["Africa", "Asia/Pacific", "America", "Europe"]),
  hoveredIso: null,    // hover triggers transient highlight
  selectedIso: null,   // click locks the selection
};

// References populated after data load.
let DATA = null;          // processed.json
let COUNTRY_BY_NUM = {};  // numeric ISO 3166-1 -> our country record
let WORLD = null;         // GeoJSON FeatureCollection of countries

// SVG containers (set up later).
let mapSvg, scatterSvg, stripSvg;
const tooltip = d3.select("#tooltip");

// ---------- 2.  LOAD ---------------------------------------------------------

Promise.all([
  d3.json("../data/processed.json"),
  d3.json("../data/countries-110m.json"),     // bundled locally; see data/ folder
]).then(([processed, topology]) => {
  DATA = processed;

  // Index our country records by numeric ISO so we can join against TopoJSON.
  for (const [iso, c] of Object.entries(DATA.countries)) {
    if (c.iso_num) COUNTRY_BY_NUM[c.iso_num] = c;
  }
  WORLD = topojson.feature(topology, topology.objects.countries);

  // First-time setup of every panel and control.
  setupMap();
  setupScatter();
  setupStrip();
  setupControls();
  redraw();
}).catch(err => {
  console.error(err);
  d3.select("body").append("div").attr("class", "panel")
    .style("color", "crimson").style("padding", "12px")
    .text("Failed to load data — see browser console. Did you run data_pipeline.py and serve via WebStorm or `python -m http.server`?");
});

// ---------- 3.  PANEL A · CHOROPLETH WORLD MAP ------------------------------

function setupMap() {
  mapSvg = d3.select("#map");
  const { width, height } = mapSvg.node().getBoundingClientRect();
  mapSvg.attr("viewBox", `0 0 ${width} ${height}`);

  const projection = d3.geoNaturalEarth1()
    .fitSize([width, height], WORLD);
  const path = d3.geoPath(projection);

  // Static layer: graticule (subtle background grid lines).
  mapSvg.append("g")
    .attr("class", "graticule")
    .append("path")
    .datum(d3.geoGraticule10())
    .attr("d", path)
    .attr("fill", "none")
    .attr("stroke", "#e8e2d2")
    .attr("stroke-width", 0.5);

  // Country shapes — created once, fill updated by redraw().
  mapSvg.append("g")
    .attr("class", "countries")
    .selectAll("path")
    .data(WORLD.features)
    .join("path")
    .attr("class", "country-shape")
    .attr("d", path)
    .on("mousemove", (e, f) => onMapHover(e, f))
    .on("mouseleave", () => onMapHover(null, null))
    .on("click", (e, f) => onMapClick(f));

  // Colour legend (sequential viridis 0..100 IWI).
  const legendW = 160, legendH = 8;
  const lx = width - legendW - 10, ly = height - 24;
  const lgrad = mapSvg.append("defs").append("linearGradient")
    .attr("id", "iwi-gradient");
  d3.range(0, 1.01, 0.1).forEach(t => {
    lgrad.append("stop").attr("offset", `${t*100}%`).attr("stop-color", d3.interpolateViridis(t));
  });
  mapSvg.append("rect").attr("x", lx).attr("y", ly).attr("width", legendW).attr("height", legendH)
    .attr("fill", "url(#iwi-gradient)").attr("stroke", "#1d1d1d").attr("stroke-width", 0.5);
  mapSvg.append("text").attr("x", lx).attr("y", ly - 4)
    .attr("class", "axis-label").text("National IWI score");
  mapSvg.append("text").attr("x", lx).attr("y", ly + legendH + 11).text("0").attr("class", "axis").attr("font-size", 10);
  mapSvg.append("text").attr("x", lx + legendW).attr("y", ly + legendH + 11).attr("text-anchor", "end").text("100").attr("class", "axis").attr("font-size", 10);
}

function updateMap() {
  const colour = d3.scaleSequential(d3.interpolateViridis).domain([0, 100]);
  mapSvg.select("g.countries").selectAll("path.country-shape")
    .attr("fill", f => {
      const c = COUNTRY_BY_NUM[String(f.id).padStart(3, "0")] || COUNTRY_BY_NUM[f.id];
      const v = c?.years?.[state.year]?.iwi_national;
      return (v == null) ? "#efe7d3" : colour(v);
    })
    .classed("no-data", f => {
      const c = COUNTRY_BY_NUM[String(f.id).padStart(3, "0")] || COUNTRY_BY_NUM[f.id];
      return c?.years?.[state.year]?.iwi_national == null;
    })
    .classed("dimmed", f => {
      const c = COUNTRY_BY_NUM[String(f.id).padStart(3, "0")] || COUNTRY_BY_NUM[f.id];
      return c && !state.activeContinents.has(c.continent);
    })
    .classed("selected", f => {
      const c = COUNTRY_BY_NUM[String(f.id).padStart(3, "0")] || COUNTRY_BY_NUM[f.id];
      return c && (c.iso === state.selectedIso || c.iso === state.hoveredIso);
    });
}

function onMapHover(event, feature) {
  const c = feature ? (COUNTRY_BY_NUM[String(feature.id).padStart(3, "0")] || COUNTRY_BY_NUM[feature.id]) : null;
  state.hoveredIso = c?.iso || null;
  if (event && c) {
    const y = c.years?.[state.year];
    showTooltip(event, c, y);
  } else {
    hideTooltip();
  }
  redrawHighlights();
}

function onMapClick(feature) {
  const c = COUNTRY_BY_NUM[String(feature.id).padStart(3, "0")] || COUNTRY_BY_NUM[feature.id];
  if (!c) return;
  state.selectedIso = (state.selectedIso === c.iso) ? null : c.iso;
  redraw();
}

// ---------- 4.  PANEL B · SCATTERPLOT ---------------------------------------

const scatterMargin = { top: 14, right: 14, bottom: 38, left: 48 };
let xScale, yScale, rScale;

function setupScatter() {
  scatterSvg = d3.select("#scatter");
  const { width, height } = scatterSvg.node().getBoundingClientRect();
  scatterSvg.attr("viewBox", `0 0 ${width} ${height}`);

  const innerW = width  - scatterMargin.left - scatterMargin.right;
  const innerH = height - scatterMargin.top  - scatterMargin.bottom;

  scatterSvg.append("g")
    .attr("class", "scatter-inner")
    .attr("transform", `translate(${scatterMargin.left},${scatterMargin.top})`);

  xScale = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
  yScale = d3.scaleLinear().range([innerH, 0]);
  rScale = d3.scaleSqrt().range([3, 18]);

  const inner = scatterSvg.select(".scatter-inner");

  // Axis groups
  inner.append("g").attr("class", "axis x-axis").attr("transform", `translate(0,${innerH})`);
  inner.append("g").attr("class", "axis y-axis");
  inner.append("g").attr("class", "grid x-grid").attr("transform", `translate(0,${innerH})`);
  inner.append("g").attr("class", "grid y-grid");

  // Axis labels
  inner.append("text").attr("class", "axis-label x-label")
    .attr("x", innerW/2).attr("y", innerH + 30).attr("text-anchor", "middle")
    .text("National IWI score (0–100)");
  inner.append("text").attr("class", "axis-label y-label")
    .attr("transform", `translate(-36,${innerH/2}) rotate(-90)`)
    .attr("text-anchor", "middle");

  inner.append("g").attr("class", "bubbles");
}

function updateScatter() {
  const inner = scatterSvg.select(".scatter-inner");
  const innerH = +scatterSvg.attr("viewBox").split(" ")[3] - scatterMargin.top - scatterMargin.bottom;

  // Build the dataset for this frame: one record per country with valid IWI + indicator.
  const points = [];
  for (const c of Object.values(DATA.countries)) {
    const y = c.years?.[state.year];
    if (!y) continue;
    const iwi = y.iwi_national;
    const v = y.education?.[state.indicator];
    if (iwi == null || v == null) continue;
    points.push({
      iso: c.iso, name: c.name, continent: c.continent,
      iwi, indicator: v,
      n_regions: y.dispersion?.n_regions ?? c.regions_meta.length ?? 5,
    });
  }

  // Domains
  yScale.domain(d3.extent(points, d => d.indicator)).nice();
  rScale.domain(d3.extent(points, d => d.n_regions));

  inner.select(".x-axis").call(d3.axisBottom(xScale).ticks(6));
  inner.select(".y-axis").call(d3.axisLeft(yScale).ticks(6));
  inner.select(".x-grid").call(d3.axisBottom(xScale).ticks(6).tickSize(-innerH).tickFormat(""));
  inner.select(".y-grid").call(d3.axisLeft(yScale).ticks(6).tickSize(-xScale.range()[1]).tickFormat(""));
  inner.select(".y-label").text(INDICATOR_LABELS[state.indicator]);

  const bubbles = inner.select(".bubbles").selectAll("circle.bubble")
    .data(points, d => d.iso);

  bubbles.exit().remove();

  const enter = bubbles.enter().append("circle")
    .attr("class", "bubble")
    .on("mousemove", (e, d) => onBubbleHover(e, d))
    .on("mouseleave", () => onBubbleHover(null, null))
    .on("click", (_, d) => onBubbleClick(d));

  enter.merge(bubbles)
    .attr("cx", d => xScale(d.iwi))
    .attr("cy", d => yScale(d.indicator))
    .attr("r", d => rScale(d.n_regions))
    .attr("fill", d => CONTINENT_COLOR[d.continent] || "#999");
}

function onBubbleHover(event, d) {
  state.hoveredIso = d?.iso || null;
  if (event && d) {
    const c = DATA.countries[d.iso];
    showTooltip(event, c, c.years[state.year]);
  } else {
    hideTooltip();
  }
  redrawHighlights();
}

function onBubbleClick(d) {
  state.selectedIso = (state.selectedIso === d.iso) ? null : d.iso;
  redraw();
}

// ---------- 5.  PANEL C · SUBNATIONAL DISPERSION STRIP ----------------------

const stripMargin = { top: 14, right: 18, bottom: 32, left: 48 };
let stripX;

function setupStrip() {
  stripSvg = d3.select("#strip");
  const { width, height } = stripSvg.node().getBoundingClientRect();
  stripSvg.attr("viewBox", `0 0 ${width} ${height}`);

  const innerW = width  - stripMargin.left - stripMargin.right;
  const innerH = height - stripMargin.top  - stripMargin.bottom;

  stripSvg.append("g")
    .attr("class", "strip-inner")
    .attr("transform", `translate(${stripMargin.left},${stripMargin.top})`);

  stripX = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

  const inner = stripSvg.select(".strip-inner");
  inner.append("g").attr("class", "axis x-axis").attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(stripX).ticks(10));
  inner.append("text").attr("class", "axis-label")
    .attr("x", innerW/2).attr("y", innerH + 25).attr("text-anchor", "middle")
    .text("Regional IWI score within country (0–100)");
  inner.append("g").attr("class", "regions");
  inner.append("g").attr("class", "annotations");
}

function updateStrip() {
  const inner = stripSvg.select(".strip-inner");
  const innerH = +stripSvg.attr("viewBox").split(" ")[3] - stripMargin.top - stripMargin.bottom;
  const yLine = innerH * 0.55;

  // Choose what to display: the selected country if any, else the hovered, else nothing.
  const focusIso = state.selectedIso || state.hoveredIso;
  const focus = focusIso ? DATA.countries[focusIso] : null;
  const yearData = focus?.years?.[state.year];

  const annotations = inner.select(".annotations").selectAll("*").remove();
  inner.select(".regions").selectAll("*").remove();

  if (!focus || !yearData?.regions) {
    inner.select(".annotations").append("text")
      .attr("class", "axis-label").attr("x", stripX(50)).attr("y", yLine)
      .attr("text-anchor", "middle").attr("fill", "#999")
      .text(focus
        ? `No subnational IWI for ${focus.name} in ${state.year} — try another year.`
        : "Hover or click a country to see its regional wealth distribution.");
    return;
  }

  const regions = yearData.regions;
  const national = yearData.iwi_national;
  const continentColor = CONTINENT_COLOR[focus.continent] || "#999";

  // Region dots
  inner.select(".regions").selectAll("circle")
    .data(regions, r => r.code)
    .join("circle")
    .attr("class", "region-dot")
    .attr("cx", r => stripX(r.iwi))
    .attr("cy", yLine)
    .attr("r", 7)
    .attr("fill", continentColor)
    .on("mousemove", (e, r) => showTooltip(e, focus, yearData, r))
    .on("mouseleave", () => hideTooltip());

  // National mean tick
  if (national != null) {
    inner.select(".annotations").append("line").attr("class", "national-tick")
      .attr("x1", stripX(national)).attr("x2", stripX(national))
      .attr("y1", yLine - 22).attr("y2", yLine + 22);
    inner.select(".annotations").append("text")
      .attr("x", stripX(national)).attr("y", yLine - 26)
      .attr("text-anchor", "middle").attr("fill", "var(--accent)")
      .attr("font-size", 11).attr("font-weight", 600)
      .text(`National mean ${national.toFixed(1)}`);
  }

  // Range annotation
  const minR = d3.min(regions, r => r.iwi);
  const maxR = d3.max(regions, r => r.iwi);
  inner.select(".annotations").append("path")
    .attr("d", `M${stripX(minR)},${yLine+30} L${stripX(minR)},${yLine+34} L${stripX(maxR)},${yLine+34} L${stripX(maxR)},${yLine+30}`)
    .attr("fill", "none").attr("stroke", "#888").attr("stroke-width", 1);
  inner.select(".annotations").append("text")
    .attr("x", stripX((minR+maxR)/2)).attr("y", yLine + 47)
    .attr("text-anchor", "middle").attr("fill", "#666").attr("font-size", 11)
    .text(`Range: ${(maxR-minR).toFixed(1)} pts (${regions.length} regions)`);

  // Country title
  inner.select(".annotations").append("text")
    .attr("x", 0).attr("y", -2).attr("font-weight", 600).attr("font-size", 12)
    .text(`${focus.name} · ${focus.continent} · ${state.year}`);
}

// ---------- 6.  CONTROLS -----------------------------------------------------

function setupControls() {
  d3.select("#year-slider").on("input", function() {
    state.year = +this.value;
    d3.select("#year-label").text(state.year);
    redraw();
  });

  d3.select("#indicator-select").on("change", function() {
    state.indicator = this.value;
    d3.select("#indicator-label").text(INDICATOR_LABELS[state.indicator]);
    redraw();
  });

  d3.selectAll(".continent-toggle").on("change", function() {
    if (this.checked) state.activeContinents.add(this.value);
    else              state.activeContinents.delete(this.value);
    redraw();
  });

  d3.select("#clear-sel").on("click", () => { state.selectedIso = null; redraw(); });

  // Esc clears the lock.
  d3.select("body").on("keydown.escape", (e) => {
    if (e.key === "Escape") { state.selectedIso = null; redraw(); }
  });
}

// ---------- 7.  REDRAW & HIGHLIGHTING ---------------------------------------

function redraw() {
  updateMap();
  updateScatter();
  updateStrip();
  redrawHighlights();
  updateSelectionPanel();
}

// Lighter pass: just re-style without recomputing layouts. Called on hover.
function redrawHighlights() {
  const focusIso = state.selectedIso || state.hoveredIso;

  d3.selectAll("path.country-shape").classed("selected", function(f) {
    const c = COUNTRY_BY_NUM[String(f.id).padStart(3, "0")] || COUNTRY_BY_NUM[f.id];
    return c && c.iso === focusIso;
  });

  d3.selectAll("circle.bubble")
    .classed("selected", d => d.iso === focusIso)
    // Dim only when there's a *locked* selection or a continent filter — not
    // on transient hover, so the chart stays legible during exploration.
    .classed("dimmed",   d =>
      (state.selectedIso && d.iso !== state.selectedIso) ||
      !state.activeContinents.has(d.continent)
    );

  // The strip plot redraws its dots when focusIso changes (not just style).
  updateStrip();
}

function updateSelectionPanel() {
  const iso = state.selectedIso;
  if (!iso) {
    d3.select("#sel-empty").style("display", "block");
    d3.select("#sel-detail").attr("hidden", true);
    return;
  }
  const c = DATA.countries[iso];
  const y = c.years?.[state.year];
  d3.select("#sel-empty").style("display", "none");
  d3.select("#sel-detail").attr("hidden", null);
  d3.select(".sel-name").text(c.name);
  d3.select(".sel-continent").text(`${c.continent} · ISO ${iso}`);
  const stats = [];
  if (y?.iwi_national != null)
    stats.push(["National IWI", y.iwi_national.toFixed(1)]);
  if (y?.dispersion)
    stats.push([`Subnational regions`, `${y.dispersion.n_regions} (range ${y.dispersion.range.toFixed(1)})`]);
  for (const [k, label] of Object.entries(INDICATOR_LABELS)) {
    if (y?.education?.[k] != null) stats.push([label, y.education[k].toFixed(1)]);
  }
  const ul = d3.select(".sel-stats").selectAll("li").data(stats).join("li");
  ul.html(d => `<b>${d[0]}</b> ${d[1]}`);
}

// ---------- 8.  TOOLTIP HELPERS ---------------------------------------------

function showTooltip(event, country, yearData, region) {
  const html = [];
  html.push(`<strong>${country.name}${region ? ` · ${region.name}` : ""}</strong>`);
  html.push("<dl>");
  if (region) {
    html.push(`<dt>Region IWI</dt><dd>${region.iwi.toFixed(1)}</dd>`);
  }
  if (yearData?.iwi_national != null) {
    html.push(`<dt>National IWI</dt><dd>${yearData.iwi_national.toFixed(1)}</dd>`);
  }
  if (yearData?.dispersion) {
    html.push(`<dt>Regions</dt><dd>${yearData.dispersion.n_regions} (range ${yearData.dispersion.range.toFixed(1)})</dd>`);
  }
  if (yearData?.education?.[state.indicator] != null) {
    html.push(`<dt>${INDICATOR_LABELS[state.indicator]}</dt><dd>${yearData.education[state.indicator].toFixed(1)}</dd>`);
  }
  html.push("</dl>");

  tooltip.html(html.join(""))
    .style("left", `${event.clientX + 12}px`)
    .style("top",  `${event.clientY + 12}px`)
    .classed("visible", true);
}
function hideTooltip() {
  tooltip.classed("visible", false);
}
