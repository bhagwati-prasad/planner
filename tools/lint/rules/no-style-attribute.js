// @ts-check
// eng §11: the shell styles its elements with adopted stylesheets, never style attributes or
// inline styles, so the served CSP of eng §16 needs no 'unsafe-inline'. Values known only at run
// time go in an element's own stylesheet (StrataElement's `sheet`).

/** @param {any} node */
const propertyName = node =>
  node?.type === 'MemberExpression'
    ? node.computed
      ? node.property.value
      : node.property.name
    : null

/** Whether a node is `something.style`. @param {any} node */
const isStyle = node => propertyName(node) === 'style'

/** @type {import('eslint').Rule.RuleModule} */
export const rule = {
  meta: {
    type: 'problem',
    docs: { description: 'No style attributes or inline styles in the shell (eng §11)' },
    schema: [],
    messages: {
      style:
        "Inline style: style an element with its class's CSS, or values known only at run time with its own stylesheet, this.sheet (eng §11).",
    },
  },
  create(context) {
    return {
      // el.style = …, el.style.left = …, el.style['margin-top'] = …, el.style.cssText += …
      AssignmentExpression(node) {
        if (isStyle(node.left) || isStyle(node.left.object))
          context.report({ node, messageId: 'style' })
      },
      CallExpression(node) {
        const callee = /** @type {any} */ (node.callee)
        const name = propertyName(callee)
        const [first, second] = /** @type {any[]} */ (node.arguments)
        // el.style.setProperty(…), el.style.removeProperty(…)
        if (isStyle(callee.object)) context.report({ node, messageId: 'style' })
        // el.setAttribute('style', …)
        else if (name === 'setAttribute' && first?.type === 'Literal' && first.value === 'style')
          context.report({ node, messageId: 'style' })
        // Object.assign(el.style, …)
        else if (name === 'assign' && isStyle(first)) context.report({ node, messageId: 'style' })
        // h('p', { style: … })
        else if (
          callee.type === 'Identifier' &&
          callee.name === 'h' &&
          second?.type === 'ObjectExpression' &&
          second.properties.some(
            (/** @type {any} */ p) =>
              p.type === 'Property' && (p.key.name === 'style' || p.key.value === 'style')
          )
        )
          context.report({ node, messageId: 'style' })
      },
    }
  },
}
