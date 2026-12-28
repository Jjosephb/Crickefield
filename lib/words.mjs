// Plain captions and explanations made from the scorecard alone, for when the AI is unavailable.
const TEAM = { AUS: 'Australia', NZ: 'New Zealand' }, last = n => String(n || '').trim().split(/\s+/).pop();
const runs = n => `${n} run${n === 1 ? '' : 's'}`, out = n => n === 0 ? 'no wickets lost' : `${n} wicket${n === 1 ? '' : 's'} lost`;
export function words(card) {
  const all = card.innings, i = all.at(-1), bat = TEAM[i.team], field = TEAM[i.team === 'AUS' ? 'NZ' : 'AUS'];
  const sum = t => all.filter(x => x.team === t).reduce((a, x) => a + x.runs, 0), lead = sum(i.team) - sum(i.team === 'AUS' ? 'NZ' : 'AUS');
  const won = /\bwon by|drawn|\bdraw\b|tied/i.test(card.status || ''), done = i.wickets >= 10;
  const gap = all.length < 2 ? '' : lead > 0 ? `${bat} lead by ${runs(lead)}.` : lead < 0 ? `${bat} are ${runs(-lead)} behind.` : 'The scores are level.';
  const inn = i.batting.filter(b => !b.out), best = [...i.batting].sort((a, b) => b.runs - a.runs)[0], arm = [...i.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const call = [
    won ? card.status + '.' : done ? `${bat} are all out for ${i.runs}.` : `${bat} are ${i.runs} for ${i.wickets} after ${i.overs.replace(/\.0$/, '')} overs.`,
    !won && gap,
    !won && !done && inn.length === 2 && `${inn[0].name} is on ${inn[0].runs} and ${inn[1].name} is on ${inn[1].runs}.`,
    best?.out && best.runs >= 20 && `${best.name} has top scored so far with ${best.runs}.`,
    arm?.wickets > 0 && `${arm.name} has ${arm.wickets} wicket${arm.wickets === 1 ? '' : 's'} for ${field}.`
  ].filter(Boolean);
  const guide = {
    now: won ? card.status + '.' : `${bat} are batting and have ${runs(i.runs)}, with ${out(i.wickets)}. ${gap}`.trim(),
    why: won ? 'That is the end of the match.' : all.length === 4 ? `${bat} need to pass ${field}'s total to win. ${field} need all ten wickets.` : lead > 0 && all.length > 1 ? `Every extra run makes ${field}'s job harder. ${field} want the last wickets quickly.` : `${bat} want a big score. ${field} are trying to get ten batters out.`,
    watch: won ? '' : inn.length === 2 && !done ? `Whether ${last(inn[0].name)} and ${last(inn[1].name)} can stay in together.` : `How ${field} start their turn to bat.`,
    terms: [{ term: 'Wicket', meaning: 'A batter getting out. Ten wickets ends a team\'s turn to bat.' }, { term: 'Over', meaning: 'Six balls bowled by one player.' }]
  };
  return { found: true, status: card.status || '', asOf: i.overs + ' overs', nzXI: card.nzXI || [], innings: all, striker: card.striker || '', nonStriker: card.nonStriker || '', bowler: card.bowler || '', guide, call, sources: [] };
}
