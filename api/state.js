// Hands every viewer the same saved update. No AI runs here and nothing can be written.
import { latest } from '../lib/latest.js';
import { score } from '../lib/espn.js';
import { hours, STARTS } from '../lib/hours.mjs';
import { on, totals } from '../lib/store.js';
export default async function handler(req, res) {
  try {
    const [{ id, at, r, quiz, polls }, s] = await Promise.all([latest(), hours().scores ? score().catch(() => null) : null]);
    const shown = polls?.map(({ id, kind, q, note, options, open, done, answer, result }) => ({ id, kind, q, note, options, open, done, answer, result }));
    let votes = {}, pollsOn = on;
    try { votes = await totals(polls); } catch { pollsOn = false; } // the score never waits on the vote store
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=' + (hours().scores ? 8 : 60));
    return res.status(200).json({ id, at, r, s, quiz, polls: shown, votes, pollsOn, starts: STARTS });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: true });
  }
}
