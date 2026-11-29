import type { Country } from "../../apps/web/types";
export const regionIds = [
  "PRT",
  "ESP",
  "FRA",
  "DEU",
  "ITA",
  "AUT",
  "CZE",
  "POL",
  "SVK",
  "HUN",
  "BEL",
  "NLD",
  "CHE",
  "SVN",
];
export type Board = {
  ids: string[];
  links: number[][];
  owner: number[];
  ports: number[];
  cash: [number, number];
  science: [number, number];
  turn: number;
  active: 0 | 1;
  ended: boolean;
};
export type Action = {
  type: "charter" | "build" | "research" | "trade";
  at: number;
};
export function newBoard(countries: Country[], rng = Math.random): Board {
  const ids = regionIds.filter((id) => countries.some((c) => c.id === id));
  const links = ids.map((id) =>
    countries
      .find((c) => c.id === id)!
      .neighbors.map((n) => ids.indexOf(n))
      .filter((n) => n >= 0),
  );
  const a = Math.floor(rng() * ids.length);
  const options = ids
    .map((_, i) => i)
    .filter((i) => i !== a && !links[a].includes(i));
  const b = options[Math.floor(rng() * options.length)];
  return {
    ids,
    links,
    owner: ids.map((_, i) => (i === a ? 0 : i === b ? 1 : -1)),
    ports: ids.map(() => 0),
    cash: [8, 7],
    science: [0, 0],
    turn: 1,
    active: 0,
    ended: false,
  };
}
export function moves(b: Board): Action[] {
  if (b.ended) return [];
  const p = b.active,
    list: Action[] = [{ type: "trade", at: -1 }];
  if (b.cash[p] >= 6) list.push({ type: "research", at: -1 });
  b.owner.forEach((owner, i) => {
    if (owner === p && b.ports[i] < 2 && b.cash[p] >= 4)
      list.push({ type: "build", at: i });
    if (
      owner === -1 &&
      b.cash[p] >= 5 &&
      b.links[i].some((j) => b.owner[j] === p)
    )
      list.push({ type: "charter", at: i });
  });
  return list;
}
export function points(b: Board, p: number) {
  return (
    b.owner.reduce((s, o, i) => s + (o === p ? 3 + b.ports[i] * 2 : 0), 0) +
    b.science[p] * 4 +
    Math.floor(b.cash[p] / 4)
  );
}
export function play(b: Board, a: Action): Board {
  if (!moves(b).some((m) => m.type === a.type && m.at === a.at)) return b;
  const n = structuredClone(b),
    p = b.active;
  if (a.type === "trade") n.cash[p] += 4;
  else if (a.type === "research") {
    n.cash[p] -= 6;
    n.science[p]++;
  } else if (a.type === "build") {
    n.cash[p] -= 4;
    n.ports[a.at]++;
  } else {
    n.cash[p] -= 5;
    n.owner[a.at] = p;
  }
  n.cash[p] +=
    2 + n.owner.reduce((s, o, i) => s + (o === p ? n.ports[i] : 0), 0);
  if (p === 1) {
    if (n.turn === 12) n.ended = true;
    else n.turn++;
  }
  n.active = p === 0 ? 1 : 0;
  return n;
}
export function ai(b: Board, rng = Math.random, level = "Scholar") {
  const choices = moves(b);
  if (level === "Traveler" && rng() < 0.5)
    return choices[Math.floor(rng() * choices.length)];
  return choices
    .map((a) => {
      const n = play(b, a);
      const frontier =
        a.type === "charter"
          ? n.links[a.at].filter((i) => n.owner[i] === -1).length
          : 0;
      return {
        a,
        s:
          points(n, b.active) +
          rng() * 1.8 +
          (a.type === "build" ? (12 - b.turn) * 0.27 : 0) +
          frontier * 0.36,
      };
    })
    .sort((a, b) => b.s - a.s)[0].a;
}
