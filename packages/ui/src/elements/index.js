// @ts-check
/**
 * Defines every shell element and offers a one-call mount.
 */
import './canvas.js'
import './library.js'
import './tree.js'
import './inspector.js'
import './dock.js'
import './palette.js'
import './menu.js'
import './kit/icon.js'
import { DEFAULT_CONFIG } from './app.js'

export { StrataApp, DEFAULT_CONFIG } from './app.js'
export { StrataElement, TOKENS_CSS, h, define } from './base.js'
export { Shell } from './shell.js'
export { registerDefaultActions, shortcutOf } from './actions.js'
export { fuzzyScore } from './palette.js'

/**
 * Mounts the workspace into an element, laid out by the default shell config, shell.json, or
 * the config given, which is checked the same way: a config with problems fails with INVALID,
 * naming them in `details.problems`.
 * @param {HTMLElement} host
 * @param {{ strata: any, config?: object }} options
 * @returns {any} the <strata-app> element, whose `shell` is the shell it made
 * @throws {import('../../../facade/src/index.js').StrataError} INVALID
 * @example const app = mountStrata(document.body, { strata })
 */
export function mountStrata(host, { strata, config = DEFAULT_CONFIG }) {
  const app = /** @type {any} */ (document.createElement('strata-app'))
  app.config = config
  app.strata = strata
  host.append(app)
  return app
}
