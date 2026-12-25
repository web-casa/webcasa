// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DBAAS_ENGINES } from '@/data/dbaas-data';
import { SHIKI_DARK_MAP } from '@/data/shiki-cache';
import { SITE_META } from '@/data/site-content';
import { WODENBASE_SCENARIOS } from '@/data/wodenbase-data';
import { DbaasHomepageSection } from './DbaasHomepageSection';
import { DbaasLandingView } from './DbaasLandingView';
import { HighlightedCode } from './HighlightedCode';
import { WodenbaseLandingView } from './WodenbaseLandingView';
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
    expect(html).toContain('Web.Casa v2.0.2');
    expect(html).not.toContain('v2.0.0-rc.10');
    expect(SITE_META.releaseTag).toBe('v2.0.2');
    expect(SITE_META.url).toBe('https://v2.web.casa');
    expect(SITE_META.installFullCmd).toContain('/web-casa/webcasa/main/scripts/install.sh');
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
    expect(html).toContain('aria-live="polite"');
    // Mobile cards must not nest <dl> inside <button> (invalid interactive HTML)
    expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*<dl\b/);
    // Zero uppercase English section eyebrow micro-labels
    expect(html).not.toContain('ZERO-TRUST NETWORKING');
    expect(html).not.toContain('7 ENGINES · HONEST CAPABILITY MATRIX');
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

    // Guard against overlong single-line code snippets that truncate on desktop
    for (const engine of DBAAS_ENGINES) {
      for (const line of engine.codeSnippet.split('\n')) {
        expect(line.length).toBeLessThanOrEqual(62);
      }
    }
  });

  test('WodenbaseLandingView renders finalized Bento page in zh & en with valid ARIA, zero uppercase eyebrows & accurate snippets', () => {
    for (const locale of ['zh', 'en'] as const) {
      const html = renderToStaticMarkup(
        createElement(WodenbaseLandingView, {
          locale,
          currentPath: `/${locale}/dbaas/wodenbase/`,
        })
      );

      expect(html).toContain('role="tablist"');
      expect(html).toContain('aria-orientation="horizontal"');
      expect(html).toContain('id="wodenbase-tab-mysql-tls"');
      expect(html).toContain('aria-controls="wodenbase-scenario-tabpanel"');
      expect(html).toContain('id="wodenbase-scenario-tabpanel"');
      expect(html).toContain('aria-labelledby="wodenbase-tab-mysql-tls"');
      expect(html).toContain('id="wodenbase-faq-btn-0"');
      expect(html).toContain('id="wodenbase-faq-panel-0"');
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('wc_mcp');
      expect(html).toContain('wodenbase-backup');
      expect(html).toContain(':8738');
      expect(html).toContain('WodenBase 1.1.5');
      expect(html).toContain('v2.0.2');
      expect(html).not.toContain('v2.0.0-rc.10');
      expect(html).not.toContain('DUAL-PROTOCOL CONNECTIVITY');
      // Temporary multi-variant switcher dock must be cleanly removed
      expect(html).not.toContain('切换 WodenBase 页面设计版本');
      expect(html).not.toContain('Switch WodenBase page design variant');
    }

    expect(WODENBASE_SCENARIOS).toHaveLength(4);
    for (const sc of WODENBASE_SCENARIOS) {
      for (const line of sc.codeSnippet.split('\n')) {
        expect(line.length).toBeLessThanOrEqual(62);
      }
      expect(sc.codeSnippet).not.toContain('WB_REST_TOKEN');
      expect(sc.codeSnippet).not.toContain('app_user');
    }

    const wodenEngine = DBAAS_ENGINES.find((e) => e.id === 'wodenbase');
    expect(wodenEngine?.codeSnippet).toContain('WODENBASE_REST_API_KEY');
    expect(wodenEngine?.codeSnippet).toContain('--user=app');
    expect(wodenEngine?.codeSnippet).not.toContain('WB_REST_TOKEN');
    expect(wodenEngine?.codeSnippet).not.toContain('app_user');
  });

  test('SHIKI_DARK_MAP covers every DBaaS engine and WodenBase scenario snippet without drift', () => {
    for (const engine of DBAAS_ENGINES) {
      expect(Object.prototype.hasOwnProperty.call(SHIKI_DARK_MAP, engine.codeSnippet)).toBe(true);
    }
    for (const sc of WODENBASE_SCENARIOS) {
      expect(Object.prototype.hasOwnProperty.call(SHIKI_DARK_MAP, sc.codeSnippet)).toBe(true);
    }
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
