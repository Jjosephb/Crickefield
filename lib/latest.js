// Reads the newest saved update straight from the commit the live branch is on.
const owner = process.env.VERCEL_GIT_REPO_OWNER || 'Jjosephb';
const repo = process.env.VERCEL_GIT_REPO_SLUG || 'Crickefield';
const get = url => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });

export async function latest() {
  let ref = 'live';
  try {
    // GitHub serves files by branch name from a cache that can be many minutes old, so ask git for the commit.
    const r = await get(`https://github.com/${owner}/${repo}.git/info/refs?service=git-upload-pack`);
    if (r.ok) ref = (await r.text()).match(/([0-9a-f]{40}) refs\/heads\/live\n/)?.[1] || ref;
  } catch {}
  const r = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/live.json`);
  if (r.status === 404) return {};
  if (!r.ok) throw new Error('no update');
  return r.json();
}
