// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DBAAS_ENGINES } from '@/data/dbaas-data';
import { DbaasHomepageSection } from './DbaasHomepageSection';
import { DbaasLandingView } from './DbaasLandingView';
import { HighlightedCode } from './HighlightedCode';
import {
  resolveTablistKeyNextIndex,
  shouldApplyCopyConfirmation,
} from './dbaas-tablist';
import {
  extractSnippetsFromSource,
  stripPreBg,
} from '../../../scripts/gen-highlighted-code.mjs';

describe('DBaaS tablist keyboard navigation', () => {
  test('moves right/left with wrap-around and supports Home/End', () => {
    expect(resolveTablistKeyNextIndex('ArrowRight', 0, 7)).toBe(1);
    expect(resolveTablistKeyNextIndex('ArrowRight', 6, 7)).toBe(0);
    expect(resolveTablistKeyNextIndex('ArrowLeft', 0, 7)).toBe(6);
    expect(resolveTablistKeyNextIndex('ArrowLeft', 3, 7)).toBe(2);
    expect(resolveTablistKeyNextIndex('Home', 5, 7)).toBe(0);
    expect(resolveTablistKeyNextIndex('End', 1, 7)).toBe(6);
  });

  test('ignores unrelated keys and empty lists', () => {
    expect(resolveTablistKeyNextIndex('Enter', 0, 7)).toBeNull();
    expect(resolveTablistKeyNextIndex('Tab', 2, 7)).toBeNull();
    expect(resolveTablistKeyNextIndex('ArrowRight', 0, 0)).toBeNull();
  });
});

describe('DBaaS clipboard confirmation race guard', () => {
  test('applies copied badge only when engine has not changed mid-copy', () => {
    expect(shouldApplyCopyConfirmation('postgres', 'postgres')).toBe(true);
    expect(shouldApplyCopyConfirmation('postgres', 'wodenbase')).toBe(false);
    expect(shouldApplyCopyConfirmation('mysql', 'valkey')).toBe(false);
  });
});

describe('DBaaS rendered ARIA semantics & backend accuracy', () => {
  test('DbaasHomepageSection renders valid roving tablist + single tabpanel with zero dangling IDREFs', () => {
    const html = renderToStaticMarkup(createElement(DbaasHomepageSection, { locale: 'en' }));

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-orientation="horizontal"');
    expect(html).toContain('id="home-dbaas-tab-postgres"');
    expect(html).toContain('tabIndex="0"'.toLowerCase());
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('aria-controls="home-dbaas-tabpanel"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('id="home-dbaas-tabpanel"');
    expect(html).toContain('aria-labelledby="home-dbaas-tab-postgres"');
    // Inactive tabs must NOT point to nonexistent panel IDs
    expect(html).not.toContain('home-dbaas-panel-mysql');
    // Explicit status badges (not color-only low-contrast dots)
    expect(html).toContain('Supported');
    expect(html).not.toContain('bg-[#9BA2B0]');
  });

  test('DbaasLandingView renders valid tablist/tabpanel, accessible table, FAQ regions, and honest release copy', () => {
    const html = renderToStaticMarkup(
      createElement(DbaasLandingView, { locale: 'en', currentPath: '/en/dbaas/' })
    );

    expect(html).toContain('WEB.CASA 2.0 · 7-ENGINE SELF-HOSTED DBAAS');
    expect(html).not.toContain('WEB.CASA v2.0.0-rc.10 · 7-ENGINE');
    expect(html).toContain('<caption class="sr-only">');
    expect(html).toContain('id="landing-dbaas-tab-postgres"');
    expect(html).toContain('aria-controls="landing-dbaas-tabpanel"');
    expect(html).toContain('id="landing-dbaas-tabpanel"');
    expect(html).toContain('aria-labelledby="landing-dbaas-tab-postgres"');
    expect(html).toContain('id="dbaas-faq-btn-0"');
    expect(html).toContain('aria-controls="dbaas-faq-panel-0"');
    expect(html).toContain('id="dbaas-faq-panel-0"');
    expect(html).toContain('role="region"');
    expect(html).toContain('Topology scope:');
    expect(html).toContain('Release availability:');
  });

  test('DBAAS_ENGINES stays aligned with verified backend capabilities', () => {
    expect(DBAAS_ENGINES).toHaveLength(7);
    const mongo = DBAAS_ENGINES.find((e) => e.id === 'mongodb');
    const valkey = DBAAS_ENGINES.find((e) => e.id === 'valkey');
    const redis = DBAAS_ENGINES.find((e) => e.id === 'redis');

    expect(mongo?.defaultVersion.en).toContain('8');
    expect(mongo?.codeSnippet).toContain('MONGODB_URL');
    expect(mongo?.codeSnippet).not.toContain('MONGODB_URI');
    expect(mongo?.tagline.en).not.toContain('wiredTigerCacheSizeGB');

    expect(valkey?.tagline.en).toContain('9.2+');
    expect(valkey?.tagline.en).not.toContain('9.0+');

    expect(redis?.tagline.en).not.toContain('maxmemory');
  });
});

describe('HighlightedCode & Shiki build script hardening', () => {
  test('HighlightedCode rejects Object.prototype keys instead of injecting prototype strings', () => {
    const html = renderToStaticMarkup(createElement(HighlightedCode, { code: 'constructor' }));
    expect(html).toContain('<pre');
    expect(html).toContain('<code>constructor</code>');
    expect(html).not.toContain('function Object');
  });

  test('extractSnippetsFromSource handles both field orders and intervening properties', () => {
    const sample = `
      const a = { codeLang: 'shellscript', note: 'hello', codeSnippet: \`echo 1\` };
      const b = { codeSnippet: \`{"ok":true}\`, label: 'x', codeLang: 'json' };
    `;
    const extracted = extractSnippetsFromSource(sample);
    expect(extracted).toHaveLength(2);
    expect(extracted[0]).toEqual({ code: 'echo 1', lang: 'shellscript', themes: ['dark'] });
    expect(extracted[1]).toEqual({ code: '{"ok":true}', lang: 'json', themes: ['dark'] });
  });

  test('stripPreBg only strips background-color from opening <pre> tag, preserving code body', () => {
    const input =
      '<pre class="shiki" style="background-color:#0d1117;color:#e6edf3" tabindex="0"><code>background-color: red;</code></pre>';
    const output = stripPreBg(input);
    expect(output).toContain('style="color:#e6edf3"');
    expect(output).not.toContain('background-color:#0d1117');
    expect(output).toContain('<code>background-color: red;</code>');
  });
});
