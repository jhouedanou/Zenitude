const t = key => chrome.i18n.getMessage(key)
const $ = id => document.getElementById(id)
const lines = text => [...new Set(text.split('\n').map(line => line.trim()).filter(Boolean))]

for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n)
document.title = t('optionsTitle')

// « https://www.exemple.com/page » devient « exemple.com ».
const host = value => value.replace(/^[a-z]+:\/\//i, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/^www\./, '').toLowerCase()

async function show() {
  const settings = await ZEN.load()
  $('keywords').value = settings.keywords.join('\n')
  $('sites').value = settings.pausedSites.join('\n')
}

$('save').addEventListener('click', async () => {
  await chrome.storage.sync.set({
    keywords: lines($('keywords').value),
    pausedSites: lines($('sites').value).map(host).filter(Boolean)
  })
  await show()
  $('status').textContent = t('saved')
})

$('reset').addEventListener('click', () => {
  $('keywords').value = ZEN.DEFAULTS.keywords.join('\n')
  $('status').textContent = ''
})

show()
