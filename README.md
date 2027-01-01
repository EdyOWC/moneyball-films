# MoneyBall Films v0.62

## Publish
Double-click **PUBLISH.cmd**. The first time, it asks you to choose an editor password.
To change that password later: `node publish.mjs --password`

Use this rather than drag and drop on netlify.com. Drag and drop skips the server
functions, and then nobody can sign in to edit.

## What is where
| Folder | What | Public? |
|---|---|---|
| `public/` | the page, the graph data, the poster sheet, the editor tools | yes |
| `netlify/functions/` | sign-in, saving, film lookups | runs on Netlify, code not public |
| `netlify/lib/` | session signing, the list of what an editor may save | not public |
| `tools/` | source code, dataset and build scripts, see `tools/README.md` | not public |

## Settings on Netlify (Project configuration > Environment variables)
| Name | What |
|---|---|
| `EDITOR_PASSWORD` | 12+ characters. Without it, editing is locked for everyone |
| `EDITOR_USER` | optional, `AaronSorkin` if missing |
| `TMDB_API_KEY` | film search in the editor. Visitors never use it |
| `EDITOR_TOKEN` | the old password, no longer read. Can be deleted |

Never write a password or key in a file inside `public/`.

## How editing works
- Sign-in is checked on the server and lasts 12 hours, in a cookie that page scripts cannot read.
- Every change is checked again on the server and goes live for all visitors within minutes.
- The last 30 versions are kept: EDITOR > Earlier versions.
- Edits belong to the dataset they were made on (`directors-v29`). A new dataset starts clean,
  so export the seed JSON first and send it along when asking for a new version.
