// Hands every viewer the same saved update. No AI runs here and nothing can be written.
const owner = process.env.VERCEL_GIT_REPO_OWNER || 'Jjosephb';
const repo = process.env.VERCEL_GIT_REPO_SLUG || 'Crickefield';
export default async function handler(req, res) {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/live/live.json?t=${Math.floor(Date.now() / 45e3)}`, { signal: AbortSignal.timeout(8000) });
    if (r.status === 404) {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');
      return res.status(200).json({});
    }
    if (!r.ok) throw 0;
    const { id, at, r: match } = await r.json();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ id, at, r: match });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: true });
  }
}
