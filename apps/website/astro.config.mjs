// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const EXCLUDED_SITEMAP_URLS = new Set([
  'https://v2.web.casa/',
  'https://v2.web.casa/docs/',
  'https://v2.web.casa/404/',
]);

export default defineConfig({
  site: 'https://v2.web.casa',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: {
        en: 'Web.Casa',
        'zh-CN': 'Web.Casa',
      },
      description:
        'Official documentation for Web.Casa 2.0: single-binary Rust PaaS with Pingora reverse proxy, embedded Turso database, agentless multi-server SSH, and MCP AI operations.',
      logo: {
        light: './src/assets/webcasa-icon.svg',
        dark: './src/assets/webcasa-icon-dark.svg',
        alt: 'Web.Casa 2.0',
      },
      favicon: '/webcasa-icon.svg',
      disable404Route: true,
      defaultLocale: 'en',
      locales: {
        en: {
          label: 'English',
          lang: 'en',
        },
        zh: {
          label: '简体中文',
          lang: 'zh-CN',
        },
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/web-casa/webcasa',
        },
      ],
      customCss: ['./src/styles/starlight-custom.css'],
      components: {
        Head: './src/components/starlight/StarlightHead.astro',
        ThemeProvider: './src/components/starlight/StarlightThemeProvider.astro',
        Header: './src/components/starlight/StarlightHeader.astro',
        PageTitle: './src/components/starlight/StarlightPageTitle.astro',
        Sidebar: './src/components/starlight/StarlightSidebar.astro',
        MobileMenuFooter: './src/components/starlight/StarlightMobileMenuFooter.astro',
      },
      sidebar: [
        {
          label: 'Overview',
          translations: { 'zh-CN': '文档总览' },
          items: [{ slug: 'docs' }],
        },
        {
          label: 'Getting Started',
          translations: { 'zh-CN': '快速开始' },
          items: [
            { slug: 'docs/getting-started/quick-start' },
            { slug: 'docs/getting-started/requirements' },
            { slug: 'docs/getting-started/installation' },
            { slug: 'docs/getting-started/first-deploy' },
          ],
        },
        {
          label: 'Core Concepts',
          translations: { 'zh-CN': '核心概念与架构' },
          items: [
            { slug: 'docs/concepts/architecture' },
            { slug: 'docs/concepts/projects-and-rbac' },
          ],
        },
        {
          label: 'Deploying Workloads',
          translations: { 'zh-CN': '应用与服务部署' },
          items: [
            { slug: 'docs/deployments/static-sites' },
            { slug: 'docs/deployments/git-and-dockerfile' },
            { slug: 'docs/deployments/docker-compose' },
            { slug: 'docs/deployments/webcasa-json' },
          ],
        },
        {
          label: 'Pingora & HTTPS',
          translations: { 'zh-CN': '边缘网关与证书' },
          items: [
            { slug: 'docs/networking/pingora-routing' },
            { slug: 'docs/networking/tls-and-wildcards' },
          ],
        },
        {
          label: 'Agentless SSH Fleet',
          translations: { 'zh-CN': '无 Agent 多机 SSH' },
          items: [
            { slug: 'docs/ssh-fleet/onboarding-tofu' },
            { slug: 'docs/ssh-fleet/remote-deployments' },
            { slug: 'docs/ssh-fleet/lifecycle-and-pty' },
          ],
        },
        {
          label: 'Databases & Backups',
          translations: { 'zh-CN': '托管数据库与备份' },
          items: [
            { slug: 'docs/databases/provisioning' },
            { slug: 'docs/databases/public-dbaas-and-branching' },
            { slug: 'docs/databases/s3-backups-restore' },
            { slug: 'docs/databases/wodenbase' },
          ],
        },
        {
          label: 'MCP AI Ops & Reference',
          translations: { 'zh-CN': 'MCP AI 运维与参考' },
          items: [
            { slug: 'docs/ai-mcp/connecting-clients' },
            { slug: 'docs/ai-mcp/tools-and-approvals' },
            { slug: 'docs/operations/pinning-and-rollback' },
            { slug: 'docs/operations/security-hardening' },
            { slug: 'docs/reference/cli-env-and-troubleshooting' },
          ],
        },
      ],
    }),
    react(),
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: {
          en: 'en',
          zh: 'zh-CN',
        },
      },
      filter: (page) => !EXCLUDED_SITEMAP_URLS.has(page),
      serialize(item) {
        if (item.links) {
          item.links = item.links.filter((link) => link.url !== 'https://v2.web.casa/');
        }
        return item;
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
