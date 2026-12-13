// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Wraps occurrences of `searchTerm` in `<mark>` tags inside HTML produced by
 * `ansi-to-html` without ever modifying HTML tag names, attributes, or entity
 * sequences.
 *
 * `ansi-to-html` with `escapeXML: true` emits only trusted `<span>` / `<b>` /
 * `<i>` / `<u>` tags and XML-escaped text segments. Splitting on `(<[^>]+>)`
 * isolates tag tokens so searching for `"span"`, `"style"`, or `"color"` never
 * corrupts ANSI markup.
 */
export function highlightAnsiHtml(html: string, searchTerm?: string): string {
  if (!searchTerm) return html

  const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const matcher = new RegExp(`(${escaped})`, 'gi')

  return html
    .split(/(<[^>]+>)/g)
    .map((segment) => {
      if (!segment || segment.startsWith('<')) {
        return segment
      }
      // Preserve XML/HTML entities (e.g. &amp;, &lt;, &quot;, &#x27;) so a
      // search term like "amp" or "lt" cannot split an entity in half.
      return segment
        .split(/(&(?:#\d+|#x[\da-fA-F]+|[a-zA-Z]+);)/g)
        .map((part) => {
          if (!part || (part.startsWith('&') && part.endsWith(';'))) {
            return part
          }
          return part.replace(
            matcher,
            '<mark class="bg-yellow-200 dark:bg-yellow-800 rounded px-1">$1</mark>'
          )
        })
        .join('')
    })
    .join('')
}
