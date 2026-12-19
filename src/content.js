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

  // Sur un site de vidéo, une fenêtre propose de flouter toute la page :
  // l'extension ne peut pas lire ce qui est dit ou montré dans la vidéo.
  const PAGE_ATTR = 'data-zenitude-page'
  const top = window === window.top
  let prompt = null
  let promptUrl = location.href
  let dismissed = false

  const pageBlurred = () => document.documentElement.getAttribute(PAGE_ATTR) === 'blurred'

  function isVideoPage() {
    return ZEN.isPaused(location.hostname, ZEN.VIDEO_SITES) || !!document.querySelector('video')
  }

  function setPageBlur(on) {
    if (on) {
      document.documentElement.setAttribute(PAGE_ATTR, 'blurred')
      for (const video of document.querySelectorAll('video')) video.pause()
    } else {
      document.documentElement.removeAttribute(PAGE_ATTR)
    }
  }

  function buildPrompt() {
    const host = document.createElement('zenitude-prompt')
    host.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647'
    const root = host.attachShadow({ mode: 'closed' })
    root.innerHTML = `<style>
      div { width: 280px; padding: 16px; border-radius: 4px; background: #111522; color: #f3eee5;
        font: 400 14px/1.45 system-ui, "Segoe UI", Roboto, Arial, sans-serif; }
      p { margin: 0 0 12px; }
      button { font: inherit; cursor: pointer; border: 0; border-radius: 4px; }
      #main { padding: 8px 16px; background: #e0a083; color: #111522; font-weight: 700; }
      #skip { margin-left: 12px; padding: 0; background: none; color: #e0a083; text-decoration: underline; }
      button:focus-visible { outline: 2px solid #f3eee5; outline-offset: 2px; }
    </style><div role="dialog" aria-label="Zenitude"><p></p><button id="main"></button><button id="skip"></button></div>`
    const text = root.querySelector('p')
    const main = root.getElementById('main')
    const skip = root.getElementById('skip')
    skip.textContent = chrome.i18n.getMessage('ignore')
    main.addEventListener('click', () => { setPageBlur(!pageBlurred()); updatePrompt() })
    skip.addEventListener('click', () => { dismissed = true; updatePrompt() })
    return { host, text, main, skip }
  }

  function updatePrompt() {
    if (!top || !document.documentElement) return
    if (location.href !== promptUrl) {
      // Nouvelle page sur un site qui ne recharge pas (YouTube) : on repart de zéro.
      promptUrl = location.href
      dismissed = false
      setPageBlur(false)
    }
    if (!active) setPageBlur(false)
    const blurred = pageBlurred()
    const count = document.querySelectorAll(`[${ATTR}="hidden"]`).length
    const show = active && (blurred || (!dismissed && count > 0 && isVideoPage()))
    if (!show) {
      prompt?.host.remove()
      return
    }
    prompt ??= buildPrompt()
    prompt.text.textContent = chrome.i18n.getMessage(blurred ? 'pageBlurred' : 'pagePrompt')
    prompt.main.textContent = chrome.i18n.getMessage(blurred ? 'showPage' : 'blurPage')
    prompt.skip.hidden = blurred
    if (!prompt.host.isConnected) document.documentElement.append(prompt.host)
  }

  function flush() {
    timer = null
    if (!active) return queue.clear()
    const nodes = [...queue]
    queue.clear()
    dropStale()
    for (const node of nodes) scan(node)
    updatePrompt()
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
    updatePrompt()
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
    updatePrompt()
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
