import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pages, demos } from '../site/catalog.mjs';

const read = name => readFileSync(name, 'utf8');
const coverage = JSON.parse(read('checks/coverage.json'));
const tokens = JSON.parse(read('tokens.json'));
const snapshot = JSON.parse(read('effective-theme.json'));
const manifest = JSON.parse(read('package.json'));
const history = read('CHANGELOG.md');

for (const [file, rules] of Object.entries(coverage.requiredRules)) {
  for (const rule of rules) assert(read(file).includes(rule), `${file}: missing historical requirement ${rule}`);
}
assert(history.includes('v0.1') && history.includes('v0.2') && history.includes('DRAFT_FOR_VALIDATION'));
const normalize = value => typeof value === 'string' && value.startsWith('#') ? value.toLowerCase() : value;
for (const [key, value] of Object.entries(tokens.antdTheme.token)) {
  const effective = snapshot.productivity.global.antd[key];
  assert.equal(effective.origin, 'RunS override', key);
  assert.equal(normalize(effective.value), normalize(value), key);
}
for (const [library, version] of Object.entries(snapshot.versions)) {
  assert.equal(version, manifest.dependencies[library]);
}
assert.equal(snapshot.productivity.components.antd.Button.defaultHoverColor.value, tokens.antdTheme.token.colorPrimaryHover);
assert.equal(snapshot.productivity.components.antd.Button.defaultActiveColor.value, tokens.antdTheme.token.colorPrimaryActive);
assert.equal(snapshot.productivity.components['@ant-design/x'].Sender.colorTextSlot.origin, 'derived');
assert.equal(normalize(snapshot.productivity.proProvider.colorPrimary.value), normalize(tokens.antdTheme.token.colorPrimary));
assert(Object.keys(snapshot.ant.global.antd).length >= 500);
assert(Object.keys(snapshot.ant.components.antd).length >= 60);
assert(Object.keys(snapshot.ant.components['@ant-design/x']).length >= 14);
assert.equal(Object.keys(tokens.statusTags).length, 5);

for (const file of ['docs/index.html', 'docs/static.html', 'dist/index.html']) {
  const html = read(file);
  for (const [id] of pages) assert(html.includes(`data-page="${id}"`), `${file}: ${id}`);
  for (const id of coverage.stages) assert(html.includes(`data-foundation="${id}"`), `${file}: ${id}`);
  for (const id of coverage.requiredDemos) {
    const demo = demos.find(candidate => candidate.id === id);
    assert(demo?.rule && demo.tokens.length && demo.links.length, `${id}: example metadata`);
    assert(html.includes(`data-preview="${id}"`), `${file}: ${id}`);
  }
  for (const [key, value] of Object.entries(tokens.brand)) {
    assert(html.includes(`data-token="brand.${key}"`) && html.includes(value), `${file}: brand ${key}`);
  }
  for (const status of Object.values(tokens.statusTags)) {
    assert(html.includes(`background:${status.background}`) && html.includes(`color:${status.color}`), `${file}: ${status.label}`);
  }
  for (const key of Object.keys(tokens.antdTheme.token)) assert(html.includes(`data-token="${key}"`), `${file}: ${key}`);
  for (const marker of ['class="ant-btn', 'class="ant-bubble', 'ant-pro-table', '第 3 页素材未就绪']) {
    assert(html.includes(marker), `${file}: missing prerendered ${marker}`);
  }
  if (file === 'docs/static.html') assert(!html.includes('<script'));
  if (file.startsWith('docs/')) assert(!/<script\s[^>]*src=/.test(html), `${file}: external script`);
}
console.log(`Verified historical requirements, theme snapshot, ${pages.length} sections, ${demos.length} example cards and 3 HTML targets.`);
