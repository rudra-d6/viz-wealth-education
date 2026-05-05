"""
data_pipeline.py — produces a single JSON file consumed by the D3 webapp.

Inputs (in same folder):
  - GDL-Mean-International-Wealth-Index-(IWI)-score-of-region-data.csv
        Wide-format. National + subnational rows. Year columns 1992..2023.
        Source: Global Data Lab. https://globaldatalab.org/wealth/table/iwi/
  - world-education-data.csv
        Long-format, one row per (country, year). Eight UNESCO/World Bank indicators.
        Source: Bushra Qurban (Kaggle), built on World Bank / UNESCO UIS.

Output:
  - data/processed.json   — country-keyed nested object, one record per country/year.

What the pipeline does, in order:
  1. Load both CSVs.
  2. Split the wealth data into NATIONAL rows and SUBNATIONAL rows (the GDL file
     uses a "Level" column with values 'National' or 'Subnat').
  3. Reshape both wealth slices from wide (year-columns) to long (one row per
     country/region/year). Drop year-cells with no measurement.
  4. For every (country, year) compute summary statistics over the subnational
     rows: count of regions, min, max, std-dev, IQR, range. These power the
     "within-country wealth dispersion" view (Q2).
  5. Inner-join national wealth onto education on (ISO_Code, year). This is the
     core analytical table for Q1.
  6. Assemble a country-keyed JSON: per-country metadata + per-year measurements
     including national IWI, education indicators, dispersion stats, and the
     full list of subnational regional IWI values. This shape lets the D3 app
     do constant-time lookups by country and by year.

Run: `python data_pipeline.py`
Outputs: data/processed.json (~600 KB). No external dependencies beyond pandas.
"""

import json
from pathlib import Path
import pandas as pd
import pycountry

ROOT = Path(__file__).resolve().parent
WEALTH = ROOT / "GDL-Mean-International-Wealth-Index-(IWI)-score-of-region-data.csv"
EDU = ROOT / "world-education-data.csv"
OUT_DIR = ROOT / "data"
OUT_DIR.mkdir(exist_ok=True)
OUT_FILE = OUT_DIR / "processed.json"

EDU_INDICATORS = [
    "gov_exp_pct_gdp",
    "lit_rate_adult_pct",
    "pri_comp_rate_pct",
    "pupil_teacher_primary",
    "pupil_teacher_secondary",
    "school_enrol_primary_pct",
    "school_enrol_secondary_pct",
    "school_enrol_tertiary_pct",
]

def main():
    # 1. Load --------------------------------------------------------------
    print(f"Reading {WEALTH.name} ...")
    w_raw = pd.read_csv(WEALTH)
    print(f"  shape={w_raw.shape}")
    print(f"Reading {EDU.name} ...")
    e_raw = pd.read_csv(EDU)
    print(f"  shape={e_raw.shape}")

    year_cols = [c for c in w_raw.columns if c.isdigit()]

    # 2. Split into national vs subnational --------------------------------
    nat_wide = w_raw[w_raw["Level"] == "National"].copy()
    sub_wide = w_raw[w_raw["Level"] == "Subnat"].copy()
    print(f"  national rows: {len(nat_wide)}, subnational rows: {len(sub_wide)}")

    # 3. Wide -> long, drop empty cells ------------------------------------
    nat_long = nat_wide.melt(
        id_vars=["Country", "Continent", "ISO_Code"],
        value_vars=year_cols,
        var_name="year",
        value_name="iwi",
    )
    nat_long["year"] = nat_long["year"].astype(int)
    nat_long = nat_long.dropna(subset=["iwi"])

    sub_long = sub_wide.melt(
        id_vars=["Country", "Continent", "ISO_Code", "GDLCODE", "Region"],
        value_vars=year_cols,
        var_name="year",
        value_name="iwi",
    )
    sub_long["year"] = sub_long["year"].astype(int)
    sub_long = sub_long.dropna(subset=["iwi"])

    # 4. Subnational dispersion stats per (country, year) ------------------
    grp = sub_long.groupby(["ISO_Code", "year"])["iwi"]
    disp = grp.agg(["count", "min", "max", "std"]).reset_index()
    iqr = grp.quantile([0.25, 0.75]).unstack().reset_index()
    iqr.columns = ["ISO_Code", "year", "q1", "q3"]
    disp = disp.merge(iqr, on=["ISO_Code", "year"], how="left")
    disp["range"] = disp["max"] - disp["min"]
    disp["iqr"] = disp["q3"] - disp["q1"]
    disp = disp.rename(columns={"count": "n_regions"})

    # 5. Join national wealth onto education -------------------------------
    merged = nat_long.merge(
        e_raw, left_on=["ISO_Code", "year"], right_on=["country_code", "year"],
        how="inner",
    )
    print(f"  joined country-years: {len(merged)} (countries={merged['ISO_Code'].nunique()})")

    # 6. Assemble nested country-keyed JSON --------------------------------
    # First build a per-country index of metadata (continent, name).
    # Also resolve the ISO 3166-1 numeric code, needed because the standard
    # world-atlas TopoJSON keys countries by numeric id (e.g. 356 for India).
    def numeric_iso(alpha3):
        c = pycountry.countries.get(alpha_3=alpha3)
        return c.numeric if c else None

    countries = {}
    for iso, grp_nat in nat_long.groupby("ISO_Code"):
        row = grp_nat.iloc[0]
        countries[iso] = {
            "iso": iso,
            "iso_num": numeric_iso(iso),
            "name": row["Country"],
            "continent": row["Continent"],
            "years": {},
            "regions_meta": [],
        }
    # Subnational region metadata (one entry per GDL region code, the names
    # don't change year to year so we keep one canonical record).
    for iso, grp_sub in sub_long.groupby("ISO_Code"):
        if iso not in countries:
            # subnational data without a national row; rare, but handle.
            row = grp_sub.iloc[0]
            countries[iso] = {
                "iso": iso, "iso_num": numeric_iso(iso),
                "name": row["Country"], "continent": row["Continent"],
                "years": {}, "regions_meta": [],
            }
        seen = {}
        for _, r in grp_sub.iterrows():
            seen.setdefault(r["GDLCODE"], r["Region"])
        countries[iso]["regions_meta"] = [
            {"code": code, "name": name} for code, name in seen.items()
        ]

    # National IWI per year
    for _, r in nat_long.iterrows():
        countries[r["ISO_Code"]]["years"].setdefault(int(r["year"]), {})
        countries[r["ISO_Code"]]["years"][int(r["year"])]["iwi_national"] = float(r["iwi"])

    # Education indicators per year (left-join semantics: include all years
    # where ANY education indicator is present, even if national IWI is absent
    # for that year — useful for tooltips when the user scrubs to a year IWI
    # doesn't cover).
    for _, r in e_raw.iterrows():
        iso = r["country_code"]
        if iso not in countries:
            continue
        y = int(r["year"])
        countries[iso]["years"].setdefault(y, {})
        edu = {}
        for col in EDU_INDICATORS:
            v = r.get(col)
            if pd.notna(v):
                edu[col] = float(v)
        if edu:
            countries[iso]["years"][y]["education"] = edu

    # Subnational dispersion + region values per year
    for iso, grp_sub in sub_long.groupby("ISO_Code"):
        for y, grp_y in grp_sub.groupby("year"):
            countries[iso]["years"].setdefault(int(y), {})
            countries[iso]["years"][int(y)]["regions"] = [
                {"code": r["GDLCODE"], "name": r["Region"], "iwi": float(r["iwi"])}
                for _, r in grp_y.iterrows()
            ]

    for _, r in disp.iterrows():
        iso, y = r["ISO_Code"], int(r["year"])
        if iso not in countries:
            continue
        countries[iso]["years"].setdefault(y, {})
        countries[iso]["years"][y]["dispersion"] = {
            "n_regions": int(r["n_regions"]),
            "min": float(r["min"]),
            "max": float(r["max"]),
            "std": float(r["std"]) if pd.notna(r["std"]) else None,
            "range": float(r["range"]),
            "iqr": float(r["iqr"]) if pd.notna(r["iqr"]) else None,
        }

    # Coerce year-keys to strings for JSON compatibility (D3 will Number()
    # them on the client). Sort by year ascending for cleaner debugging.
    for iso, c in countries.items():
        c["years"] = {str(y): v for y, v in sorted(c["years"].items())}

    # Top-level metadata block
    output = {
        "meta": {
            "n_countries": len(countries),
            "year_min": int(min(int(y) for c in countries.values() for y in c["years"])),
            "year_max": int(max(int(y) for c in countries.values() for y in c["years"])),
            "education_indicators": EDU_INDICATORS,
            "indicator_labels": {
                "gov_exp_pct_gdp": "Government education expenditure (% of GDP)",
                "lit_rate_adult_pct": "Adult literacy rate (%)",
                "pri_comp_rate_pct": "Primary completion rate (%)",
                "pupil_teacher_primary": "Pupil-teacher ratio, primary",
                "pupil_teacher_secondary": "Pupil-teacher ratio, secondary",
                "school_enrol_primary_pct": "School enrolment, primary (%)",
                "school_enrol_secondary_pct": "School enrolment, secondary (%)",
                "school_enrol_tertiary_pct": "School enrolment, tertiary (%)",
            },
            "sources": {
                "wealth": {
                    "title": "Mean International Wealth Index (IWI) score of region",
                    "publisher": "Global Data Lab",
                    "url": "https://globaldatalab.org/wealth/table/iwi/",
                },
                "education": {
                    "title": "World Education Dataset",
                    "publisher": "Bushra Qurban (Kaggle)",
                    "url": "https://www.kaggle.com/datasets/bushraqurban/world-education-dataset/data",
                    "underlying": "World Bank / UNESCO Institute for Statistics",
                },
            },
        },
        "countries": countries,
    }

    OUT_FILE.write_text(json.dumps(output, ensure_ascii=False))
    print(f"Wrote {OUT_FILE}  ({OUT_FILE.stat().st_size/1024:.1f} KB)")
    print(f"Countries: {len(countries)}")

if __name__ == "__main__":
    main()
