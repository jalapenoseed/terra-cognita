import { sphericalGeometry } from "../../packages/map-engine/geometry";
import React, { useEffect, useState } from "react";
import { Compass, FastForward, Pause, Play } from "lucide-react";
import { geoEquirectangular, geoPath } from "d3-geo";
import type { Country } from "./types";
import {
  newBoard,
  moves,
  play,
  ai,
  points,
  type Action,
} from "../../packages/dominion";
import { energy, tick, invest } from "../../packages/contagion";
export default function Campaigns({
  countries,
  initialMode="Strategy",
  finish,
}: {
  countries: Country[];
  initialMode?:"Strategy"|"Renewable adoption";
  finish: (mode: string, win: boolean) => void;
}) {
  const [mode, choose] = useState<string>(initialMode),
    [b, board] = useState(() => newBoard(countries)),
    [s, sim] = useState(() => energy(b, Math.floor(Math.random() * 10000))),
    [i, select] = useState(0),
    [level, difficulty] = useState("Scholar"),
    [speed, setSpeed] = useState(0),
    [message, announce] = useState(""),
    [scored, mark] = useState(false);
  const game = mode === "Strategy",
    ended = game ? b.ended : s.end;
  const options = moves(b);
  const group = b.ids.map((id) => countries.find((c) => c.id === id)!);
  useEffect(() => {
    if (!speed || game || s.end) return;
    const timer = setInterval(() => sim((x) => tick(x)), 2000 / speed);
    return () => clearInterval(timer);
  }, [speed, game, s.end]);
  useEffect(() => {
    if (ended && !scored) {
      mark(true);
      setSpeed(0);
      finish(mode, game ? points(b, 0) > points(b, 1) : s.win);
    }
  }, [ended, scored]);
  function reset() {
    const n = newBoard(countries);
    board(n);
    sim(energy(n, Math.floor(Math.random() * 10000)));
    select(0);
    setSpeed(0);
    mark(false);
    announce("");
  }
  function act(a: Action) {
    const n = play(b, a);
    if (n === b) return;
    const next = ai(n, Math.random, level);
    board(play(n, next));
    announce(
      "The rival chose " +
        next.type +
        (next.at >= 0 ? " in " + group[next.at].name : "") +
        ".",
    );
  }
  const g = group[i],
    proj = geoEquirectangular()
      .center([7, 46.8])
      .scale(565)
      .translate([170, 92]),
    path = geoPath(proj);
  return (
    <>
      <div className="eyebrow">
        <Compass size={14} />
        World systems lab · First scenarios
      </div>
      <h2>{game ? "Dominion" : "Energy transition"}</h2>
      <div className="selectrow">
        <label>
          Scenario
          <select
            value={mode}
            onChange={(e) => {
              choose(e.target.value);
              reset();
            }}
          >
            <option>Strategy</option>
            <option>Renewable adoption</option>
          </select>
        </label>
        {game && (
          <label>
            Rival
            <select value={level} onChange={(e) => difficulty(e.target.value)}>
              <option>Scholar</option>
              <option>Traveler</option>
            </select>
          </label>
        )}
      </div>
      <p>
        {game
          ? "Build a European trading network. Take one action per turn, then your rival responds. The highest score after twelve turns wins."
          : "Raise mean renewable adoption to 65% within 24 months. Grants lift one country by 19 points. Connected neighbors share gains. All values are fictional."}
      </p>
      <svg
        viewBox="0 0 345 180"
        className="scenarioMap"
        role="img"
        aria-label="European campaign map. Choose a country below."
      >
        <rect width="345" height="180" fill="#385b5e" />
        {group.map((c, j) => (
          <path
            key={c.id}
            d={path(sphericalGeometry(c.geometry!)) || ""}
            onClick={() => select(j)}
            fill={
              game
                ? ["#d6b469", "#98aab1"][b.owner[j]] || "#b5bc9e"
                : "hsl(" +
                  Math.round(50 + s.levels[j]) +
                  " 35% " +
                  (78 - s.levels[j] * 0.36) +
                  "%)"
            }
            stroke={i === j ? "#fff3bd" : "#56675d"}
            strokeWidth={i === j ? 2 : 0.7}
          />
        ))}
      </svg>
      <div className="eyebrow">
        {game
          ? "Gold · Your network　 /　 Blue · Rival"
          : "Pale · Early adoption　 /　 Green · Higher adoption"}
      </div>
      <div className="facts">
        {(game
          ? [
              ["Turn", b.turn + " / 12"],
              ["Treasury", b.cash[0] + " credits"],
              ["Your score", points(b, 0)],
              ["Rival score", points(b, 1)],
            ]
          : [
              ["Month", s.month + " / 24"],
              ["Grant funds", s.funds],
              [
                "Mean adoption",
                Math.round(
                  s.levels.reduce((a, b) => a + b, 0) / s.levels.length,
                ) + "%",
              ],
              ["Goal", "65%"],
            ]
        ).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {ended ? (
        <div className="feedback">
          <b>
            {game
              ? points(b, 0) > points(b, 1)
                ? "Trading victory"
                : points(b, 0) === points(b, 1)
                  ? "Tied campaign"
                  : "Rival victory"
              : s.win
                ? "Adoption target reached"
                : "The 24-month window has closed"}
          </b>
          <br />
          <button className="primary" onClick={reset}>
            Play again
          </button>
        </div>
      ) : (
        <>
          <label>
            Country
            <select value={i} onChange={(e) => select(Number(e.target.value))}>
              {group.map((c, j) => (
                <option value={j} key={c.id}>
                  {c.name} ·{" "}
                  {game
                    ? b.owner[j] === 0
                      ? "You"
                      : b.owner[j] === 1
                        ? "Rival"
                        : "Open"
                    : Math.round(s.levels[j]) + "%"}
                </option>
              ))}
            </select>
          </label>
          {game ? (
            <>
              <p>
                {g.name} · {b.ports[i]} market upgrades. Charters require a
                shared border with your network.
              </p>
              <div className="actionrow">
                {(
                  [
                    { type: "charter", at: i, label: "Charter · 5" },
                    { type: "build", at: i, label: "Upgrade · 4" },
                    { type: "research", at: -1, label: "Research · 6" },
                    { type: "trade", at: -1, label: "Trade +4" },
                  ] as const
                ).map((a) => (
                  <button
                    className="secondary"
                    key={a.type}
                    disabled={
                      !options.some((o) => o.type === a.type && o.at === a.at)
                    }
                    onClick={() => act(a)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <p aria-live="polite">{message}</p>
              <details>
                <summary>Income and victory points</summary>
                <p>
                  Receive 2 credits plus 1 per market upgrade after each turn.
                  Each charter is worth 3 points, each upgrade 2, research 4 and
                  each 4 remaining credits 1.
                </p>
              </details>
            </>
          ) : (
            <>
              <button
                className="primary"
                disabled={s.funds < 2 || s.levels[i] >= 95}
                onClick={() => sim((x) => invest(x, i))}
              >
                Fund {g.name} · 2 credits
              </button>
              <div className="actionrow">
                <button
                  className="secondary"
                  onClick={() => sim((x) => tick(x))}
                >
                  Next month
                </button>
                <button
                  className="secondary"
                  onClick={() => setSpeed(speed ? 0 : 1)}
                >
                  {speed ? <Pause size={14} /> : <Play size={14} />}{" "}
                  {speed ? "Pause" : "Run"}
                </button>
                {speed > 0 && (
                  <button
                    className="secondary"
                    onClick={() => setSpeed(speed === 1 ? 3 : 1)}
                  >
                    <FastForward size={14} />
                    {speed}×
                  </button>
                )}
              </div>
              <p>
                {s.month > 0 && s.month % 5 === 0
                  ? "Regional energy fair lifted adoption this month."
                  : "New grants arrive monthly. Prioritize lagging countries with connected neighbors."}
              </p>
            </>
          )}
        </>
      )}
      {!ended && <p className="muted">Leaving the lab ends this scenario.</p>}
    </>
  );
}
