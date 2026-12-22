// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const solar = require('@iconify-json/solar/icons.json');

const ICON_MAP = {
  binary: 'cpu-bolt-bold-duotone',
  shield: 'shield-keyhole-bold-duotone',
  route: 'routing-2-bold-duotone',
  ssh: 'server-path-bold-duotone',
  mcp: 'magic-stick-3-bold-duotone',
  compose: 'layers-bold-duotone',
  database: 'database-check-bold-duotone',
  pin: 'pin-circle-bold-duotone',
  terminal: 'programming-bold-duotone',
  bolt: 'bolt-circle-bold-duotone',
  pulse: 'pulse-2-bold-duotone',
  globe: 'global-bold-duotone',
  copy: 'copy-bold-duotone',
  check: 'check-circle-bold-duotone',
  arrowUpRight: 'arrow-right-up-bold-duotone',
  arrowRight: 'arrow-right-bold-duotone',
  arrowLeft: 'arrow-left-bold-duotone',
  chevronDown: 'alt-arrow-down-bold-duotone',
  menu: 'hamburger-menu-bold-duotone',
  close: 'close-circle-bold-duotone',
  key: 'key-minimalistic-square-bold-duotone',
  stars: 'stars-minimalistic-bold-duotone',
  history: 'history-bold-duotone',
  checklist: 'checklist-minimalistic-bold-duotone',
  shieldCheck: 'shield-check-bold-duotone',
  codeSquare: 'chat-square-code-bold-duotone',
  box: 'box-bold-duotone',
  fileTerminal: 'file-terminal-bold-duotone',
  sun: 'sun-bold-duotone',
  moon: 'moon-bold-duotone',
  zoomIn: 'magnifer-zoom-in-bold-duotone',
  windowFrame: 'window-frame-bold-duotone',
};

const entries = {};
for (const [alias, solarKey] of Object.entries(ICON_MAP)) {
  const icon = solar.icons[solarKey];
  if (!icon) {
    throw new Error(`Missing Solar Bold Duotone icon: ${solarKey}`);
  }
  entries[alias] = icon.body;
}

const out = `// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Auto-generated from @iconify-json/solar (official Solar Bold Duotone set). Do not hand-draw SVG paths.
import type { CSSProperties } from 'react';

export const SOLAR_BOLD_DUOTONE = ${JSON.stringify(entries, null, 2)} as const;

export type SolarIconName = keyof typeof SOLAR_BOLD_DUOTONE;

export function SolarIcon({
  name,
  size = 20,
  className = '',
  style,
}: {
  name: SolarIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={\`shrink-0 \${className}\`}
      style={style}
      dangerouslySetInnerHTML={{ __html: SOLAR_BOLD_DUOTONE[name] }}
    />
  );
}
`;

const targetPath = path.resolve('src/components/atelier/SolarIcons.tsx');
fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.writeFileSync(targetPath, out, 'utf8');
console.log(`Generated ${Object.keys(entries).length} Solar Bold Duotone icons -> ${targetPath}`);
