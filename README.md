# CIRCLE Research Group Website (`circle-group.github.io`)

Official website of the **CIRCLE Research Group** at **Imperial College London** (Department of Computing), led by Associate Professor [Tolga Birdal](https://tolgabirdal.com/).

## Architecture — Zero Jekyll, Instant Updates

This website is built with **100% pure HTML, CSS, and ES Modules** (`.nojekyll`)—requiring **no Ruby, no Jekyll, no Python build step, and zero precompilation**:

- **Real-time `publications.bib` parsing**: Simply edit `/publications.bib` (and drop optional preview thumbnails in `/images/publication_preview/`). Both `/research/` (and `/publications/`), the homepage highlights, and individual `/members/<slug>.html` profile pages parse `publications.bib` live in the browser.
- **Preserved Project URLs**: Every standalone project website under `/research/<ProjectName>/` (such as `/research/HeatKernelTextures/`, `/research/TNO/`, `/research/RNADyn/`, `/research/DexNDF/`, `/research/HaNDF/`, `/research/GATES/`, etc.) continues to be served directly at its original URL.
- **Easy Content Editing**:
  - **Publications**: Edit [`publications.bib`](publications.bib)
  - **Research Projects**: Edit [`assets/projects.js`](assets/projects.js)
  - **Team & Profiles**: Edit [`assets/data/team.js`](assets/data/team.js)
  - **News & Awards**: Edit [`assets/news.js`](assets/news.js)

## Local Preview

Run any static HTTP server from the repository root:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## GitHub Pages Deployment

- `.nojekyll` is enabled at the root.
- Pushing to `main` deploys static files directly (and `.github/workflows/deploy-static.yaml` mirrors static files to `gh-pages` in seconds without running Jekyll if your repository Pages setting still points to `gh-pages`; you can also point **Settings → Pages → Branch** directly to `main` `/ (root)` for instant native hosting).
