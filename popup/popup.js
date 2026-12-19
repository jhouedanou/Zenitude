const t = (key, ...args) => chrome.i18n.getMessage(key, args.map(String))
const $ = id => document.getElementById(id)
const french = chrome.i18n.getMessage('@@ui_locale').startsWith('fr')
const JUSTWATCH = 'https://www.justwatch.com'

for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n)

// Onglets
for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => {
    for (const other of document.querySelectorAll('[role="tab"]')) {
      const selected = other === tab
      other.setAttribute('aria-selected', selected)
      $(other.getAttribute('aria-controls')).hidden = !selected
    }
  })
}

$('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage())

// Spoilers
async function pageStatus() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    return await chrome.tabs.sendMessage(tab.id, { type: 'zenitude-status' })
  } catch {
    return null
  }
}

async function showSpoilers() {
  const settings = await ZEN.load()
  const status = await pageStatus()
  $('enabled').checked = settings.enabled

  if (!status) {
    $('pause-row').hidden = true
    $('count').textContent = t('noPage')
    return
  }
  const host = status.host.replace(/^www\./, '')
  $('pause-row').hidden = !host
  $('pause-text').textContent = t('pauseOn', host)
  $('paused').checked = ZEN.isPaused(status.host, settings.pausedSites)
  $('paused').dataset.host = host
  $('count').textContent =
    status.count === 0 ? t('countNone') : status.count === 1 ? t('countOne') : t('countMany', status.count)
}

$('enabled').addEventListener('change', async event => {
  await chrome.storage.sync.set({ enabled: event.target.checked })
  setTimeout(showSpoilers, 300)
})

$('paused').addEventListener('change', async event => {
  const host = event.target.dataset.host
  const { pausedSites } = await ZEN.load()
  const next = pausedSites.filter(site => site !== host)
  if (event.target.checked) next.push(host)
  await chrome.storage.sync.set({ pausedSites: next })
  setTimeout(showSpoilers, 300)
})

// Où regarder
const KINDS = { sub: 'kindSub', free: 'kindFree', rent: 'kindRent', buy: 'kindBuy', cinema: 'kindCinema' }

function showCountry(vod, code) {
  const country = vod.countries.find(c => c.code === code) || vod.countries[0]
  const list = $('titles')
  list.replaceChildren()
  $('search-row').hidden = !country.covered

  if (!country.covered) {
    const p = document.createElement('p')
    p.textContent = t('notCovered')
    list.append(p)
    return
  }
  $('search').href = JUSTWATCH + country.search

  for (const title of vod.titles) {
    const entry = country.titles[title.id]
    const h2 = document.createElement('h2')
    h2.textContent = french ? title.fr : title.en
    const p = document.createElement('p')
    if (!entry.offers.length) {
      p.textContent = t('noOffer')
    } else {
      const text = entry.offers
        .map(o => `${o.service} (${o.kinds.map(k => t(KINDS[k])).join(', ')})`)
        .join(', ')
      if (entry.path) {
        const a = document.createElement('a')
        a.href = JUSTWATCH + entry.path
        a.target = '_blank'
        a.rel = 'noopener'
        a.textContent = text
        p.append(a)
      } else {
        p.textContent = text
      }
    }
    list.append(h2, p)
  }
}

async function showWatch() {
  const vod = await (await fetch(chrome.runtime.getURL('data/vod.json'))).json()
  const settings = await ZEN.load()
  const select = $('country')
  const names = vod.countries
    .map(c => ({ code: c.code, name: french ? c.fr : c.en }))
    .sort((a, b) => a.name.localeCompare(b.name, french ? 'fr' : 'en'))
  for (const { code, name } of names) select.add(new Option(name, code))
  select.value = settings.country
  select.addEventListener('change', () => {
    chrome.storage.sync.set({ country: select.value })
    showCountry(vod, select.value)
  })
  const date = new Date(vod.checkedOn).toLocaleDateString(french ? 'fr-FR' : 'en-GB', { dateStyle: 'long' })
  $('checked').textContent = t('checkedOn', date)
  showCountry(vod, select.value)
}

showSpoilers()
showWatch()
