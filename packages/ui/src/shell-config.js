// @ts-check
/**
 * The shell config (spec §18 "Swappable UI", eng §11, task 0502): which custom element fills
 * each region of <strata-app>, which overlays it adds, and the titles of panels that show one.
 * packages/ui/shell.json is the one source; tools/shell/generate.js writes it as
 * shell-default.js, which this reads and checks. Swapping a panel is one line in shell.json.
 *
 * It has a schema version (eng §8): a config from a newer version is refused, and an older one
 * would migrate through MIGRATIONS, which version 1 does not need yet.
 */
import { StrataError } from '../../facade/src/index.js'
import { SHELL_JSON } from './shell-default.js'

/**
 * @typedef {object} ShellConfig
 * @property {number} schemaVersion
 * @property {Readonly<Partial<Record<string, readonly string[]>>>} regions  custom element names, by region
 * @property {readonly string[]} [overlays]  elements over every region, such as the palette
 * @property {Readonly<Record<string, string>>} [titles]  a panel's title, by element name
 */

/** The version of the shell config this build reads and writes. */
export const SHELL_SCHEMA_VERSION = 1

/** The regions <strata-app> lays out; the config says which elements fill them. */
export const SHELL_REGIONS = Object.freeze(['header', 'left', 'center', 'right', 'bottom'])

/** Migrations from each older version to the next, by the version they read. Empty for version 1. */
const MIGRATIONS = /** @type {Record<number, (config: any) => any>} */ ({})

/** A valid custom element name: lower case, starting with a letter, with a hyphen. */
const ELEMENT_NAME = /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/

/** @param {unknown} value */
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * A copy of a value with every object and array in it frozen.
 * @template T
 * @param {T} value
 * @returns {T}
 */
function frozenCopy(value) {
  if (Array.isArray(value)) return /** @type {any} */ (Object.freeze(value.map(frozenCopy)))
  if (isObject(value))
    return /** @type {any} */ (
      Object.freeze(
        Object.fromEntries(
          Object.entries(/** @type {object} */ (value)).map(([k, v]) => [k, frozenCopy(v)])
        )
      )
    )
  return value
}

/** The keys a shell config has, besides `$comment`, which only explains shell.json to people. */
const KEYS = Object.freeze(['schemaVersion', 'regions', 'overlays', 'titles'])

/**
 * The problems with a list of element names.
 * @param {unknown} tags @param {string} where
 * @returns {string[]}
 */
const tagProblems = (tags, where) =>
  Array.isArray(tags)
    ? tags.flatMap(tag =>
        typeof tag === 'string' && ELEMENT_NAME.test(tag)
          ? []
          : [`${where}: '${tag}' is not a custom element name, such as 'strata-inspector'`]
      )
    : [`${where} is a list of custom element names`]

/**
 * The problems with a config's regions: each is one of SHELL_REGIONS, filled by element names.
 * @param {unknown} regions
 * @returns {string[]}
 */
const regionProblems = regions =>
  isObject(regions)
    ? Object.entries(/** @type {object} */ (regions)).flatMap(([region, tags]) =>
        SHELL_REGIONS.includes(region)
          ? tagProblems(tags, `regions.${region}`)
          : [`'${region}' is not a region; the regions are ${SHELL_REGIONS.join(', ')}`]
      )
    : ['regions maps each region to element names']

/**
 * The problems with a config's panel titles, if it has them.
 * @param {unknown} titles
 * @returns {string[]}
 */
const titleProblems = titles =>
  titles === undefined ||
  (isObject(titles) &&
    Object.values(/** @type {object} */ (titles)).every(t => typeof t === 'string'))
    ? []
    : ['titles maps element names to titles']

/**
 * The problems with a config of this build's version.
 * @param {Record<string, any>} config
 * @returns {string[]}
 */
const configProblems = config => [
  ...Object.keys(config)
    .filter(key => !KEYS.includes(key))
    .map(key => `'${key}' is not a shell config key; the keys are ${KEYS.join(', ')}`),
  ...regionProblems(config.regions),
  ...(config.overlays === undefined ? [] : tagProblems(config.overlays, 'overlays')),
  ...titleProblems(config.titles),
]

/**
 * A failed read, as validation returns it (eng §14).
 * @param {string[]} problems
 * @returns {{ ok: false, code: 'INVALID', details: { problems: string[] } }}
 */
const refused = problems => ({ ok: false, code: 'INVALID', details: { problems } })

/**
 * Reads a shell config: migrates an older version and checks it, naming every problem, and
 * returns a frozen copy, without `$comment`, which only explains shell.json to people. Fails with
 * INVALID and the problems in `details.problems`.
 * @param {unknown} value
 * @returns {{ ok: true, value: ShellConfig } | { ok: false, code: 'INVALID', details: { problems: string[] } }}
 * @example readShellConfig({ schemaVersion: 1, regions: { right: ['my-inspector'] } })
 */
export function readShellConfig(value) {
  if (!isObject(value)) return refused(['A shell config is an object'])
  const { $comment, ...source } = /** @type {Record<string, any>} */ (value)
  let config = source
  const version = config.schemaVersion
  if (!Number.isInteger(version) || version < 1)
    return refused(['A shell config has an integer schemaVersion, 1 or more'])
  if (version > SHELL_SCHEMA_VERSION)
    return refused([
      `Its schemaVersion ${version} is newer than ${SHELL_SCHEMA_VERSION}, which this build reads`,
    ])
  for (let v = version; v < SHELL_SCHEMA_VERSION; v++) config = MIGRATIONS[v](config)
  const problems = configProblems(config)
  return problems.length
    ? refused(problems)
    : { ok: true, value: /** @type {ShellConfig} */ (frozenCopy(config)) }
}

/**
 * The default config, from shell.json. Loading this module fails with INVALID if shell.json has
 * problems, naming them.
 * @type {ShellConfig}
 * @example mountStrata(host, { strata, config: { ...DEFAULT_SHELL_CONFIG, overlays: [] } })
 */
export const DEFAULT_SHELL_CONFIG = (() => {
  const read = readShellConfig(SHELL_JSON)
  if (read.ok === false)
    throw new StrataError(
      'INVALID',
      `packages/ui/shell.json: ${read.details.problems.join('; ')}`,
      read.details
    )
  return read.value
})()
