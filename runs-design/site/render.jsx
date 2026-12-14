import React, { useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createCache, extractStyle, StyleProvider } from '@ant-design/cssinjs';
import { ProProvider } from '@ant-design/pro-components';
import { Preview, ThemeProviders } from './examples.jsx';

export function renderPreviews(ids) {
  const cache = createCache();
  const previews = ids.map(id => [id, renderToStaticMarkup(
    <StyleProvider cache={cache}><Preview id={id} productivity /></StyleProvider>,
  )]);
  return { previews: Object.fromEntries(previews), styles: extractStyle(cache) };
}

export function getProTokens(productivity) {
  let tokens;
  function ReadContext() {
    tokens = useContext(ProProvider).token;
    return null;
  }
  renderToStaticMarkup(<ThemeProviders productivity={productivity}><ReadContext /></ThemeProviders>);
  return tokens;
}
