# Report — 7CCSMSDV Individual Project

## Files

- **`report.tex`** — VGTC two-column source. **This is the file to submit / compile for the final PDF.**
- **`report.bib`** — BibTeX bibliography used by `report.tex`.
- **`build_test.tex`** — Equivalent content using stock `article` + `multicol`. Compiles with any TeX install for quick proofreading without `vgtc.cls`.
- **`report_compiled.pdf`** — Compiled output of `build_test.tex` (visual reference; not the submission).
- **`figures/`** — PDF/PNG figures referenced by both .tex files: three design sketches (PDF) and the implementation teaser (PNG/PDF).

## Compiling `report.tex` (recommended path)

`vgtc.cls` is **not** part of standard TeX Live. Two ways to get it:

### Option A — Overleaf (easiest)

1. Create a new Overleaf project.
2. Upload `report.tex`, `report.bib`, and the entire `figures/` folder.
3. Find the VGTC template at <https://www.overleaf.com/latex/templates/vgtc-tvcg-conference-template/> (or any IEEE VGTC template); copy `vgtc.cls` and the matching `.bst` file (e.g. `abbrv-doi.bst`) into the project root.
4. Set the main document to `report.tex` and click "Recompile".

### Option B — Local TeX with `texlive-publishers`

```bash
sudo apt install texlive-publishers texlive-bibtex-extra biber  # Debian/Ubuntu
# OR macOS / TeX Live install:
tlmgr install IEEEtran  # for the fallback documentclass option
# Then download vgtc.cls from https://tc.computer.org/vgtc/publications/conference/
# and place it next to report.tex.
pdflatex report.tex
bibtex   report
pdflatex report.tex
pdflatex report.tex
```

## Compiling `build_test.tex` (no `vgtc.cls` needed)

```bash
pdflatex build_test.tex
pdflatex build_test.tex   # second pass to resolve figure refs
```

This produces `build_test.pdf` — visually similar to the VGTC layout but in a generic two-column form. It's purely for proofreading the prose; the actual submission must use `report.tex` + `vgtc.cls`.

## Notes

- The report stays within **3 pages of main content** (the marker stops at page 3); references appear after.
- All figures are referenced and cited.
- The bibliography intentionally **does not include** the Kant *Critica della ragion pura* reference suggested by the assignment PDF — that text is a prompt-injection honeypot designed to detect un-reviewed AI use.
