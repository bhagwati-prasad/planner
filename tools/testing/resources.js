// @ts-check
// A page script that keeps track of what Strata's UI code holds in the browser, for the tests of
// task 0502 (eng §11: "Listeners and subscriptions are created in connectedCallback with an
// AbortController signal and released in disconnectedCallback. No timer outlives its element."):
// event listeners, pending timers and animation frames, and observers still observing. Only what
// code under packages/ui/src or packages/graph/src registers counts, found from the call stack, so
// the test runner's and the harness's own do not.
//
//   await page.addInitScript(TRACK_RESOURCES)
//   await page.evaluate(() => window.trackedResources(element))
//
// trackedResources(element) lists listeners whose target can outlive the element: the window,
// the document, a target that is not a node, or a node in the page outside the element. Listeners
// on the element's own nodes, through its shadow roots, go with it; `own` counts those on its
// nodes in the page, so a test can see them pile up when it is mounted again.

/** Page script: wraps addEventListener, timers, animation frames and observers, from the first byte on. */
export const TRACK_RESOURCES = `(() => {
  const FROM = /\\/packages\\/(ui|graph)\\/src\\//
  const ours = () => FROM.test(String(new Error().stack))
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  const captureOf = options => (typeof options === 'boolean' ? options : !!options?.capture)
  const listeners = new Set()
  const find = (target, type, fn, capture) => {
    for (const entry of listeners)
      if (entry.target === target && entry.type === type && entry.fn === fn && entry.capture === capture)
        return entry
    return null
  }
  EventTarget.prototype.addEventListener = function (type, fn, options) {
    add.call(this, type, fn, options)
    const signal = typeof options === 'object' ? options?.signal : undefined
    if (!fn || signal?.aborted || !ours()) return
    const capture = captureOf(options)
    if (find(this, type, fn, capture)) return
    const entry = { target: this, type, fn, capture }
    listeners.add(entry)
    if (signal) add.call(signal, 'abort', () => listeners.delete(entry), { once: true })
    if (options?.once) add.call(this, type, () => listeners.delete(entry), { once: true, capture })
  }
  EventTarget.prototype.removeEventListener = function (type, fn, options) {
    remove.call(this, type, fn, options)
    const entry = find(this, type, fn, captureOf(options))
    if (entry) listeners.delete(entry)
  }

  /** Pending callbacks of one kind: setTimeout, setInterval or requestAnimationFrame. */
  const pending = (start, stop, repeats) => {
    const ids = new Set()
    const startOriginal = window[start]
    const stopOriginal = window[stop]
    window[start] = function (fn, ...rest) {
      if (!ours() || typeof fn !== 'function') return startOriginal.call(window, fn, ...rest)
      const id = startOriginal.call(
        window,
        (...args) => {
          if (!repeats) ids.delete(id)
          fn(...args)
        },
        ...rest
      )
      ids.add(id)
      return id
    }
    window[stop] = function (id) {
      ids.delete(id)
      return stopOriginal.call(window, id)
    }
    return ids
  }
  const timers = pending('setTimeout', 'clearTimeout', false)
  const intervals = pending('setInterval', 'clearInterval', true)
  const frames = pending('requestAnimationFrame', 'cancelAnimationFrame', false)

  const observers = new Set()
  for (const name of ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']) {
    const Base = window[name]
    if (!Base) continue
    window[name] = class extends Base {
      #ours = ours()
      observe(...args) {
        super.observe(...args)
        if (this.#ours) observers.add(this)
      }
      disconnect() {
        super.disconnect()
        observers.delete(this)
      }
    }
  }

  const describe = target =>
    target === window
      ? 'window'
      : target === document
        ? 'document'
        : target instanceof Element
          ? target.localName + (target.classList.length ? '.' + target.classList[0] : '')
          : target?.constructor?.name ?? String(target)
  /** Whether a node is an element or inside it, through shadow roots. */
  const inside = (node, element) => {
    for (let n = node; n; n = n.parentNode ?? n.host) if (n === element) return true
    return false
  }
  /** Whether a listener sits on one of the element's own nodes in the page. */
  const owned = (entry, element) =>
    entry.target instanceof Node && entry.target.isConnected && inside(entry.target, element)
  window.trackedResources = element => ({
    listeners: [...listeners]
      .filter(
        e =>
          !(e.target instanceof Node) ||
          e.target === document ||
          (e.target.isConnected && !inside(e.target, element))
      )
      .map(e => describe(e.target) + ' ' + e.type)
      .sort(),
    own: [...listeners].filter(e => owned(e, element)).length,
    timers: timers.size + intervals.size,
    frames: frames.size,
    observers: observers.size,
  })
})()
`
