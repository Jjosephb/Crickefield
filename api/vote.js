// GET: vote totals. POST: save one vote per phone per poll, changeable while voting is open.
import { createHash } from 'node:crypto';
import { latest } from '../lib/latest.js';
import { on, salt, key as keyOf, redis, count, totals } from '../lib/store.js';

let memo = { t: 0 };
async function current() { if (Date.now() - memo.t > 15e3) memo = { t: Date.now(), polls: (await latest()).polls || [] }; return memo.polls; }

export default async function handler(req, res) {
  if (!on) { res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30'); return res.status(200).json({ on: false }); }
  try {
    const polls = await current();
    if (req.method === 'GET') {
      if (!polls.length) await redis([['PING']]); // proves the store answers before any poll exists
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10');
      return res.status(200).json({ on: true, votes: await totals(polls) });
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).end();
    const { poll, option, voter } = req.body || {}, p = polls.find(x => x.id === poll);
    if (!p || !Number.isInteger(option) || option < 0 || option >= p.options.length || !/^[0-9a-f-]{36}$/.test(voter || '')) return res.status(400).json({ error: 'bad vote' });
    if (!p.open) return res.status(409).json({ error: 'closed' });
    // A short-lived scrambled address, only to slow down anyone flooding votes. Gone after two minutes.
    const from = 'cricketfield:rate:' + createHash('sha256').update(String(req.headers['x-forwarded-for'] || '').split(',')[0] + salt).digest('hex').slice(0, 20) + ':' + Math.floor(Date.now() / 6e4);
    const key = keyOf(p.id), [n, , size, had] = await redis([['INCR', from], ['EXPIRE', from, 120], ['HLEN', key], ['HEXISTS', key, voter]]);
    if (n > 240 || (size >= 5000 && !had)) return res.status(429).json({ error: 'busy' });
    const [, , votes] = await redis([['HSET', key, voter, option], ['EXPIRE', key, 1209600], ['HVALS', key]]);
    return res.status(200).json({ votes: count(p, votes) });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'try again' });
  }
}
