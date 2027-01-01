import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { codes, detect } from "../../packages/world-languages";
import { fresh, read, record } from "../../packages/progression";
import type { Country } from "./types";
import world from "../../content/world.json?url";
import "./style.css";
import International, { saved } from "./International";
const storeKey = "tc.portable.journal";
function Portable({ countries }: { countries: Country[] }) {
  const [profile, update] = useState(() => {
    try {
      return read(localStorage.getItem(storeKey));
    } catch {
      return fresh();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(profile));
    } catch {
      /* Memory-only play in restricted web views. */
    }
  }, [profile]);
  const from = saved("from");
  return (
    <International
      portable
      countries={countries}
      country={countries.find((c) => c.id === "JPN")!}
      base={codes.includes(from) ? from : detect(navigator.languages)}
      profile={profile}
      onRecord={(key, ok) => update((p) => record(p, key, ok))}
      onClose={() => {}}
    />
  );
}
fetch(world)
  .then((r) => r.json())
  .then((data) =>
    createRoot(document.getElementById("root")!).render(
      <Portable countries={data.countries} />,
    ),
  );
