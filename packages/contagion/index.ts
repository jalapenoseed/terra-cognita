import type { Board } from "../dominion";
export type Energy = {
  levels: number[];
  links: number[][];
  month: number;
  funds: number;
  end: boolean;
  win: boolean;
  seed: number;
};
export function energy(b: Board, seed: number): Energy {
  return {
    levels: b.ids.map((_, i) =>
      i === seed % b.ids.length ? 48 : 8 + ((seed + i * 7) % 16),
    ),
    links: b.links,
    month: 0,
    funds: 4,
    end: false,
    win: false,
    seed,
  };
}
export function invest(s: Energy, i: number): Energy {
  if (
    s.end ||
    s.funds < 2 ||
    i < 0 ||
    i >= s.levels.length ||
    s.levels[i] >= 95
  )
    return s;
  return {
    ...s,
    funds: s.funds - 2,
    levels: s.levels.map((n, j) => (j === i ? Math.min(100, n + 19) : n)),
  };
}
export function tick(s: Energy): Energy {
  if (s.end) return s;
  const month = s.month + 1;
  const levels = s.levels.map((n, i) => {
    const links = s.links[i];
    const avg =
      links.reduce((sum, j) => sum + s.levels[j], 0) /
      Math.max(1, links.length);
    const transfer = Math.max(0, avg - n) * 0.12;
    const bonus = n >= 45 ? 1.4 : 0;
    return Math.min(
      100,
      n +
        (1 - n / 100) * (2.2 + bonus + transfer + (month % 5 === 0 ? 0.6 : 0)),
    );
  });
  const win = levels.reduce((a, b) => a + b, 0) / levels.length >= 65;
  return {
    ...s,
    month,
    levels,
    funds: Math.min(8, s.funds + 1),
    end: win || month >= 24,
    win,
  };
}
