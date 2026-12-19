// Réglages par défaut et fonctions partagées par la page, le popup et les options.
const ZEN = {
  DEFAULTS: {
    enabled: true,
    keywords: [
      'Avengers',
      'Doomsday',
      'Secret Wars',
      'Doctor Doom',
      'Dr Doom',
      'Docteur Fatalis',
      'Fatalis',
      'Victor Von Doom',
      'Battleworld'
    ],
    pausedSites: [],
    country: 'CI'
  },

  // Sites de vidéo : l'extension y propose de flouter toute la page.
  VIDEO_SITES: [
    'youtube.com', 'dailymotion.com', 'vimeo.com', 'twitch.tv', 'tiktok.com',
    'netflix.com', 'primevideo.com', 'disneyplus.com', 'canalplus.com'
  ],

  load() {
    return chrome.storage.sync.get(ZEN.DEFAULTS)
  },

  // Minuscules, sans accents, apostrophes droites.
  normalize(text) {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2018\u2019]/g, "'")
      .toLowerCase()
  },

  // Une seule expression pour tous les mots-clés, sur mots entiers.
  // « secret wars » trouve aussi « Secret-Wars » et « secret  wars ».
  buildRegex(keywords) {
    const parts = keywords
      .map(k => ZEN.normalize(k).trim())
      .filter(Boolean)
      .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s\-_.]+/g, '[\\s\\-_.]+'))
    if (!parts.length) return null
    return new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})(?![\\p{L}\\p{N}])`, 'u')
  },

  isPaused(host, pausedSites) {
    return pausedSites.some(site => host === site || host.endsWith('.' + site))
  }
}
