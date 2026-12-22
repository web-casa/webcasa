// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Pass CLOUDFLARE_ACCOUNT_ID via environment variable when running `cf deploy`.
export default {
  worker: {
    name: 'webcasa-website',
    compatibilityDate: '2026-11-27',
    domains: ['v2.web.casa'],
  },
};
