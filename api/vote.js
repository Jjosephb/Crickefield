// GET: vote totals. POST: save one vote per phone per poll, changeable while voting is open.
import { createHash } from 'node:crypto';
import { latest } from '../lib/latest.js';

const env = end => Object.entries(process.env).find(([k, v]) => v && end.some(e => k.endsWith(e)))?.[1];
const URL_ = env(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']), TOKEN = env(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('store ' + r.status);
  const j = await r.json();
  if (j.some(x => x.error)) throw new Error('store');
  return j.map(x => x.result);
}
const count = (p, votes) => { const n = p.options.map(() => 0); for (const v of votes || []) if (n[v] !== undefined) n[v]++; return n; };
let memo = { t: 0 };
async function current() { if (Date.now() - memo.t > 15e3) memo = { t: Date.now(), polls: (await latest()).polls || [] }; return memo.polls; }

export default async function handler(req, res) {
  if (!URL_ || !TOKEN) { res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30'); return res.status(200).json({ on: false }); }
  try {
    const polls = await current();
    if (req.method === 'GET') {
      const all = polls.length ? await redis(polls.map(p => ['HVALS', 'poll:' + p.id])) : [];
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10');
      return res.status(200).json({ on: true, votes: Object.fromEntries(polls.map((p, i) => [p.id, count(p, all[i])])) });
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).end();
    const { poll, option, voter } = req.body || {}, p = polls.find(x => x.id === poll);
    if (!p || !Number.isInteger(option) || option < 0 || option >= p.options.length || !/^[0-9a-f-]{36}$/.test(voter || '')) return res.status(400).json({ error: 'bad vote' });
    if (!p.open) return res.status(409).json({ error: 'closed' });
    // A short-lived scrambled address, only to slow down anyone flooding votes. Gone after two minutes.
    const from = 'rate:' + createHash('sha256').update(String(req.headers['x-forwarded-for'] || '').split(',')[0] + TOKEN).digest('hex').slice(0, 20) + ':' + Math.floor(Date.now() / 6e4);
    const key = 'poll:' + p.id, [n, , size, had] = await redis([['INCR', from], ['EXPIRE', from, 120], ['HLEN', key], ['HEXISTS', key, voter]]);
    if (n > 90 || (size >= 5000 && !had)) return res.status(429).json({ error: 'busy' });
    const [, , votes] = await redis([['HSET', key, voter, option], ['EXPIRE', key, 1209600], ['HVALS', key]]);
    return res.status(200).json({ votes: count(p, votes) });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'try again' });
  }
}
