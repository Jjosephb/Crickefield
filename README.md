# Boxing Day field

A live cartoon field map for the 2026 Boxing Day Test, explained for people new to cricket.

- `index.html`: the page everyone sees. View only.
- `api/state.js`: hands out the latest saved update.
- `scripts/update.mjs`: looks up the match with OpenAI and saves the result.
- `scripts/loop.sh` and `.github/workflows/update.yml`: one long run that updates half-hourly from 9am, then every 5 minutes from 10:25am to 6:10pm. Capped at 100 a day.

Once an hour during play, the same update also writes a quiz about the last hour. The games run in the page and use no AI.

`lib/polls.mjs` makes and settles prediction polls from the scorecard. `api/vote.js` stores votes. Polls stay hidden until an Upstash Redis store is connected in Vercel (Storage tab).

## Set up

1. Settings > Secrets and variables > Actions > New repository secret. Name `OPENAI_API_KEY`.
   Optional: add `CRICKETDATA_KEY` from cricketdata.org the same way for official scores.
2. Import this repo in Vercel. No settings to change.
3. Actions > Update the match > Run workflow sends an update straight away.

Only people with write access to this repo can trigger an update. The key never reaches Vercel or the page.
Updates are saved on the `live` branch. This repo must be public for the page to read them.
