export type Recall = {
  right: number;
  wrong: number;
  interval: number;
  due: number;
};
export type Journal = {
  version: 1;
  strategyWins: number;
  energyWins: number;
  xp: number;
  visits: string[];
  stamps: string[];
  recall: Record<string, Recall>;
  sessions: number;
  best: number;
  days: string[];
  settings: {
    sound: boolean;
    music: boolean;
    motion: boolean;
    contrast: boolean;
    large: boolean;
    colorblind: boolean;
  };
};
export function fresh(): Journal {
  return {
    version: 1,
    strategyWins: 0,
    energyWins: 0,
    xp: 0,
    visits: [],
    stamps: [],
    recall: {},
    sessions: 0,
    best: 0,
    days: [],
    settings: {
      sound: true,
      music: false,
      motion: false,
      contrast: false,
      large: false,
      colorblind: false,
    },
  };
}
export function read(raw: string | null): Journal {
  try {
    const p = JSON.parse(raw || "null");
    if (
      p?.version === 1 &&
      Number.isFinite(p.xp) &&
      Array.isArray(p.visits) &&
      Array.isArray(p.days) &&
      p.recall &&
      typeof p.recall === "object"
    )
      return {
        ...fresh(),
        ...p,
        stamps: Array.isArray(p.stamps) ? [...new Set<string>(p.stamps.filter((id: unknown) => typeof id === "string"))] : [],
        settings: { ...fresh().settings, ...p.settings },
      };
  } catch {}
  return fresh();
}
export function record(
  p: Journal,
  key: string,
  correct: boolean,
  now = Date.now(),
): Journal {
  const old = p.recall[key] || { right: 0, wrong: 0, interval: 0, due: 0 };
  const due = now >= old.due,
    interval = correct
      ? due
        ? Math.min(60, old.interval ? old.interval * 2 : 1)
        : old.interval
      : 0;
  const next = {
    right: old.right + Number(correct),
    wrong: old.wrong + Number(!correct),
    interval,
    due: correct ? (due ? now + interval * 86400000 : old.due) : now + 60000,
  };
  const today = new Date(now).toLocaleDateString("en-CA");
  return {
    ...p,
    xp: p.xp + (correct && due ? 10 : 0),
    days: [...new Set([...p.days, today])],
    recall: { ...p.recall, [key]: next },
  };
}
export const ranks = [
  "Explorer",
  "Traveler",
  "Navigator",
  "Cartographer",
  "Linguist",
  "Historian",
  "Scholar",
  "Ambassador",
  "Polymath",
  "World Master",
];
export function chooseForStudy(
  ids: string[],
  p: Journal,
  prefix: string,
  now = Date.now(),
) {
  return ids
    .map((id) => ({ id, r: p.recall[prefix + id], tie: Math.random() }))
    .sort((a, b) => {
      const priority = (r?: Recall) => (!r ? 1 : r.due <= now ? 0 : 2);
      return (
        priority(a.r) - priority(b.r) ||
        (a.r && b.r ? a.r.due - b.r.due : 0) ||
        a.tie - b.tie
      );
    })
    .map((x) => x.id);
}
