// When play starts, in minutes after midnight in Melbourne. Change a day here if the start moves.
// Rain cut Day 1 short, so the MCG lists 10am for every day after it.
export const STARTS = { 1: 630, 2: 600, 3: 600, 4: 600, 5: 600 };
export function hours(t = Date.now()) {
  const mel = new Date(t + 11 * 3600e3), date = mel.toISOString().slice(0, 10), mins = mel.getUTCHours() * 60 + mel.getUTCMinutes();
  const n = date >= '2026-12-26' && date <= '2026-12-30' ? Number(date.slice(8)) - 25 : 0, start = STARTS[n] || 0;
  return { n, mins, start, updates: !!n && mins >= start - 5 && mins <= 1090, scores: !!n && mins >= start - 5 && mins <= 1125 }; // to 6:10pm and 6:45pm
}
