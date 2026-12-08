const pages = [...document.querySelectorAll('[data-page]')];
const links = [...document.querySelectorAll('[data-nav]')];
const search = document.querySelector('#rd-search');
const status = document.querySelector('#rd-search-status');

function route(id, focus = false) {
  const active = pages.find(page => page.dataset.page === id) || pages[0];
  for (const page of pages) page.hidden = page !== active;
  for (const link of links) {
    if (link.dataset.nav === active.dataset.page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.dispatchEvent(new Event('runs-design-route'));
  if (focus) {
    active.querySelector('h1')?.focus();
    window.scrollTo(0, 0);
  }
}

function resetSearch() {
  search.value = '';
  status.textContent = '';
  for (const link of links) link.hidden = false;
}

function fromHash(focus) {
  const key = location.hash.slice(1);
  const anchor = document.getElementById(key);
  route(anchor?.closest('[data-page]')?.dataset.page || key, focus);
  if (anchor && !anchor.matches('[data-page]')) anchor.scrollIntoView();
}

search.disabled = false;
search.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase();
  const matches = pages.filter(page => page.textContent.toLowerCase().includes(query));
  for (const link of links) link.hidden = !matches.some(page => page.dataset.page === link.dataset.nav);
  status.textContent = query ? (matches.length ? `匹配 ${matches.length} 个章节` : '未找到匹配章节') : '';
  if (!query) fromHash(false);
  else if (matches.length) route(matches[0].dataset.page);
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  resetSearch();
  if (link.hash === location.hash) fromHash(true);
});
window.addEventListener('hashchange', () => {
  resetSearch();
  fromHash(true);
});
fromHash(false);
