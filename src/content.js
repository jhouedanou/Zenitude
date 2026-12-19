(() => {
  const ATTR = 'data-zenitude'
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'TEMPLATE'])
  // Une carte entière (vignette + titre) est masquée si elle reste courte.
  const CARDS = [
    'article', 'li', '[role="article"]', '[role="listitem"]', 'figure',
    'ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-compact-video-renderer',
    'ytd-grid-video-renderer', 'ytd-comment-thread-renderer', 'yt-lockup-view-model',
    'shreddit-post', 'shreddit-comment'
  ].join(',')
  const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,blockquote,figcaption,summary,dd,dt,td,th,caption,label,a,button'
  const CARD_MAX_TEXT = 1200
  const ATTRIBUTES = ['alt', 'title', 'aria-label']

  let regex = null
  let active = false
  const queue = new Set()
  let timer = null

  const matches = text => !!text && text.length > 2 && regex.test(ZEN.normalize(text))

  function targetFor(el) {
    const card = el.closest(CARDS)
    if (card && card.textContent.length <= CARD_MAX_TEXT) return card
    const block = el.closest(BLOCKS) || el
    return block === document.body || block === document.documentElement ? null : block
  }

  function hide(el, textNode) {
    if (!el || el.closest(`[${ATTR}]`)) return
    let target = targetFor(el)
    if (!target && textNode) {
      // Texte posé directement dans <body> : on l'entoure pour ne pas flouter toute la page.
      target = document.createElement('span')
      textNode.replaceWith(target)
      target.append(textNode)
    }
    if (target) target.setAttribute(ATTR, 'hidden')
  }

  function editable(el) {
    return SKIP.has(el.tagName) || el.isContentEditable
  }

  function scan(root) {
    if (!root.isConnected) return
    if (root.nodeType === Node.TEXT_NODE) {
      const parent = root.parentElement
      if (parent && !editable(parent) && matches(root.nodeValue)) hide(parent, root)
      return
    }
    if (root.nodeType !== Node.ELEMENT_NODE || editable(root)) return

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const found = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      if (parent && !editable(parent) && matches(node.nodeValue)) found.push(node)
    }
    for (const node of found) hide(node.parentElement, node)

    const withAttributes = [root, ...root.querySelectorAll('[alt],[title],[aria-label]')]
    for (const el of withAttributes) {
      if (ATTRIBUTES.some(name => matches(el.getAttribute(name)))) hide(el)
    }
  }

  // Les sites comme YouTube réutilisent les mêmes blocs pour un autre contenu.
  function dropStale() {
    for (const el of document.querySelectorAll(`[${ATTR}]`)) {
      const inside = [el, ...el.querySelectorAll('[alt],[title],[aria-label]')]
      const still = matches(el.textContent) ||
        inside.some(node => ATTRIBUTES.some(name => matches(node.getAttribute(name))))
      if (!still) el.removeAttribute(ATTR)
    }
  }

  function flush() {
    timer = null
    if (!active) return queue.clear()
    const nodes = [...queue]
    queue.clear()
    dropStale()
    for (const node of nodes) scan(node)
  }

  function enqueue(node) {
    queue.add(node)
    if (!timer) timer = setTimeout(flush, 120)
  }

  const observer = new MutationObserver(mutations => {
    if (!active) return
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach(enqueue)
      else if (m.target.nodeType === Node.TEXT_NODE) enqueue(m.target)
      else enqueue(m.target)
    }
  })

  function clear() {
    for (const el of document.querySelectorAll(`[${ATTR}]`)) el.removeAttribute(ATTR)
  }

  async function start() {
    const settings = await ZEN.load()
    regex = ZEN.buildRegex(settings.keywords)
    active = settings.enabled && !!regex && !ZEN.isPaused(location.hostname, settings.pausedSites)
    clear()
    if (active && document.documentElement) scan(document.documentElement)
  }

  observer.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES
  })

  // Un clic sur un bloc masqué l'affiche, sans suivre le lien qu'il contient.
  document.addEventListener('click', event => {
    const el = event.target instanceof Element && event.target.closest(`[${ATTR}="hidden"]`)
    if (!el) return
    event.preventDefault()
    event.stopImmediatePropagation()
    el.setAttribute(ATTR, 'shown')
  }, true)

  // Le choix du pays dans le popup ne doit pas remasquer les blocs déjà affichés.
  chrome.storage.onChanged.addListener(changes => {
    if (changes.enabled || changes.keywords || changes.pausedSites) start()
  })

  if (window === window.top) {
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
      if (message?.type !== 'zenitude-status') return
      respond({
        host: location.hostname,
        active,
        count: document.querySelectorAll(`[${ATTR}="hidden"]`).length
      })
    })
  }

  start()
})()
