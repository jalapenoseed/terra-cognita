/** Original line illustrations of the eight practice situations. */
const scenes: Record<string, React.ReactNode> = {
  arrival: (
    <>
      <path d="M9 62h173M28 61V36l31-20 32 20v25m-68-25 36-24 37 24M36 36h46M58 61V43h13v18M39 43h12v10H39zm38-16v-9h5v12M104 62V40l27-16 26 16v22m-57-21 31-21 29 20m-45 6h9v9h-9zm21 16V43h10v19" />
      <circle cx="150" cy="15" r="6" />
    </>
  ),
  station: (
    <>
      <path d="M6 68h174M10 63h161M20 62V33q0-13 17-13h80q18 0 25 18l8 14v8H22m-1-23h112m-103 9h109m-110 8h107M30 27h16v11H30zm22 0h16v11H52zm22 0h16v11H74zm22 0h15v11H96zm22 0h5q8 2 12 11h-17z" />
      <circle cx="42" cy="60" r="5" />
      <circle cx="122" cy="60" r="5" />
      <path d="m49 19 13-9 12 8m-9-8h33M7 13l161-10m-13 4v55" />
    </>
  ),
  cafe: (
    <>
      <path d="M6 64h173M21 64V28m0 0h85L94 13H35zm3 0v6q3 7 9 0 4 7 10 0 4 7 10 0 4 7 10 0 4 7 10 0 4 7 10 0 4 7 10 0 4 7 10 0v-6m-62-1 6-14m13 14 1-14m17 14-4-14m15 49V37m-58 8h28v15H30zm79 5h38m-19 0v12m-10 1h21m-28-14-5-13m0 13h12l4 13m30-13 4-13m0 13h-11l-5 13" />
      <path d="M120 42h10v5h-10zm10 1h3q2 3-2 3m-7-7q-3-2 1-5" />
    </>
  ),
  hotel: (
    <>
      <path d="M6 64h171M28 64V18h71v46m-76-46h81v-5H23zm14 7h13v9H37zm20 0h13v9H57zm20 0h13v9H77zM37 42h13v9H37zm40 0h13v9H77zM54 63V49a9 9 0 0 1 18 0v14m-9-20v21M104 27h28v5m-5 0h15v22h-22V32zM127 38v10m6-10v10m-6-5h6M14 67h142" />
    </>
  ),
  market: (
    <>
      <path d="M8 64h169M22 60V32m62 28V32M17 31l12-17h48l12 17zm3 0v4q4 6 10 0 5 6 10 0 5 6 10 0 5 6 10 0 5 6 10 0 6 6 15 0v-4M33 31l6-17m9 17 1-17m13 17-3-17m17 17-7-17M20 48h67v5H20zm7 5v10m50-10v10m23-1V38h46v23m-51-24 9-13h39l9 13zm5 13h45m-30-11v10m13-10v10" />
      <path d="m28 47 6-8 8 8m0 0 8-8 8 8m4 0 9-8 8 8" />
    </>
  ),
  conversation: (
    <>
      <path d="M8 64h170M31 60q-1-16 15-23 12-6 24 0 10 5 14 23M42 23q0-13 12-13t12 13q0 14-12 14T42 23zm56 37q3-17 17-21 15-5 28 8l5 13m-35-35q0-12 12-12t11 12q0 14-12 14t-11-14M74 12h29v14H87l-7 7v-7h-6z" />
    </>
  ),
  courtesy: (
    <>
      <path d="M8 64h170M34 63V21l45-10 13 6v46M34 21l45-5v47m-35-2V29l25-2v33m-25 0 25-2m-8-15h4m34 18V37l31-10 27 10v24m-60-23 33-15 30 15m-52 5h11v9h-11zm21 18V42h14v19" />
      <path d="M17 63V43m-5 2 5-8 5 8z" />
    </>
  ),
  help: (
    <>
      <path d="M8 64h170M28 64V27h109v36m-116-36 8-11h105l9 11zM40 36h20v15H40zm59 0h20v15H99zm-31 27V44h22v19m-11-19v18m-2-46v-5h6v5h5v6h-5v4h-6v-4h-5v-6zM148 62V36h14v26m-12-19h9m-8 6h7" />
    </>
  ),
};
export function EncounterArt({ scene }: { scene: string }) {
  return (
    <svg
      className="lingua-art"
      viewBox="0 0 184 76"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {scenes[scene]}
    </svg>
  );
}
