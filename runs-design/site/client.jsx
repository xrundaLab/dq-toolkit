import React from 'react';
import { createRoot } from 'react-dom/client';
import { Preview } from './examples.jsx';

const roots = new Map();
const demoTheme = document.querySelector('#rd-theme');

function update() {
  for (const node of document.querySelectorAll('[data-page]:not([hidden]) [data-preview]')) {
    if (!roots.has(node)) roots.set(node, createRoot(node));
  }
  for (const [node, root] of roots) {
    root.render(<Preview id={node.dataset.preview} productivity={demoTheme.value === 'productivity'} />);
  }
}

demoTheme.disabled = false;
demoTheme.addEventListener('change', update);
document.addEventListener('runs-design-route', update);
update();
