export type DispatchSite = {
  id: string; name: string; coordinates: [number, number];
  sourceId?: string; sourceUrl?: string; coordinateNote: string;
};
export type DispatchClue = {
  id: string; targetId: string; title: string; prompt: string;
  direction: string; explanation: string;
};
export type DispatchPack = { countryId: string; name: string; sites: DispatchSite[]; clues: DispatchClue[]; kind?: 'cities' | 'heritage'; sourceUrl?: string; sourceLabel?: string };
export const dispatchSource = (id: string) => `https://whc.unesco.org/en/list/${id}/`;
export const dispatchMapsSource = (id: string) => `${dispatchSource(id)}maps/`;
export const dispatchReviewed = '2026-12-08';

/** Original teaching text, checked against UNESCO's property descriptions and map tables.
 * Representative points locate sites/components, not their full property boundaries.
 * Directional comparisons below are derived from the supplied [longitude, latitude] pairs.
 */
export const dispatchPacks: Record<string, DispatchPack> = {
  JPN: {
    countryId: 'JPN', name: 'Japan',
    sites: [
      { id: 'kyoto', name: 'Ancient Kyoto', coordinates: [135.74853, 35.01413], sourceId: '688', coordinateNote: 'Nijo-jo component of the Kyoto property.' },
      { id: 'fuji', name: 'Fujisan / Mount Fuji', coordinates: [138.7275, 35.36083], sourceId: '1418', coordinateNote: 'Fujisan Mountain Area component.' },
      { id: 'hiroshima', name: 'Hiroshima Peace Memorial', coordinates: [132.45361, 34.39556], sourceId: '775', coordinateNote: 'Genbaku Dome property reference point.' },
    ],
    clues: [
      { id: 'jpn-capital', targetId: 'kyoto', title: 'A capital before Tokyo', prompt: 'A city founded in 794 became the imperial capital for more than a millennium. Find its heritage area, between the other two destinations from west to east.', direction: 'Compare the three longitudes. The middle destination lies west of the sacred mountain.', explanation: 'Kyoto was founded in 794 and remained the imperial capital until the mid-19th century. This marker locates Nijo-jo, one of the 17 components of its heritage property. Hiroshima lies west of Kyoto; Fujisan lies east.' },
      { id: 'jpn-pilgrimage', targetId: 'fuji', title: 'A mountain in a woodblock print', prompt: 'Pilgrims and artists helped make this 3,776 m volcano an icon. Find the easternmost of these three heritage destinations.', direction: 'East is right on this north-up map. Look beyond the former capital.', explanation: 'Fujisan is both a volcano and a cultural landscape of shrines, pilgrim routes and revered natural features. Its 19th-century woodblock prints helped spread its image internationally. The mountain-area marker is east of both Kyoto and Hiroshima.' },
      { id: 'jpn-peace', targetId: 'hiroshima', title: 'A place of remembrance', prompt: 'The preserved Genbaku Dome recalls the atomic bombing of 6 August 1945 and the hope for peace. Locate the westernmost destination on this map.', direction: 'Use west / left, rather than the destination nearest the top of the map.', explanation: 'The Hiroshima Peace Memorial preserves the damaged Genbaku Dome as a place of remembrance and a call for peace. Hiroshima is west of Kyoto and Fujisan. This is a memorial site, not a reconstruction of the event.' },
    ],
  },
  MEX: {
    countryId: 'MEX', name: 'Mexico',
    sites: [
      { id: 'teotihuacan', name: 'Teotihuacán', coordinates: [-98.84167, 19.69167], sourceId: '414', coordinateNote: 'Archaeological property reference point.' },
      { id: 'chichen', name: 'Chichén Itzá', coordinates: [-88.56865, 20.68274], sourceId: '483', coordinateNote: 'Archaeological property reference point.' },
      { id: 'monte-alban', name: 'Monte Albán', coordinates: [-96.76813, 17.04632], sourceId: '415', coordinateNote: 'Monte Albán component, rather than Oaxaca city.' },
    ],
    clues: [
      { id: 'mex-metropolis', targetId: 'teotihuacan', title: 'An ancient planned metropolis', prompt: 'The Pyramids of the Sun and Moon belonged to a city that grew between the 1st and 7th centuries CE. Find the westernmost of the three destinations.', direction: 'Western longitudes are negative: a value near −99° is farther west than −89°.', explanation: 'Teotihuacán developed into a major Mesoamerican city centuries before the Aztec Empire. Its large monuments followed a planned layout. It lies northeast of Mexico City, but west of the two other destinations shown here.' },
      { id: 'mex-yucatan', targetId: 'chichen', title: 'Across to the peninsula', prompt: 'El Castillo and the circular observatory El Caracol stand at a great Maya centre on the Yucatán peninsula. Choose the destination farthest east.', direction: 'Look toward the peninsula that projects northward on Mexico’s eastern side.', explanation: 'Chichén Itzá is on the Yucatán peninsula. Its monuments combine Maya building traditions with influences from central Mexico. It is far east of Teotihuacán and Monte Albán; those sites belong to different regional histories.' },
      { id: 'mex-mountain', targetId: 'monte-alban', title: 'A city shaped from a mountain', prompt: 'A Zapotec capital used terraces, plazas and artificial platforms to reshape a mountain above the Oaxaca valley. Find the southernmost of these three sites.', direction: 'All three are north of the equator. The smallest northern latitude is farthest south.', explanation: 'Monte Albán was a major Zapotec capital in the Oaxaca valley. Its builders transformed the hill into a ceremonial landscape. At about 17° N, it is south of both Teotihuacán and Chichén Itzá.' },
    ],
  },
  KEN: {
    countryId: 'KEN', name: 'Kenya',
    sites: [
      { id: 'mount-kenya', name: 'Mount Kenya', coordinates: [37.31556, -.155], sourceId: '800', coordinateNote: 'Mount Kenya National Park / Natural Forest component reference point, not the summit.' },
      { id: 'lamu', name: 'Lamu Old Town', coordinates: [40.8525, -2.28444], sourceId: '1055', coordinateNote: 'Lamu Old Town property reference point.' },
      { id: 'fort-jesus', name: 'Fort Jesus, Mombasa', coordinates: [39.67944, -4.06278], sourceId: '1295', coordinateNote: 'Fort Jesus property reference point.' },
    ],
    clues: [
      { id: 'ken-highlands', targetId: 'mount-kenya', title: 'Near the equator, above the plains', prompt: 'An ancient extinct volcano rises to 5,199 m. Find the inland destination nearest the equator, rather than either Indian Ocean port.', direction: 'The equator is 0° latitude. Compare proximity to it, not distance from the coast alone.', explanation: 'Mount Kenya is an ancient extinct volcano and Africa’s second-highest peak. Its mountain ecosystem straddles the equator. The map uses UNESCO’s park reference point, slightly south of 0°, rather than claiming that point is the summit.' },
      { id: 'ken-swahili', targetId: 'lamu', title: 'A living Swahili town', prompt: 'Coral-stone buildings and mangrove timber preserve a long-lived Swahili trading settlement on an island. Choose the coastal destination north of Mombasa.', direction: 'North means a less negative latitude here: −2° is north of −4°.', explanation: 'Lamu Old Town is a continuously inhabited Swahili settlement whose architecture reflects Indian Ocean connections. It lies on Lamu Island north of Mombasa. The coast is part of a trading world, not the edge of Kenya’s history.' },
      { id: 'ken-port', targetId: 'fort-jesus', title: 'A contested Indian Ocean port', prompt: 'Portuguese builders constructed this fort in 1593–1596 to protect a port. Locate the coastal destination south of Lamu.', direction: 'Follow the coast southward; do not choose the inland mountain.', explanation: 'Fort Jesus stands in Mombasa. Built by the Portuguese in 1593–1596, it later changed hands, reflecting struggles over Indian Ocean trade. Mombasa is south of Lamu, while Mount Kenya is inland to the northwest.' },
    ],
  },
  KOR: {
    countryId: 'KOR', name: 'South Korea',
    sites: [
      { id: 'changdeokgung', name: 'Changdeokgung, Seoul', coordinates: [126.99111, 37.57889], sourceId: '816', coordinateNote: 'Changdeokgung Palace Complex reference point.' },
      { id: 'gyeongju', name: 'Gyeongju Historic Areas', coordinates: [129.219997, 35.829997], sourceId: '976', coordinateNote: 'Wolseong / Wolsong Belt component.' },
      { id: 'jeju', name: 'Hallasan, Jeju Island', coordinates: [126.52528, 33.35861], sourceId: '1264', coordinateNote: 'Hallasan Natural Reserve component of the Jeju volcanic property.' },
    ],
    clues: [
      { id: 'kor-palace', targetId: 'changdeokgung', title: 'A palace fitted to the hills', prompt: 'A Joseon royal palace built in the 15th century follows its wooded, uneven terrain. Locate the northernmost mainland destination.', direction: 'The higher northern latitude is farther north; the offshore southern island is not the palace.', explanation: 'Changdeokgung in northern Seoul was built during the Joseon dynasty in the 15th century. Its buildings and gardens follow the terrain. It is northwest of Gyeongju and north of the Jeju island destination.' },
      { id: 'kor-silla', targetId: 'gyeongju', title: 'The legacy of Silla', prompt: 'Buddhist sculpture, pagodas and palace remains preserve the culture of the Silla capital. Find the mainland destination southeast of Seoul.', direction: 'Southeast means both lower latitude and higher longitude than Seoul.', explanation: 'Gyeongju was the Silla capital. Its historic areas preserve Buddhist art and the remains of temples and palaces, especially from the 7th–10th centuries. This marker locates the Wolseong area, southeast of Seoul.' },
      { id: 'kor-volcano', targetId: 'jeju', title: 'An island shaped by eruptions', prompt: 'A volcanic heritage landscape includes lava tubes and Hallasan’s crater. Choose the offshore destination south of the Korean peninsula.', direction: 'Find the southern island. Its latitude is lower than either mainland destination.', explanation: 'Jeju’s volcanic property includes lava tubes, a tuff cone and Hallasan Natural Reserve. The marker locates the Hallasan component on Jeju Island, south of the mainland; it does not represent every part of the serial property.' },
    ],
  },
};

export function dispatchOrder<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let state = seed >>> 0;
  for (let index = result.length - 1; index > 0; index--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swap = Math.floor((state / 4294967296) * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export type DispatchTurn = { clueId: string; retry: boolean };
export type DispatchAnswer = { clueId: string; siteId: string; correct: boolean; retry: boolean };
export type DispatchRun = {
  seed: number; queue: DispatchTurn[]; index: number; answers: DispatchAnswer[];
  selection: string | null; complete: boolean;
};
export function createDispatch(pack: DispatchPack, seed: number): DispatchRun {
  return { seed, queue: dispatchOrder(pack.clues, seed).map(clue => ({ clueId: clue.id, retry: false })), index: 0, answers: [], selection: null, complete: false };
}
export function answerDispatch(pack: DispatchPack, run: DispatchRun, siteId: string): DispatchRun {
  if (run.complete || run.selection || !pack.sites.some(site => site.id === siteId)) return run;
  const turn = run.queue[run.index];
  const clue = pack.clues.find(item => item.id === turn?.clueId);
  if (!clue) return run;
  const correct = siteId === clue.targetId;
  const queue = !correct && !turn.retry ? [...run.queue, { clueId: clue.id, retry: true }] : run.queue;
  return { ...run, queue, selection: siteId, answers: [...run.answers, { clueId: clue.id, siteId, correct, retry: turn.retry }] };
}
export function advanceDispatch(run: DispatchRun): DispatchRun {
  if (!run.selection || run.complete) return run;
  if (run.index === run.queue.length - 1) return { ...run, complete: true };
  return { ...run, index: run.index + 1, selection: null };
}
export function dispatchScore(run: DispatchRun) {
  return run.answers.filter(answer => answer.correct && !answer.retry).length;
}
