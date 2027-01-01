# Build tools

Nothing here is published. The site is `../public`.

| File | What |
|---|---|
| `app.js`, `shell.html`, `build_html.py` | source of the page. Run `python3 build_html.py` after a change |
| `data/graph.json` | the dataset: films, people, hubs, links |
| `data/positions.json` | where everything sits. Made by `node layout.mjs` |
| `data/cells.png` | every small poster, lossless |
| `pack.py` | turns the data into the files in `../public/data`. Needs Pillow. Run `build_html.py` after it |
| `collect/` | fetches new film data from TMDB on a PC. Asks for the key, never stores it |
| `history-build29.py` | how dataset v29 was chosen. For reference, its raw inputs are not in the repository |
| `relevance.mjs` | daily interest measure, run by GitHub |
| `tests/` | browser tests (Playwright). Serve `../public` on port 8899 first |
