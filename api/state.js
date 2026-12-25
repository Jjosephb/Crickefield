// Hands every viewer the same saved update. No AI runs here and nothing can be written.
const owner = process.env.VERCEL_GIT_REPO_OWNER || 'Jjosephb';
const repo = process.env.VERCEL_GIT_REPO_SLUG || 'Crickefield';
const get = url => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });

// GitHub serves files by branch name from a cache that can be many minutes old.
// So ask git which commit the branch is on now, then fetch that exact commit.
async function latest() {
  const r = await get(`https://github.com/${owner}/${repo}.git/info/refs?service=git-upload-pack`);
  if (!r.ok) throw new Error('refs ' + r.status);
  return (await r.text()).match(/([0-9a-f]{40}) refs\/heads\/live\n/)?.[1];
}
export default async function handler(req, res) {
  try {
    let ref = 'live', exact = false;
    try { const sha = await latest(); if (sha) { ref = sha; exact = true; } } catch {}
    const r = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/live.json`);
    if (!r.ok && r.status !== 404) throw 0;
    const { id, at, r: match, quiz } = r.ok ? await r.json() : {};
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20');
    res.setHeader('X-Source', exact ? 'exact' : 'branch');
    return res.status(200).json({ id, at, r: match, quiz });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: true });
  }
}
