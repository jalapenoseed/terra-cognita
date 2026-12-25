// Where you can go. A country's words, people and places are only fetched when you travel there.
export const COUNTRIES = [
  { id: 'mx', name: 'Mexico', lang: 'Spanish', town: 'Veracruz and Xalapa', at: [-96.4, 19.3], iso: 'MEX', c: '#2f7a48', line: 'Carry a chili seed from the sea up to the town it’s named after.' },
  { id: 'br', name: 'Brazil', lang: 'Portuguese', town: 'Salvador, Bahia', at: [-38.5, -12.97], iso: 'BRA', c: '#dd9f24', line: 'Find the drums, the ribbons and the hottest pepper in a city on two levels.' },
  { id: 'jp', name: 'Japan', lang: 'Japanese', town: 'Nagasaki', at: [129.87, 32.75], iso: 'JPN', c: '#b3301c', line: 'Fly a kite and follow the cats through the harbor where Japan met the world.' },
];
const got = {};
export const pack = id => got[id] ||= ({ mx: () => import('./mx/pack.js'), br: () => import('./br/pack.js'), jp: () => import('./jp/pack.js') })[id]().then(m => m.default);
