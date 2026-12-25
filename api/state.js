// Hands every viewer the same saved update. No AI runs here and nothing can be written.
import { latest } from '../lib/latest.js';
export default async function handler(req, res) {
  try {
    const { id, at, r, quiz, polls } = await latest();
    const shown = polls?.map(({ id, kind, q, note, options, open, done, answer, result }) => ({ id, kind, q, note, options, open, done, answer, result }));
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20');
    return res.status(200).json({ id, at, r, quiz, polls: shown });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: true });
  }
}
