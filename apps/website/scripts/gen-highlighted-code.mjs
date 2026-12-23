// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHighlighter } from 'shiki';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/**
 * Extract `{ codeLang, codeSnippet }` pairs from a static TypeScript data module.
 * Supports either field order and arbitrary sibling properties between them.
 *
 * @param {string} src
 * @returns {Array<{ code: string; lang: 'shellscript' | 'json'; themes: Array<'dark' | 'light'> }>}
 */
export function extractSnippetsFromSource(src) {
  const results = [];
  // Match objects containing both codeLang and codeSnippet in either order within a single entry block.
  const re =
    /(?:codeLang:\s*'(shellscript|json)'[\s\S]{0,600}?codeSnippet:\s*`((?:\\.|[^`\\])*)`|codeSnippet:\s*`((?:\\.|[^`\\])*)`[\s\S]{0,600}?codeLang:\s*'(shellscript|json)')/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const lang = /** @type {'shellscript' | 'json'} */ (m[1] ?? m[4]);
    const literal = m[2] ?? m[3] ?? '';
    const raw = literal.replace(/\\\\/g, '\\').replace(/\\\$/g, '$').replace(/\\`/g, '`');
    results.push({ code: raw, lang, themes: ['dark'] });
  }
  return results;
}

/**
 * Strip inline background-color strictly inside the opening `<pre ...>` tag
 * without altering code body text or removing accessibility attributes.
 *
 * @param {string} html
 * @returns {string}
 */
export function stripPreBg(html) {
  return html.replace(/^<pre\b([^>]*)>/, (_match, attrs) => {
    const cleanedAttrs = attrs
      .replace(/style="([^"]*)"/i, (_styleMatch, styleBody) => {
        const nextStyle = styleBody
          .replace(/(?:^|;)\s*background-color\s*:[^;"]*;?/gi, ';')
          .replace(/^;+|;+$/g, '')
          .trim();
        return nextStyle ? `style="${nextStyle}"` : '';
      })
      .replace(/\s*tabindex="0"/gi, '')
      .replace(/\s{2,}/g, ' ');
    return `<pre${cleanedAttrs}>`;
  });
}

async function main() {
  const siteContentSrc = await fs.readFile(path.join(ROOT, 'src/data/site-content.ts'), 'utf8');
  const featuresSrc = await fs.readFile(path.join(ROOT, 'src/data/features-data.ts'), 'utf8');
  const seoSrc = await fs.readFile(path.join(ROOT, 'src/data/seo-pages-data.ts'), 'utf8');
  const dbaasSrc = await fs.readFile(path.join(ROOT, 'src/data/dbaas-data.ts'), 'utf8');
  const wodenbaseSrc = await fs.readFile(path.join(ROOT, 'src/data/wodenbase-data.ts'), 'utf8');

  const featureEntries = extractSnippetsFromSource(featuresSrc);
  const seoEntries = extractSnippetsFromSource(seoSrc);
  const dbaasEntries = extractSnippetsFromSource(dbaasSrc);
  const wodenbaseEntries = extractSnippetsFromSource(wodenbaseSrc);

  if (featureEntries.length < 9) {
    throw new Error(`Expected >= 9 snippets from features-data.ts, got ${featureEntries.length}.`);
  }
  if (seoEntries.length < 4) {
    throw new Error(`Expected >= 4 snippets from seo-pages-data.ts, got ${seoEntries.length}.`);
  }
  if (dbaasEntries.length < 7) {
    throw new Error(`Expected >= 7 snippets from dbaas-data.ts, got ${dbaasEntries.length}.`);
  }
  if (wodenbaseEntries.length < 4) {
    throw new Error(`Expected >= 4 snippets from wodenbase-data.ts, got ${wodenbaseEntries.length}.`);
  }

  /** @type {Array<{ code: string; lang: 'shellscript' | 'json'; themes: Array<'dark' | 'light'> }>} */
  const entries = [...featureEntries, ...seoEntries, ...dbaasEntries, ...wodenbaseEntries];

  // Extract SITE_META install commands
  let installCount = 0;
  for (const key of ['installFullCmd', 'installControlCmd', 'dockerControlCmd']) {
    const m = new RegExp(`${key}:\\s*\`((?:\\\\.|[^\`\\\\])*)\``).exec(siteContentSrc);
    if (m) {
      const raw = m[1].replace(/\\\\/g, '\\').replace(/\\\$/g, '$').replace(/\\`/g, '`');
      entries.push({ code: raw, lang: 'shellscript', themes: ['dark'] });
      installCount += 1;
    }
  }
  if (installCount < 3) {
    throw new Error(`Expected 3 install snippets from site-content.ts, got ${installCount}.`);
  }

  // InstallGuideView light verification snippets
  entries.push(
    {
      code: 'ssh -L 3000:127.0.0.1:3000 ubuntu@<your-server-ip>\n# Open http://127.0.0.1:3000',
      lang: 'shellscript',
      themes: ['light', 'dark'],
    },
    {
      code: 'systemctl is-active webcasa.service\ncurl -fsS http://127.0.0.1:3001/readyz',
      lang: 'shellscript',
      themes: ['light', 'dark'],
    }
  );

  const highlighter = await createHighlighter({
    themes: ['github-dark-default', 'github-light-default'],
    langs: ['shellscript', 'json'],
  });

  /** @type {Record<string, string>} */
  const darkMap = {};
  /** @type {Record<string, string>} */
  const lightMap = {};

  for (const item of entries) {
    if (item.themes.includes('dark')) {
      darkMap[item.code] = stripPreBg(
        highlighter.codeToHtml(item.code, {
          lang: item.lang,
          theme: 'github-dark-default',
        })
      );
    }
    if (item.themes.includes('light')) {
      lightMap[item.code] = stripPreBg(
        highlighter.codeToHtml(item.code, {
          lang: item.lang,
          theme: 'github-light-default',
        })
      );
    }
  }

  highlighter.dispose();

  const darkKeys = Object.keys(darkMap);
  const lightKeys = Object.keys(lightMap);
  if (darkKeys.length < 27 || lightKeys.length < 2) {
    throw new Error(
      `Shiki cache assertion failed: expected >= 27 dark and >= 2 light snippets, got ${darkKeys.length} dark / ${lightKeys.length} light.`
    );
  }
  for (const [snippet, html] of [...Object.entries(darkMap), ...Object.entries(lightMap)]) {
    if (!html.includes('<pre class="shiki')) {
      throw new Error(
        `Shiki cache assertion failed for snippet (${snippet.slice(0, 40)}): missing pre.shiki wrapper.`
      );
    }
  }

  const out = `// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Auto-generated by scripts/gen-highlighted-code.mjs using Shiki. Do not hand-edit.
export const SHIKI_DARK_MAP: Record<string, string> = ${JSON.stringify(darkMap, null, 2)};

export const SHIKI_LIGHT_MAP: Record<string, string> = ${JSON.stringify(lightMap, null, 2)};
`;

  await fs.writeFile(path.join(ROOT, 'src/data/shiki-cache.ts'), out, 'utf8');
  console.log(
    `Generated Shiki syntax cache: ${darkKeys.length} dark snippets (features=${featureEntries.length}, seo=${seoEntries.length}, dbaas=${dbaasEntries.length}, wodenbase=${wodenbaseEntries.length}, install=${installCount}), ${lightKeys.length} light snippets.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
