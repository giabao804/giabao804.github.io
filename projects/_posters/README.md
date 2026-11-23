# Posters

LaTeX sources for the project posters. This folder starts with `_`, so GitHub Pages does not publish it.

- `stanfordposter.sty`: shared Stanford-format style. It sets a 48 × 36 in landscape page, a cardinal-red header band, Source Sans Pro text, four columns and a QR code linking to the project page.
- `safe.tex`, `smell.tex`: one file per poster.
- `figures/<project>/`: the original vector figures from each paper, so posters print sharp.

## Build

Requires [Tectonic](https://tectonic-typesetting.github.io) (`brew install tectonic`). The first run downloads the packages it needs.

```bash
cd projects/_posters
tectonic safe.tex
mv safe.pdf ../safe/static/poster.pdf
```

The project page links to `static/poster.pdf` from the Poster button in its header.

Replace `safe` with `smell` for the other poster.

## Before printing

- Fill in `\posterauthors{...}` and `\posteraffiliations{...}` (both are currently anonymous).
- Change `\posternote{Under review}` to the venue once accepted.
- Most venues print 48 × 36 in landscape. If yours differs, change `paperwidth` and `paperheight` in `stanfordposter.sty`.

## New poster

Copy `safe.tex`, change the metadata block, and lay out blocks with:

```latex
\begin{postercolumn}{\colx{1}}{\widecolwidth}   % column offset, width (\colwidth or \widecolwidth)
  \begin{pblock}{Title} ... \pfig{file.pdf}{caption} ... \end{pblock}
\end{postercolumn}
```
