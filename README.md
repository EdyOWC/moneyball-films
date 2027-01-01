# MoneyBall Films

The site at **moneyballfilms.com**: an interactive galaxy of films showing how affordable titles can ride the hype of the year's blockbusters.

It is fully static. Visitors need no account, there is no editor and no server, so nobody can change it from the outside. Only people with write access to this repository can.

## How it is published
Every push to `main` goes live through GitHub Pages (`.github/workflows/publish.yml`). It is free and uses no credits.

## Relevance
Once a day the same workflow runs `tools/relevance.mjs`. It compares how many people read the Wikipedia article of each person and film with the usual number, and saves the ones that are up in `public/data/relevance.json`. The price in a film's card is multiplied accordingly:

| Readers, compared with usual | Price |
|---|---|
| under 2 times | no change |
| 2 times | x1.3 |
| 10 times | x2 |
| 100 times or more | x3, the maximum |

Two checks run before anything is shown. A renamed article is added up with its old name, because a new page starts from zero and would look like a sensation. A death is only mentioned when Wikidata has the date, it is at least 2 days old, and Wikipedia has moved the person from its living people to that year's deaths.

Once a person has about 4 times the usual readers, it reaches their films: 80% for directors and lead actors, 30% to 50% for other roles. It fades over a few weeks. These are design choices, not market data, and sit at the top of the functions `multiplier`, `measure` (tools/relevance.mjs) and `PULL` (tools/app.js).

## Public domain
Films that are free in the United States have no price. The card says "Public domain", and the button of that name lists them all.

- By age: 96 years after the release year, on January 1. This updates itself every year.
- By a missing renewal: the list `LAPSED` in `tools/app.js`, each one checked against a source.
- `PARTLY` holds films that lost their copyright while the story or the music is still protected. They keep a price.

This is about the United States only, and it is not legal advice.

## Awards
Collected from Wikidata once a month by `tools/awards.mjs`, and added to the estimate:

| Prize | Adds |
|---|---|
| Best Picture Oscar, Palme d'Or, Golden Lion, Golden Bear | 35%, and 10% for each further one |
| Best film at the BAFTAs, Césars, Ophirs, Golden Globes or European Film Awards, International or Animated Feature Oscar | 15%, and 5% for each further one |
| Each other Oscar | 5%, up to 20% |

The maximum is x1.7. Like the rest of the formula this is a design choice, not market data.

## What is where
| Folder | What |
|---|---|
| `public/` | the site exactly as visitors get it |
| `tools/` | source code, dataset and build scripts, see `tools/README.md` |
| `CHANGES.md` | what changed in the data |

Film data and images: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Reader numbers: Wikimedia. Identifiers: Wikidata.
