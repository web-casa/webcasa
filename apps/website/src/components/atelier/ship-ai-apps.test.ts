// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MONETIZATION_PLAYBOOKS,
  SHIP_AI_FAQ,
  SHIP_AI_STEPS,
  computeIndieProfitComparison,
} from '@/data/ship-ai-apps-data';
import { ShipAiAppsLandingView } from './ShipAiAppsLandingView';

describe('Indie profit margin calculator', () => {
  test('computes realistic savings and break-even counts across starter, growth, and scale tiers', () => {
    const starter = computeIndieProfitComparison(20, 19);
    expect(starter.monthlyRevenueUsd).toBe(380);
    expect(starter.webcasaVpsCostUsd).toBe(6);
    expect(starter.breakEvenUsers).toBe(1);
    expect(starter.cloudPaaSCostUsd).toBeGreaterThan(starter.webcasaVpsCostUsd);
    expect(starter.annualSavingsUsd).toBe(starter.monthlySavingsUsd * 12);
    expect(starter.webcasaKeepPct).toBeGreaterThan(starter.cloudKeepPct);

    const growth = computeIndieProfitComparison(300, 19);
    expect(growth.webcasaVpsCostUsd).toBe(12);
    expect(growth.breakEvenUsers).toBe(1);
    expect(growth.annualSavingsUsd).toBeGreaterThan(starter.annualSavingsUsd);

    const scale = computeIndieProfitComparison(1200, 9);
    expect(scale.webcasaVpsCostUsd).toBe(24);
    expect(scale.breakEvenUsers).toBe(3);
    expect(scale.annualSavingsUsd).toBeGreaterThan(growth.annualSavingsUsd);
  });

  test('clamps out-of-range inputs safely without NaN or negative savings', () => {
    const low = computeIndieProfitComparison(-50, 0);
    expect(low.paidUsers).toBe(10);
    expect(low.arpuUsd).toBe(5);
    expect(low.monthlySavingsUsd).toBeGreaterThanOrEqual(0);
    expect(low.breakEvenUsers).toBeGreaterThanOrEqual(1);

    const high = computeIndieProfitComparison(999999, 999);
    expect(high.paidUsers).toBe(2000);
    expect(high.arpuUsd).toBe(200);
    expect(high.webcasaKeepPct).toBeLessThanOrEqual(100);
  });
});

describe('ShipAiAppsLandingView animated demo SSR & ARIA', () => {
  test('renders both zh and en cleanly with visual demos, valid tablists, FAQ regions, and zero Shiki code walls', () => {
    for (const locale of ['zh', 'en'] as const) {
      const html = renderToStaticMarkup(
        createElement(ShipAiAppsLandingView, {
          locale,
          currentPath: `/${locale}/ship-ai-apps/`,
        }),
      );

      expect(html).toContain('localhost:3000');
      expect(html).toContain('https://app.yourdomain.com');
      expect(html).toContain('role="tablist"');
      expect(html).toContain('id="ship-step-tab-ship-code"');
      expect(html).toContain('aria-controls="ship-ai-step-tabpanel"');
      expect(html).toContain('id="ship-ai-step-tabpanel"');
      expect(html).toContain('aria-labelledby="ship-step-tab-ship-code"');
      expect(html).toContain('id="ship-playbook-tab-ai-saas"');
      expect(html).toContain('aria-controls="ship-ai-playbook-tabpanel"');
      expect(html).toContain('id="ship-ai-playbook-tabpanel"');
      expect(html).toContain('id="ship-ai-faq-btn-0"');
      expect(html).toContain('id="ship-ai-faq-panel-0"');
      expect(html).toContain('role="region"');
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('v2.0.2');
      // Visual-first landing page: no heavy Shiki code blocks inside the 4-step demo stage
      expect(html).not.toContain('class="shiki');
    }

    expect(SHIP_AI_STEPS).toHaveLength(4);
    expect(MONETIZATION_PLAYBOOKS).toHaveLength(3);
    expect(SHIP_AI_FAQ.zh).toHaveLength(5);
    expect(SHIP_AI_FAQ.en).toHaveLength(5);
  });
});
