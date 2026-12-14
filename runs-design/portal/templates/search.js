const form = document.querySelector('.filters');
const query = document.querySelector('#query');
const library = document.querySelector('#library');
const type = document.querySelector('#type');
const groups = [...document.querySelectorAll('details[data-group]')];
const rows = [...document.querySelectorAll('li[data-source]')];
const count = document.querySelector('#result-count');

function filter() {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const tally = new Map();
  let matches = 0;
  for (const row of rows) {
    const included = (!library.value || row.dataset.source === library.value)
      && (!type.value || row.dataset.kind === type.value)
      && terms.every(term => row.dataset.key.includes(term));
    row.hidden = !included;
    if (included) {
      matches += 1;
      tally.set(row.dataset.group, (tally.get(row.dataset.group) || 0) + 1);
    }
  }
  for (const group of groups) {
    const size = tally.get(group.dataset.group) || 0;
    group.hidden = size === 0;
    group.querySelector('[data-count]').textContent = size.toLocaleString('zh-CN');
    if (terms.length || library.value || type.value) group.open = size > 0;
  }
  count.textContent = matches ? `共 ${matches.toLocaleString('zh-CN')} 条` : '没有匹配结果';
}

form.addEventListener('submit', event => { event.preventDefault(); filter(); });
form.addEventListener('input', filter);

const initial = new URLSearchParams(location.search);
for (const [control, key] of [[library, 'library'], [type, 'type']]) {
  const value = initial.get(key);
  if (value && [...control.options].some(option => option.value === value)) control.value = value;
}
query.value = initial.get('q') || '';
if (query.value || library.value || type.value) filter();
