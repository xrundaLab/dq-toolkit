(() => {
  const root = document.documentElement;
  const base = document.currentScript?.dataset.base || '';
  const [, section] = location.pathname.slice(base.length).split('/');
  const configuration = {
    antd: ['header a[href^="/antd/index"]:has(img), header a[href="/antd/"]', 'https://ant.design'],
    x: ['header a[href^="/x/index"]:has(img), header a[href="/x/"]', 'https://x.ant.design'],
    mobile: ['.__dumi-default-navbar-logo', 'https://mobile.ant.design'],
    'pro-components': ['.rp-nav a:has(.rp-nav__title__logo)', 'https://pro-components.antdigital.dev'],
  }[section];

  function update() {
    if (document.body) document.body.dataset.xrunsSection = section;
    if (configuration) {
      const logo = document.querySelector(configuration[0]);
      if (logo && logo.getAttribute('aria-label') !== '润思 / xRunS Design') {
        logo.setAttribute('aria-label', '润思 / xRunS Design');
        logo.dataset.xrunsBrand = '';
        logo.addEventListener('click', event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          event.stopPropagation();
          location.assign(base + '/');
        }, { capture: true });
      }
    }
    if (section === 'antd' || section === 'x') {
      for (const container of document.querySelectorAll('header, .ant-popover:has(.ant-menu a[href^="/' + section + '/docs/"])')) {
        for (const link of container.querySelectorAll('a[href*="/docs/blog/"], a[href*=".antgroup.com"]')) {
          (link.closest('.ant-menu-item') || link).dataset.xrunsSecondaryNav = '';
        }
        for (const sponsor of container.querySelectorAll('a[href*="utm_source=ant-design"]')) {
          sponsor.dataset.xrunsSecondaryNav = '';
        }
        for (const select of container.querySelectorAll('.ant-select')) {
          if (/^v?\d+\.\d+\.\d+/.test(select.textContent.trim())) select.dataset.xrunsSecondaryNav = '';
        }
        const upstreamRepo = section === 'antd' ? 'ant-design' : 'x';
        for (const link of container.querySelectorAll('a[href="https://github.com/ant-design/' + upstreamRepo + '"]')) {
          link.href = 'https://github.com/xrundaLab/dq-toolkit';
          link.setAttribute('aria-label', '润思 GitHub 项目');
        }
      }
    }
    const title = document.title.replace(/\s+[-|·]\s+(?:Ant Design(?: Mobile| X)?|ProComponents).*$/, '');
    const brandedTitle = /^(?:Ant Design(?: Mobile| X)?|ProComponents)$/.test(title)
      ? '润思 / xRunS Design'
      : title.endsWith('xRunS Design') || !title ? title : title + ' · xRunS Design';
    if (document.title !== brandedTitle) document.title = brandedTitle;

    const articlePath = location.pathname.slice(base.length).match(/^\/(?:antd|x)(\/docs\/blog\/[^?#]+)/);
    const existing = document.querySelector('.xruns-source-notice');
    if (!articlePath) {
      existing?.remove();
      return;
    }
    const note = existing || document.createElement('p');
    note.className = 'xruns-source-notice';
    if (!existing) {
      note.append('本文转载自', document.createElement('a'), '。');
      document.body.append(note);
    }
    const link = note.querySelector('a');
    const href = configuration[1] + articlePath[1];
    if (link.href !== href) {
      link.href = href;
      link.textContent = section === 'x' ? ' Ant Design X 官方博客' : ' Ant Design 官方博客';
    }
  }

  let frame;
  new MutationObserver(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      update();
    });
  }).observe(root, { childList: true, subtree: true });
  update();
})();
