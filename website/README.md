# mMassX website

Plain HTML, CSS and JavaScript. There is no build step: open `index.html` in a browser to see it.

| File | What it is |
|---|---|
| `index.html` | All text and links |
| `style.css` | Colors (at the top) and layout |
| `site.js` | The news bar, the carousel, the zoomable spectrum, the list of libraries, and the lookup of the newest release |
| `spectrum.js` | The lysozyme peptides of the spectrum, calculated with `mspy` |
| `img/` | Screenshots of mMassX and the program's icon |
| `fonts/` | Besley and Libre Franklin, served from here so that no visitor data goes to a font service |

## Working on it

The working copy is the `website` branch of https://github.com/katalystnord/mmassx. Every push to that branch that changes `website/` updates https://katalystnord.github.io/mmassx/ within about a minute.

To look at a change before pushing, open `index.html` in a browser, or run `python3 -m http.server -d website` and go to http://localhost:8000.

## Publishing it from another repository

After a merge, for example into SCIENCE-OPEN/mmassx:

1. Open Settings, then Pages, and set Source to "GitHub Actions".
2. Run the workflow "Publish website" from the Actions tab. After that it runs by itself whenever something in `website/` changes on `master`.

The site then appears at https://science-open.github.io/mmassx/. A domain of your own can be added on the same Pages settings screen.

## Keeping it up to date

- Windows download: the page asks GitHub for the newest release and links to its `.exe`. If GitHub does not answer, the links in `index.html` are used.
- Linux download: as soon as a release has an `.AppImage` attached, the page offers it.
- News: the lines in the green bar are at the top of `index.html`, shown one at a time. The last one holds the highlights of the current release; replace it when a new version is out.
- Manual: `mMassX-manual.pdf` is the revised user's guide, built with `make` in `docs/user-guide/` on the branch `user-guide-latex`. Copy a new build over it.
- Libraries: add a line to `LIBRARIES` in `site.js`.

## Credits

- Screenshots show simulated spectra: tryptic digests of hen egg lysozyme C and horse cytochrome c, intact bovine ubiquitin, the fragments and the deuterated form of one lysozyme peptide, and a mix of metabolites. Masses and isotope patterns were calculated with `mspy`; peak heights and noise are invented.
- [Besley](https://github.com/indestructible-type/Besley) and [Libre Franklin](https://github.com/googlefonts/Libre-Franklin) are used under the SIL Open Font License; the license texts are in `fonts/`.
