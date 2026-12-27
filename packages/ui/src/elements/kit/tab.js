// @ts-check
/**
 * <strata-tab> (task 0504b, ADR 0030): one tab of a <strata-tabs>. Its `value`, `label`, optional
 * `count`, `disabled` and `reason` make the tab, and its content is the tab's panel.
 *
 *   <strata-tab value="problems" label="Problems" count="3">…</strata-tab>
 */
import { StrataElement, define } from '../base.js'

const TAB_TEMPLATE = document.createElement('template')
TAB_TEMPLATE.innerHTML = '<slot></slot>'

export class StrataTab extends StrataElement {
  static standalone = true
  static css = ':host { display: block; }'
  static template = TAB_TEMPLATE
  static observedAttributes = ['value', 'label', 'count', 'disabled', 'reason']

  /**
   * Tells its <strata-tabs>, which stops the event, to draw the tab again.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (this.isConnected)
      this.dispatchEvent(new CustomEvent('strata:tab-changed', { bubbles: true }))
  }
}

define('strata-tab', StrataTab)
