// @ts-check
/**
 * Base class and helpers for the shell's Web Components (eng §11). Elements receive the strata
 * facade and the shell through properties (`element.strata`, `element.shell`) set by
 * <strata-app>, so any element can be swapped for another that follows the same contract
 * (spec §18 "Swappable UI").
 *
 * DOM is built with `h()`: text always goes through textContent, never innerHTML, so names
 * and descriptions typed by users cannot inject markup. Styles are adopted stylesheets, never
 * style attributes, so the served CSP of eng §16 needs no 'unsafe-inline'.
 */
import { StrataError } from '../../../facade/src/index.js'
import { TOKENS_CSS as GENERATED_TOKENS_CSS } from '../tokens.js'

/**
 * Creates an element. Attributes starting with `on` become listeners; `class` and other
 * attributes are set as given, except `style`, which fails with INVALID (eng §11: style with the
 * element's CSS); children may be strings, nodes, arrays or null.
 * @param {string} tag
 * @param {Record<string, any>|null} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 * @example h('button', { class: 'primary', onclick: save }, 'Save')
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null || value === false) continue
    if (key.startsWith('on') && typeof value === 'function')
      el.addEventListener(key.slice(2).toLowerCase(), value)
    else if (key === 'style')
      throw new StrataError(
        'INVALID',
        'h() sets no style attribute: style an element with its CSS (eng §11)'
      )
    else if (key === 'dataset') Object.assign(el.dataset, value)
    else if (key === 'value' && 'value' in el) /** @type {any} */ (el).value = value
    else if (key === 'checked' && 'checked' in el) /** @type {any} */ (el).checked = !!value
    else el.setAttribute(key, value === true ? '' : String(value))
  }
  append(el, children)
  return el
}

/**
 * Replaces an element's children, skipping null, undefined and false and flattening arrays
 * (unlike replaceChildren, which would print "null").
 * @param {Element} el
 * @param {...any} children
 */
export function fill(el, ...children) {
  el.replaceChildren()
  append(el, children)
  return el
}

function append(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    if (Array.isArray(child)) append(el, child)
    else el.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
}

/** @type {WeakMap<Document, Map<string, CSSStyleSheet>>} stylesheets by document, then CSS */
const SHEETS = new WeakMap()

/**
 * Styles a shadow root or document with CSS, as a constructable stylesheet that every root
 * with the same CSS shares. Unlike a <style> element, it needs no 'unsafe-inline' in the CSP
 * of eng §16.
 * @param {Document|ShadowRoot} root
 * @param {string} css
 * @example adoptStyles(element.shadowRoot, ':host { display: block; }')
 */
export function adoptStyles(root, css) {
  const doc = /** @type {Document} */ (root.ownerDocument ?? root)
  // A document with no window renders nothing, and takes no other document's stylesheet.
  const View = /** @type {any} */ (doc.defaultView)
  if (!View) return
  let sheets = SHEETS.get(doc)
  if (!sheets) SHEETS.set(doc, (sheets = new Map()))
  let sheet = sheets.get(css)
  if (!sheet) {
    /** @type {CSSStyleSheet} */
    const created = new View.CSSStyleSheet()
    created.replaceSync(css)
    sheets.set(css, (sheet = created))
  }
  if (!root.adoptedStyleSheets.includes(sheet))
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
}

/**
 * Design tokens (design system §3, §15): the generated tokens, with the names the shell's
 * elements used before them mapped onto the semantic tokens, so every theme reaches them. Their
 * selectors are on :root, so they are adopted on the document, where every shadow root inherits
 * them.
 */
export const TOKENS_CSS = `${GENERATED_TOKENS_CSS}
:root {
  --st-font: var(--st-type-body);
  --st-mono: 400 12px/16px var(--st-font-mono);
  --st-radius: var(--st-radius-md);
  --st-bg: var(--st-color-bg-canvas);
  --st-panel: var(--st-color-bg-surface);
  --st-field: var(--st-color-bg-raised);
  --st-line: var(--st-color-border-default);
  --st-text: var(--st-color-text-primary);
  --st-muted: var(--st-color-text-secondary);
  --st-accent: var(--st-color-accent);
  --st-accent-soft: var(--st-color-accent-subtle);
  --st-on-accent: var(--st-color-text-on-accent);
  --st-danger: var(--st-color-danger-text);
  --st-warn: var(--st-color-warning-text);
  --st-warn-soft: var(--st-color-warning-bg);
  --st-success: var(--st-color-success-text);
  --st-shadow: var(--st-elevation-1);
  --st-shadow-lg: var(--st-elevation-2);
  --st-scrim: var(--st-color-scrim);
}
`

/** Styles every shell element shares, from the tokens the document carries. */
export const BASE_CSS = `
:host { display: block; box-sizing: border-box; color: var(--st-text); font: var(--st-font); }
*, *::before, *::after { box-sizing: inherit; }
button, input, select, textarea { font: inherit; color: inherit; }
button { background: transparent; border: 1px solid var(--st-line); border-radius: var(--st-radius); padding: 3px 8px; cursor: pointer; }
button:hover:not(:disabled) { border-color: var(--st-accent); }
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--st-accent); outline-offset: 1px; }
button:disabled { opacity: 0.45; cursor: default; }
button.primary { background: var(--st-accent); border-color: var(--st-accent); color: var(--st-on-accent); }
button.ghost { border-color: transparent; }
input, select, textarea { background: var(--st-field); border: 1px solid var(--st-line); border-radius: var(--st-radius); padding: 3px 6px; min-width: 0; }
textarea { resize: vertical; }
h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--st-muted); margin: 12px 0 6px; font-weight: 600; }
.muted { color: var(--st-muted); }
.row { display: flex; gap: 6px; align-items: center; }
.grow { flex: 1; min-width: 0; }
.error { color: var(--st-danger); }
.empty { color: var(--st-muted); padding: 12px; text-align: center; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`

/** The template an element's shadow root starts from: one container, exposed as `part="content"`. */
const BASE_TEMPLATE = document.createElement('template')
BASE_TEMPLATE.innerHTML = '<div class="content" part="content"></div>'

/**
 * The base of every shell element (eng §11): an open shadow root cloned from the class's
 * template, with the shared and the class's stylesheets adopted and the design tokens on the
 * document; and, while it is in the page and has `strata` and `shell`, the subscriptions,
 * listeners, frames, timers and waits it makes through `subscribe()`, `listen()`, `on()`,
 * `cleanup()`, `frame()`, `later()` and `wait()`, every one of them released when it leaves the
 * page. Put back, it subscribes and renders again.
 * @example
 * class MyInspector extends StrataElement {
 *   subscribe(strata, shell) {
 *     return [shell.on('selection', () => this.invalidate())]
 *   }
 *   update() {
 *     this.content.textContent = `${this.shell.selection.length} selected`
 *   }
 * }
 * define('my-inspector', MyInspector)
 */
export class StrataElement extends HTMLElement {
  /** @type {import('../../../facade/src/index.js').Strata|null} */
  #strata = null
  /** @type {import('./shell.js').Shell|null} */
  #shell = null
  /** @type {(() => void)[]} what to undo when the element leaves the page */
  #disposers = []
  /** @type {AbortController|null} */
  #abort = null
  /** @type {Set<number>} */
  #frames = new Set()
  /** @type {Set<ReturnType<typeof setTimeout>>} */
  #timers = new Set()
  /** @type {Set<(done: boolean) => void>} waits still running, settled when it leaves */
  #waits = new Set()
  /** @type {CSSStyleSheet|null} */
  #sheet = null
  /** @type {Document|null} the document whose stylesheets the shadow root holds */
  #doc = null
  /**
   * The class the element was made as. Its own code reads this rather than `this.constructor`,
   * because Firefox gives an element moved into another window's document that window's prototype.
   * @type {typeof StrataElement}
   */
  #ctor
  #live = false
  #scheduled = false

  /** CSS every element of the class shares, adopted after `baseCss`. */
  static css = ''
  /** CSS every shell element shares; a class may opt out with ''. */
  static baseCss = BASE_CSS
  /** The template the shadow root is cloned from; its `.content` becomes `this.content`. */
  static template = BASE_TEMPLATE
  /**
   * Properties a page may set before the element is defined, which then hide its accessors; when
   * it is put in the page they go through the accessors, in this order.
   */
  static properties = ['shell', 'strata']
  /**
   * Whether the element works without the facade and the shell, as a kit control does: it then
   * subscribes and renders as soon as it is in the page, and `subscribe` gets them if it has them.
   */
  static standalone = false
  /**
   * Whether focusing the element focuses the first focusable part of its shadow root, as a kit
   * control whose button, field or thumb takes its keys wants.
   */
  static delegatesFocus = false

  constructor() {
    super()
    this.#ctor = /** @type {typeof StrataElement} */ (this.constructor)
    const root = this.attachShadow({ mode: 'open', delegatesFocus: this.#ctor.delegatesFocus })
    this.#adoptStyles()
    root.append(this.#ctor.template.content.cloneNode(true))
    /** The element's container, `part="content"`, from its template. @type {HTMLElement} */
    this.content = /** @type {HTMLElement} */ (root.querySelector('.content'))
  }

  get strata() {
    return this.#strata
  }
  set strata(value) {
    this.#strata = value
    this.#start()
  }

  get shell() {
    return this.#shell
  }
  set shell(value) {
    this.#shell = value
    this.#start()
  }

  /**
   * Aborted when the element leaves the page; listeners given it go with it.
   * @returns {AbortSignal}
   * @example fetchPreview(url, { signal: this.signal })
   */
  get signal() {
    return (this.#abort ??= new AbortController()).signal
  }

  /**
   * A stylesheet of the element's own, adopted after its class's, for values known only while it
   * runs, such as where a menu opens (eng §11: never a style attribute).
   * @returns {CSSStyleSheet}
   * @example this.sheet.replaceSync(`[role="menu"] { left: ${x}px; top: ${y}px; }`)
   */
  get sheet() {
    return this.#ownSheet()
  }

  /** The element's own stylesheet, made and adopted the first time it is asked for. */
  #ownSheet() {
    if (!this.#sheet) {
      const View = /** @type {any} */ (this.ownerDocument.defaultView)
      const root = /** @type {ShadowRoot} */ (this.shadowRoot)
      // In a document with no window it is kept until the element reaches one that has one.
      this.#sheet = /** @type {CSSStyleSheet} */ (new (View ?? window).CSSStyleSheet())
      if (View) root.adoptedStyleSheets = [...root.adoptedStyleSheets, this.#sheet]
    }
    return this.#sheet
  }

  connectedCallback() {
    adoptStyles(this.ownerDocument, TOKENS_CSS)
    // Stylesheets belong to one document; moved into another, the element adopts its own there.
    if (this.ownerDocument !== this.#doc) this.#adoptStyles()
    // Properties set before the element was defined hide its accessors; pass them through them.
    const self = /** @type {any} */ (this)
    for (const name of this.#ctor.properties)
      if (Object.prototype.hasOwnProperty.call(self, name)) {
        const value = self[name]
        delete self[name]
        self[name] = value
      }
    this.#start()
  }

  disconnectedCallback() {
    this.#abort?.abort()
    this.#abort = null
    for (const off of this.#disposers.splice(0).reverse())
      try {
        off()
      } catch (err) {
        queueMicrotask(() => {
          throw err
        })
      }
    for (const id of this.#frames) cancelAnimationFrame(id)
    for (const id of this.#timers) clearTimeout(id)
    this.#frames.clear()
    this.#timers.clear()
    for (const settle of [...this.#waits]) settle(false)
    this.#scheduled = false
    this.#live = false
  }

  /** Moved into another document, in its page or not, it adopts its stylesheets from there. */
  adoptedCallback() {
    this.#adoptStyles()
  }

  /**
   * Adopts the shared and the class's stylesheets, and the element's own if it has one, from the
   * document it is in; in a document with no window, once it reaches one that has one.
   */
  #adoptStyles() {
    if (!this.ownerDocument.defaultView) {
      this.#doc = null
      return
    }
    const root = /** @type {ShadowRoot} */ (this.shadowRoot)
    const own = this.#sheet && [...this.#sheet.cssRules].map(rule => rule.cssText).join('\n')
    root.adoptedStyleSheets = []
    for (const css of [this.#ctor.baseCss, this.#ctor.css]) if (css) adoptStyles(root, css)
    this.#sheet = null
    if (own) this.#ownSheet().replaceSync(own)
    this.#doc = this.ownerDocument
  }

  /**
   * Subscribes and renders once the element is in the page with both `strata` and `shell`, or at
   * once if it is standalone.
   */
  #start() {
    if (this.#live || !this.isConnected) return
    if (!this.#ctor.standalone && (!this.#strata || !this.#shell)) return
    this.#live = true
    const strata = /** @type {import('../../../facade/src/index.js').Strata} */ (this.#strata)
    const shell = /** @type {import('./shell.js').Shell} */ (this.#shell)
    for (const off of this.subscribe(strata, shell) ?? []) this.cleanup(off)
    this.update()
  }

  /**
   * Subscribes to what the element needs while it is in the page; returns unsubscribe functions,
   * which run when it leaves. Called again when it comes back.
   * @param {import('../../../facade/src/index.js').Strata} strata
   * @param {import('./shell.js').Shell} shell
   * @returns {(() => void)[]}
   */
  subscribe(strata, shell) {
    return []
  }

  /**
   * Listens to an event until the element leaves the page.
   * @param {EventTarget} target @param {string} type @param {(event: any) => void} fn
   * @param {AddEventListenerOptions} [options]
   * @example this.listen(this.ownerDocument, 'keydown', e => this.#key(e))
   */
  listen(target, type, fn, options = {}) {
    target.addEventListener(type, fn, { ...options, signal: this.signal })
  }

  /**
   * Subscribes to an emitter that returns an unsubscribe function, such as the facade, the shell
   * or strata-graph, until the element leaves the page.
   * @param {{ on: (event: string, fn: Function) => () => void }} source
   * @param {string} event @param {Function} fn
   * @example this.on(this.graph, 'intent', intent => this.intent(intent))
   */
  on(source, event, fn) {
    this.cleanup(source.on(event, fn))
  }

  /**
   * Runs `fn` when the element leaves the page.
   * @param {() => void} fn
   * @example this.cleanup(() => this.graph?.destroy())
   */
  cleanup(fn) {
    this.#disposers.push(fn)
  }

  /**
   * Runs `fn` on the next animation frame, unless the element leaves the page first.
   * @param {FrameRequestCallback} fn
   * @returns {number} the frame's id
   * @example this.frame(() => this.#input.focus())
   */
  frame(fn) {
    const id = requestAnimationFrame(time => {
      this.#frames.delete(id)
      fn(time)
    })
    this.#frames.add(id)
    return id
  }

  /**
   * Runs `fn` after `ms`, unless the element leaves the page first.
   * @param {() => void} fn @param {number} [ms]
   * @returns {ReturnType<typeof setTimeout>} the timer's id
   * @example this.later(() => this.#reveal(), 150)
   */
  later(fn, ms = 0) {
    const id = setTimeout(() => {
      this.#timers.delete(id)
      fn()
    }, ms)
    this.#timers.add(id)
    return id
  }

  /**
   * Waits `ms`, or less if the element leaves the page first: resolves to true when the time has
   * passed and to false when it left, at once if it is not in the page, so code that awaits it
   * always goes on and can tidy up.
   * @param {number} ms
   * @returns {Promise<boolean>}
   * @example if (!(await this.wait(320))) return // left the page
   */
  wait(ms) {
    if (!this.isConnected) return Promise.resolve(false)
    return new Promise(resolve => {
      const settle = (/** @type {boolean} */ done) => {
        if (!this.#waits.delete(settle)) return
        resolve(done)
      }
      this.#waits.add(settle)
      this.later(() => settle(true), ms)
    })
  }

  /** Re-renders on the next frame (coalesces bursts of events). */
  invalidate() {
    if (this.#scheduled) return
    this.#scheduled = true
    this.frame(() => {
      this.#scheduled = false
      if (this.isConnected) this.update()
    })
  }

  /** Renders the element; override. */
  update() {}

  /**
   * Runs a model change and reports failures to the user instead of throwing.
   * @param {() => void} fn
   */
  attempt(fn) {
    try {
      fn()
      return true
    } catch (err) {
      this.#shell?.notify(/** @type {Error} */ (err).message, 'error')
      return false
    }
  }
}

/**
 * Defines a custom element once (defining twice throws).
 * @param {string} name
 * @param {CustomElementConstructor} ctor
 * @example define('my-inspector', MyInspector)
 */
export function define(name, ctor) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}
