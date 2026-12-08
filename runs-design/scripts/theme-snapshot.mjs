import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const getDefaults = require('@ant-design/cssinjs-utils/lib/util/getDefaultComponentToken').default;
const libraryRoot = library => dirname(require.resolve(library));
const styles = [
  ['antd', 'theme/util/genStyleUtils.js'],
  ['@ant-design/x', 'theme/genStyleUtils.js'],
];

function styleFactories(library, utility) {
  const root = libraryRoot(library);
  const hooks = require(join(root, utility));
  const captured = [];
  const names = ['genStyleHooks', 'genComponentStyleHook', 'genSubStyleComponent'];
  const originals = Object.fromEntries(names.map(name => [name, hooks[name]]));
  try {
    for (const name of names) {
      const original = originals[name];
      hooks[name] = (...args) => {
        captured.push(args);
        return original(...args);
      };
    }
    for (const file of readdirSync(root, { recursive: true }).sort()) {
      if (/^[\w-]+\/style\/[^/]+\.js$/.test(file)) require(join(root, file));
    }
  } finally {
    Object.assign(hooks, originals);
  }
  if (!captured.length) throw new Error(`No component styles found for ${library}`);
  return captured;
}

const factories = Object.fromEntries(styles.map(([library, utility]) => [library, styleFactories(library, utility)]));
const { theme } = require('antd');
const xToken = require('@ant-design/x/lib/theme/useToken').getComputedToken;
const { createTheme } = require('@ant-design/cssinjs');
const source = require('../tokens.json');
const { readFileSync, writeFileSync } = require('node:fs');
const pro = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const dependencies = require('../package.json').dependencies;
const overrides = source.antdTheme.token;

function values(productivity) {
  const config = productivity ? source.antdTheme : {};
  const raw = theme.getDesignToken({ algorithm: theme.defaultAlgorithm, ...config });
  const global = { antd: raw, '@ant-design/x': xToken(
    { ...theme.defaultSeed, ...config.token }, { override: config.token }, createTheme(theme.defaultAlgorithm),
  ) };
  const components = Object.fromEntries(Object.entries(factories).map(([library, definitions]) => {
    const valuesByScope = {};
    for (const [name, , defaults] of definitions) {
      const scope = Array.isArray(name) ? name.join('.') : name;
      const component = Array.isArray(name) ? name[0] : name;
      const values = getDefaults(component, global[library], defaults);
      valuesByScope[scope] = { ...valuesByScope[scope], ...values };
    }
    return [library, valuesByScope];
  }));
  return { global, components, proProvider: pro[productivity ? 'productivity' : 'ant'] };
}

const ant = values(false);
const productivity = values(true);
function provenance(value, baseline, explicit = {}) {
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([key, entry]) => {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      return [key, provenance(entry, baseline?.[key], explicit[key] || {})];
    }
    const origin = Object.hasOwn(explicit, key) ? 'RunS override'
      : JSON.stringify(entry) === JSON.stringify(baseline?.[key]) ? 'upstream' : 'derived';
    return [key, { value: entry, origin }];
  }));
}

const snapshot = {
  generated: 'npm run build · generated, edit tokens.json instead',
  status: source.status,
  versions: Object.fromEntries(['antd', '@ant-design/x', '@ant-design/pro-components'].map(key => [key, dependencies[key]])),
  provenance: 'upstream = matches Ant Default; derived = changes with Productivity; RunS override = explicit input; brand = VIS',
  ant: provenance(ant, ant),
  productivity: provenance(productivity, ant, { global: { antd: overrides, '@ant-design/x': overrides } }),
  brand: provenance(source.brand, source.brand),
  statusTags: provenance(source.statusTags, {}, Object.fromEntries(
    Object.entries(source.statusTags).map(([key, value]) => [key, value]),
  )),
};
for (const entry of Object.values(snapshot.brand)) entry.origin = 'VIS';
writeFileSync(process.argv[3], JSON.stringify(snapshot, null, 2) + '\n');
