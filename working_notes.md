# 7CCSMSDV Working Notes — Wealth & Education Track

Track 2: Global Wealth. Q1 fixed by module:
> *Analyse the relation between wealth and education. Are there detectable trends?*

These notes are scaffolding for the VGTC report — facts, framings, and stats to draw on. Re-write into the report's two-column format in your own words; do not copy these paragraphs verbatim.

---

## Part 1.a — Research questions

**Q1 (provided).** Analyse the relation between wealth and education. Are there detectable trends?

**Q2 (proposed).** To what extent does within-country wealth inequality — measured as the dispersion of subnational International Wealth Index (IWI) scores — relate to national education outcomes such as primary completion and tertiary enrolment? Do more wealth-equal countries achieve systematically better education indicators at the same level of average wealth?

**Q3 (proposed).** How has the wealth–education relationship evolved between 1999 and 2023, and have countries with high subnational wealth dispersion converged on, or diverged from, the trajectories of more wealth-equal countries over this period?

**Rationale.** Most studies treat each country as a single point on a wealth-vs-education plot. The GDL IWI dataset offers an unusual asset: subnational rows, with a median of 9 regions per country and a median within-country range of 26.2 IWI points (≈ a third of the entire 0–100 scale). Q2 turns inequality itself into a variable, raising a question with direct policy relevance. Q3 then layers the temporal dimension on top of Q2, asking whether the wealth–education relationship is universal or contingent on within-country distribution.

---

## Part 1.b — Dataset appropriateness

**Wealth:** GDL Mean International Wealth Index, 1992–2023, 133 countries, 132 national rows + 1,494 subnational rows across Africa (651), Asia/Pacific (564), America (337), and Europe (74). IWI is a 0–100 asset-based index built from household survey responses on durable goods, dwelling quality, and access to services. It is comparable across place and time, which is critical for cross-country and cross-decade analysis. Crucially, IWI is *not* GDP — it tracks household asset accumulation rather than national economic output, making it a more direct proxy for the resources a family can invest in education.

**Education:** World Education Dataset (Kaggle, Bushra Qurban; underlying indicators from World Bank / UNESCO Institute for Statistics), 1999–2023, 256 countries, 8 indicators. Indicator-level non-null counts in the wealth-education join (2,255 country-year rows, 130 countries) are:

| Indicator | Non-null in join | % |
| --- | --- | --- |
| `school_enrol_primary_pct` | 1,997 | 89% |
| `gov_exp_pct_gdp` | 1,681 | 75% |
| `pri_comp_rate_pct` | 1,621 | 72% |
| `school_enrol_secondary_pct` | 1,612 | 71% |
| `school_enrol_tertiary_pct` | 1,558 | 69% |
| `pupil_teacher_primary` | 1,441 | 64% |
| `pupil_teacher_secondary` | 969 | 43% |
| `lit_rate_adult_pct` | 586 | 26% |

**For Q1**, the densest combination is `school_enrol_primary_pct` and `pri_comp_rate_pct` against IWI; `school_enrol_tertiary_pct` adds a strong second axis (tertiary uptake correlates more steeply with wealth than primary, which is near-saturated in many countries).

**For Q2**, we compute within-country wealth dispersion from the 1,494 subnational rows. Median dispersion is 26.2 IWI points (range) and 8.4 (std). This per-country dispersion is then joined against the national education indicators above.

**For Q3**, year coverage is densest 2008–2017 (50–65 countries with all primary, completion, and tertiary indicators populated) — this is the natural sweet-spot window for visualisation. Coverage tails off after 2018 because of survey-cycle lags in IWI. Adult literacy is too sparse for time-series use (26%) and is excluded.

**Limitations to acknowledge.** (i) IWI excludes high-income countries that GDL does not track; the report should note that conclusions apply to developing and middle-income contexts. (ii) Education indicators are national only — no subnational education data is available in this source, so we cannot answer "do *poorer regions* within a country have worse education?" directly; we can only ask "does the *spread* of regional wealth predict *national* education outcomes?". (iii) The Kaggle compilation of education data should be cited alongside the underlying World Bank/UNESCO sources.

---

## Part 1.c — Dataset relationships

**Join.** ISO 3166-1 alpha-3 country codes (`ISO_Code` ↔ `country_code`) and `year`. 132 of 133 wealth-dataset countries appear in education; education has 124 extra countries (high-income economies absent from IWI). The intersection — ~130 country-years per year at peak — is the operating set.

**Conceptual relation.** Wealth and education are bidirectionally entangled. Asset-based wealth proxies the household resources available to invest in schooling; education, in turn, is a long-run determinant of earning capacity and asset accumulation. The relationship is therefore non-causal in any single-direction sense, and the visualisation should be deliberately agnostic about causation, presenting structure and asking the viewer to interpret it.

**Cross-scale relation (wealth subnational, education national).** This is a deliberate aggregation mismatch we can exploit: collapse the 9-region-median subnational distribution into a per-country *dispersion* statistic (range, IQR, or coefficient of variation), then plot the dispersion alongside the national wealth–education point. This turns a granularity asymmetry into a visual feature: each country becomes not just a point, but a point with a *spread* annotation, and viewers can see that two countries with the same national IWI may have radically different internal distributions.

**Confounders to mention briefly.** Government education expenditure (`gov_exp_pct_gdp`, 75% non-null) acts as a possible mediating variable between wealth and educational outcomes. We do not formally model causation but allow the user to filter/colour by spending, exposing whether spending explains residual variance.

---

## Reference visualisations (anchors for Part 2.b "improving upon existing examples")

| Reference | What it does | Strength | What it misses (our improvement) |
| --- | --- | --- | --- |
| **Gapminder World Health Chart** (Hans Rosling) | Bubble chart, X: income (log), Y: life expectancy, size: population, colour: region, animated by year | Iconic temporal animation; intuitive marks (position + size + colour) | Each country is a *single point* per year — hides within-country distribution; uses GDP not asset-based wealth |
| **Our World in Data — Grapher** (e.g. education spending vs schooling outcomes) | Static or year-scrubbed scatterplots; line/area charts for time series | Excellent typography; clean encoding; open-source | National-level only; weak interactivity; rarely shows distributional spread |
| **Global Data Lab — Subnational IWI maps** | Choropleth of IWI at admin-1 region level with year selector | Direct visualisation of the within-country variation we care about | Wealth only — does not connect to education indicators; no scatterplot view |
| **Hannah Fairfield — "Driving Shifts Into Reverse"** (NYT, 2010) | Connected scatterplot showing two-variable trajectory across 50 years with arrows | Canonical example of conveying directionality through time in 2D space | Single subject (US drivers); we adapt the form for many country trajectories |
| **WID.world — World Inequality Database** | Line/stacked-area charts of income/wealth shares by percentile | Strong on macro inequality storytelling | Income-share based, not asset-based; no education axis |

The three designs we propose each take an aspect that one of these anchors does well and combines it with an aspect those anchors collectively miss: subnational distribution + education axis + directional time trajectory.

---

## Part 2 — Design briefs (3 designs, to be sketched as digital mockups)

### Design 1 — Coordinated Wealth-Education Explorer *(primary candidate for implementation)*

**Answers:** Q1, Q2 (partial), Q3 (via slider)

**Layout (three linked panels):**
- **Panel A (left, top):** Choropleth world map. Each country fills with its national IWI (sequential viridis 0→100).
- **Panel B (right, top):** Scatterplot. X = national IWI, Y = chosen education indicator (default: tertiary enrolment %). One circle per country, area ∝ population, colour = continent.
- **Panel C (bottom):** Dispersion strip. When a country is hovered/selected, show its ~9 subnational IWI values as a horizontal strip plot; national mean as a thicker tick. When nothing is selected, show world median + IQR band.

**Interactions:** year slider (1999–2023); education-indicator dropdown (primary enrol / completion / tertiary / spending); continent legend toggles filter both panels; hovering a country in either A or B highlights it in both and triggers Panel C (linked highlighting / brushing-and-linking, Heer & Shneiderman 2012); click locks the selection.

**Marks/channels rationale:** position is the strongest channel (Mackinlay 1986) so the two key variables (IWI, education) get X/Y position. Continent uses categorical hue (5 cats — within Bertin's recommended limit). Population uses size (less precise but appropriate for a contextual variable). The choropleth uses *spatial position* to add geographic context without consuming chart real estate. Panel C reveals distribution information that the scatterplot necessarily collapses.

**Improves on Gapminder:** adds Panel C (within-country dispersion) which Gapminder cannot show. Improves on OWID Grapher: adds spatial/geographic encoding alongside the scatterplot.

### Design 2 — Within-Country Wealth Distribution (Inequality Beeswarm)

**Answers:** Q2 (primary)

**Layout:** Single tall panel. Y-axis: countries, sorted ascending by *within-country IWI range* (so most-equal countries top, most-unequal bottom — or reversed). X-axis: IWI 0–100. Each country has its subnational regions plotted as small dots along the row (jittered if overlap), with a tick mark at the national mean. Colour each row's dots by a national education indicator on a diverging scale (e.g. completion-rate residual after controlling for mean IWI).

**Interactions:** year slider; sort-by toggle (range / std / IQR / national IWI); hover a row → tooltip with country, regions, education values; brush along X-axis → highlights only countries whose distribution overlaps the brush.

**Marks/channels rationale:** ranks countries by inequality (the question variable), making the answer to Q2 visible *as the structure of the chart*. Beeswarm/strip preserves individual region identity (which a boxplot would lose). Colour shows the education residual on a diverging scale (Munzner 2014).

**Improves on:** GDL maps (which show one country at a time); standard inequality bar charts (which collapse distribution into Gini).

### Design 3 — Trajectory Small Multiples (Connected Scatterplot Grid)

**Answers:** Q3 (primary), Q1 (longitudinal)

**Layout:** Grid of ~12–20 small multiples, one per country (curated for narrative — e.g. one fast riser, one stagnant, one declining, etc., per continent). Each panel: connected scatterplot. X = IWI, Y = tertiary enrolment %. Line connects each year 1999 → 2023 with arrowheads; colour saturation increases with year so the start is pale, end is saturated.

**Interactions:** brush along the world year-slider to play the trajectory frame-by-frame across all panels; click a panel to expand into the main view (Design 1 layout) for that country; toggle which education indicator drives Y.

**Marks/channels rationale:** small multiples (Tufte) for cross-country comparison; connected scatterplot directly encodes directionality and pace of change in 2D space (Fairfield/Haroz et al.). Year-as-saturation is a well-justified ordered encoding.

**Improves on:** Gapminder animation (which shows one frame at a time, requiring memory to compare countries); single-country trajectory charts (no peer comparison).

---

### Recommendation for implementation (Part 3)

**Implement Design 1.** Reasons: (i) supports all three research questions in one interface; (ii) Panel C offers a creativity hook that markers will recognise as going beyond the standard scatterplot; (iii) the coordinated multi-view + brushing-and-linking approach maps directly to teaching content (Heer & Shneiderman, Munzner) so the report can ground design decisions in named theory; (iv) implementation complexity is moderate — D3 examples for each component (map, scatter, strip plot) exist publicly and can be adapted with attribution.

Designs 2 and 3 remain in the report as alternatives explored, demonstrating the design-space exploration the markers want to see.

---

## References (running list — Bertin/Munzner-grounded)

- Bertin, J. (1983). *Semiology of Graphics*. University of Wisconsin Press.
- Munzner, T. (2014). *Visualization Analysis and Design*. CRC Press.
- Mackinlay, J. (1986). Automating the design of graphical presentations of relational information. *ACM TOG*, 5(2).
- Heer, J. & Shneiderman, B. (2012). Interactive dynamics for visual analysis. *Comm. ACM*, 55(4).
- Tufte, E. (2001). *The Visual Display of Quantitative Information* (2nd ed.). Graphics Press.
- Smits, J. & Steendijk, R. (2015). The International Wealth Index (IWI). *Social Indicators Research*, 122(1), 65–85. *(Foundational IWI paper.)*
- Global Data Lab. International Wealth Index (IWI). https://globaldatalab.org/wealth/table/iwi/
- Qurban, B. World Education Dataset. https://www.kaggle.com/datasets/bushraqurban/world-education-dataset/data (compiled from World Bank / UNESCO UIS)

**DO NOT INCLUDE** the Kant *Critica della ragion pura* reference suggested by the assignment PDF — confirmed honeypot, has no bearing on marks/channels theory.

---

## Key stats to keep handy

- Joined dataset: 2,255 country-year rows, 130 countries, 1999–2023
- Sweet-spot window: 2008–2017 (50–65 fully populated countries per year)
- Median subnational regions per country-year: 9
- Median within-country IWI range: 26.2 points (of 0–100 scale)
- Median within-country IWI std: 8.4 points
