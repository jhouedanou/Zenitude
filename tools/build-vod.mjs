// Reconstruit data/vod.json à partir de JustWatch. Usage : node tools/build-vod.mjs
import { writeFile } from 'node:fs/promises'

const AFRICA = {
  DZ: ['Algérie', 'Algeria'], AO: ['Angola', 'Angola'], BJ: ['Bénin', 'Benin'], BW: ['Botswana', 'Botswana'],
  BF: ['Burkina Faso', 'Burkina Faso'], BI: ['Burundi', 'Burundi'], CV: ['Cap-Vert', 'Cape Verde'],
  CM: ['Cameroun', 'Cameroon'], CF: ['Centrafrique', 'Central African Republic'], TD: ['Tchad', 'Chad'],
  KM: ['Comores', 'Comoros'], CD: ['RD Congo', 'DR Congo'], CG: ['Congo', 'Congo'],
  CI: ["Côte d'Ivoire", 'Ivory Coast'], DJ: ['Djibouti', 'Djibouti'], EG: ['Égypte', 'Egypt'],
  GQ: ['Guinée équatoriale', 'Equatorial Guinea'], ER: ['Érythrée', 'Eritrea'], SZ: ['Eswatini', 'Eswatini'],
  ET: ['Éthiopie', 'Ethiopia'], GA: ['Gabon', 'Gabon'], GM: ['Gambie', 'Gambia'], GH: ['Ghana', 'Ghana'],
  GN: ['Guinée', 'Guinea'], GW: ['Guinée-Bissau', 'Guinea-Bissau'], KE: ['Kenya', 'Kenya'],
  LS: ['Lesotho', 'Lesotho'], LR: ['Liberia', 'Liberia'], LY: ['Libye', 'Libya'], MG: ['Madagascar', 'Madagascar'],
  MW: ['Malawi', 'Malawi'], ML: ['Mali', 'Mali'], MR: ['Mauritanie', 'Mauritania'], MU: ['Maurice', 'Mauritius'],
  MA: ['Maroc', 'Morocco'], MZ: ['Mozambique', 'Mozambique'], NA: ['Namibie', 'Namibia'], NE: ['Niger', 'Niger'],
  NG: ['Nigeria', 'Nigeria'], RW: ['Rwanda', 'Rwanda'], ST: ['Sao Tomé-et-Principe', 'Sao Tome and Principe'],
  SN: ['Sénégal', 'Senegal'], SC: ['Seychelles', 'Seychelles'], SL: ['Sierra Leone', 'Sierra Leone'],
  SO: ['Somalie', 'Somalia'], ZA: ['Afrique du Sud', 'South Africa'], SS: ['Soudan du Sud', 'South Sudan'],
  SD: ['Soudan', 'Sudan'], TZ: ['Tanzanie', 'Tanzania'], TG: ['Togo', 'Togo'], TN: ['Tunisie', 'Tunisia'],
  UG: ['Ouganda', 'Uganda'], ZM: ['Zambie', 'Zambia'], ZW: ['Zimbabwe', 'Zimbabwe']
}

const TITLES = [
  { id: 'loki', query: 'Loki', year: 2021, type: 'SHOW', fr: 'Loki (série)', en: 'Loki (series)' },
  { id: 'infinity-war', query: 'Avengers Infinity War', year: 2018, type: 'MOVIE', fr: 'Avengers: Infinity War', en: 'Avengers: Infinity War' },
  { id: 'endgame', query: 'Avengers Endgame', year: 2019, type: 'MOVIE', fr: 'Avengers: Endgame', en: 'Avengers: Endgame' },
  { id: 'shang-chi', query: 'Shang-Chi Legend of the Ten Rings', year: 2021, type: 'MOVIE', fr: 'Shang-Chi et la Légende des Dix Anneaux', en: 'Shang-Chi and the Legend of the Ten Rings' },
  { id: 'thunderbolts', query: 'Thunderbolts', year: 2025, type: 'MOVIE', fr: 'Thunderbolts*', en: 'Thunderbolts*' },
  { id: 'fantastic-four', query: 'Fantastic Four First Steps', year: 2025, type: 'MOVIE', fr: 'Les 4 Fantastiques : Premiers pas', en: 'The Fantastic Four: First Steps' },
  { id: 'doomsday', query: 'Avengers Doomsday', year: 2026, type: 'MOVIE', fr: 'Avengers: Doomsday', en: 'Avengers: Doomsday' }
]

const QUERY = `query S($country: Country!, $language: Language!, $q: String!) {
  popularTitles(country: $country, first: 8, filter: {searchQuery: $q}) {
    edges { node { objectType
      content(country: $country, language: $language) { title originalReleaseYear fullPath }
      offers(country: $country, platform: WEB) { monetizationType package { clearName } }
    } }
  }
}`

async function ask(country, q) {
  const res = await fetch('https://apis.justwatch.com/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' },
    body: JSON.stringify({ query: QUERY, variables: { country, language: 'en', q } })
  })
  return res.json()
}

// Le chemin de recherche change selon la langue du pays sur JustWatch.
async function searchPath(code) {
  for (const word of ['search', 'recherche', 'buscar', 'busca']) {
    const path = `/${code.toLowerCase()}/${word}`
    const res = await fetch(`https://www.justwatch.com${path}?q=loki`, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'manual' })
    if (res.status === 200) return path
  }
  return `/${code.toLowerCase()}`
}

const KIND = { FLATRATE: 'sub', FREE: 'free', ADS: 'free', RENT: 'rent', BUY: 'buy', CINEMA: 'cinema' }
const out = { source: 'JustWatch', checkedOn: new Date().toISOString().slice(0, 10), titles: TITLES.map(({ id, fr, en }) => ({ id, fr, en })), countries: [] }

for (const [code, [fr, en]] of Object.entries(AFRICA)) {
  const entry = { code, fr, en, covered: true, titles: {} }
  for (const t of TITLES) {
    const json = await ask(code, t.query)
    if (json.errors) { entry.covered = false; break }
    const node = json.data.popularTitles.edges.map(e => e.node)
      .find(n => n.objectType === t.type && n.content.originalReleaseYear === t.year)
    if (!node) { entry.titles[t.id] = { offers: [] }; continue }
    const offers = {}
    for (const o of node.offers) {
      const kind = KIND[o.monetizationType]
      if (!kind) continue
      ;(offers[o.package.clearName] ??= new Set()).add(kind)
    }
    entry.titles[t.id] = {
      path: node.content.fullPath || undefined,
      offers: Object.entries(offers).map(([service, kinds]) => ({ service, kinds: [...kinds].sort() }))
    }
  }
  if (!entry.covered) delete entry.titles
  else entry.search = await searchPath(code)
  out.countries.push(entry)
  console.error(code, entry.covered ? JSON.stringify(entry.titles) : 'non couvert')
}

out.countries.sort((a, b) => a.fr.localeCompare(b.fr, 'fr'))
await writeFile(new URL('../data/vod.json', import.meta.url), JSON.stringify(out, null, 2) + '\n')
