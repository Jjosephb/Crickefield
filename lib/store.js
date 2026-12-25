// The vote store. Every key starts with "cricketfield:" because the database is shared with another project.
const env = end => Object.entries(process.env).find(([k, v]) => v && end.some(e => k.endsWith(e)))?.[1];
const URL_ = env(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']), TOKEN = env(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
export async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('store ' + r.status);
  const j = await r.json();
  if (j.some(x => x.error)) throw new Error('store');
  return j.map(x => x.result);
}
export const count = (p, votes) => { const n = p.options.map(() => 0); for (const v of votes || []) if (n[v] !== undefined) n[v]++; return n; };
export const on = !!(URL_ && TOKEN);
export const salt = TOKEN || '';
export const key = id => 'cricketfield:poll:' + id;
export async function totals(polls) {
  if (!on || !polls?.length) return {};
  const all = await redis(polls.map(p => ['HVALS', key(p.id)]));
  return Object.fromEntries(polls.map((p, i) => [p.id, count(p, all[i])]));
}
