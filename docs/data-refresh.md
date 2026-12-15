# Data refresh: proposal

**Status:** proposed, not built.

## Summary

Refresh the dataset with a GitHub Action that you start from the GitHub UI or run on a schedule. Each run rebuilds the data and opens a pull request so you can review the changes. Merging that pull request and deploying puts the new data live.

We are not adding a refresh button to the app itself.

## Why there is no in-app refresh button

| Concern                                                                                                                                                               | In-app button                                                                   | GitHub Action                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Persistence:** Render's free tier wipes the filesystem on every restart and deploy.                                                                                 | Needs a paid Render disk or a database, and the app would have to read from it. | Data is committed to git. Nothing changes on the server.           |
| **Review:** Wikipedia pages get edited, sometimes wrongly. The fetch scripts reject seasons that fail their checks, and a person has to decide what to do with those. | Changes go live with nobody checking them.                                      | Every change shows up as a diff in a pull request before it ships. |
| **Run time:** Nominatim allows one geocoding request per second. A refresh with new hometowns takes minutes.                                                          | Too slow to finish inside a web request.                                        | Runs in the background.                                            |
| **Access control**                                                                                                                                                    | Needs admin login, which the app doesn't have.                                  | Covered by GitHub repository permissions.                          |
| **Code added**                                                                                                                                                        | An auth layer, a storage layer and a job runner.                                | One workflow file of about 40 lines.                               |

## How it would work

`.github/workflows/refresh-data.yml`:

1. **Triggers**
   - `workflow_dispatch`, which gives you a "Run workflow" button on the repo's Actions tab.
   - Optionally, a `schedule` (for example, weekly while seasons are airing).
2. **Steps**
   1. Check out `master` and set up Node.
   2. Run `npm ci`.
   3. Run the pipeline:

      ```bash
      node fetch_votes.js
      node fetch_international.js
      node geocode_locations.js
      npm run build:data
      npm test
      ```
   
   4. If the tests fail, stop. No pull request is opened.
   5. Decide whether anything changed. Ignore the `retrieved_at` timestamps, because they change on every run. Without this, the workflow would open a pull request every time even when nothing else changed.
   6. If something changed, push a `data-refresh/<date>` branch and open a pull request against `master`. Its description summarises the run:
      - seasons added or changed
      - contestants and votes added
      - the rejected list from `fetch_international.js` and `fetch_votes.js`
      - hometowns that could not be geocoded
3. **Permissions:** `contents: write` and `pull-requests: write`, using the built-in `GITHUB_TOKEN`. No secrets are needed.

## Getting changes live

1. Review the pull request. Check rejected seasons, roster changes and new hometowns against the linked Wikipedia revisions.
2. Merge it into `master`.
3. Deploy the way the repo already does:
   - push a version tag (`v*.*.*`) so `promote-release.yml` moves `release`, or
   - fast-forward it by hand with `git push origin master:release`.

   Render then redeploys from `release`.

## Limits

- **It only refreshes seasons that are already configured.** A new season needs a hand-written entry in `data/international-sources.js` (page, table index, expected winners), or in `data/english-editions.js` for English-language seasons. Those changes go through a normal code change.
- **Each run starts with an empty Wikipedia cache.** `.cache/wikipedia` is gitignored, so every run fetches every page again. The scripts already back off and retry on HTTP 429, so the runs will be slower but should still work.
- **Geocoding stays polite.** Results are committed in `data/geocode-cache.json`, so only new hometowns hit Nominatim.

## When to revisit

Build an in-app refresh only if someone who doesn't use GitHub needs to trigger refreshes. That would mean adding, at minimum:

- admin authentication
- persistent storage the app reads from (a Render disk or a database)
- a background job for the pipeline
- a review step before changes go live
