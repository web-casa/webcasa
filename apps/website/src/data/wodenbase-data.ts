// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { FaqItem, Locale } from './site-content';
import type { AccentTone } from './features-data';

export type WodenbaseScenarioId = 'mysql-tls' | 'app-env' | 'rest-sql' | 'mcp-ro';

export interface WodenbaseScenario {
  id: WodenbaseScenarioId;
  tabLabel: Record<Locale, string>;
  portBadge: string;
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
  bullets: Record<Locale, string[]>;
  codeTitle: Record<Locale, string>;
  codeLang: 'shellscript' | 'json';
  codeSnippet: string;
}

export const WODENBASE_SCENARIOS: WodenbaseScenario[] = [
  {
    id: 'mysql-tls',
    tabLabel: { en: 'MySQL CLI', zh: 'MySQL 直连' },
    portBadge: ':8738 · STARTTLS',
    title: {
      en: 'Connect with standard mysql CLI, GUI tools & MySQL ORMs',
      zh: '直接用标准 mysql 客户端、GUI 与 MySQL ORM 连接',
    },
    summary: {
      en: 'Port 8738 speaks the MySQL 8.0 wire protocol with mysql_native_password by default. Public endpoints require STARTTLS, CIDR allowlists, and hostname-verified TLS (VERIFY_IDENTITY against the gateway SAN).',
      zh: '8738 主端口兼容 MySQL 8.0 协议并默认配置 mysql_native_password。公网访问必经强制 STARTTLS 与 CIDR 白名单，使用域名连接时配合 VERIFY_IDENTITY 严格校验网关证书 SAN。',
    },
    bullets: {
      en: [
        'Works with mysql / mariadb CLI, DataGrip, DBeaver, Prisma, Drizzle, PyMySQL & Go drivers',
        'Connect using the provisioned app account (root@localhost stays inside container loopback)',
      ],
      zh: [
        '兼容 mysql / mariadb CLI、DataGrip、DBeaver、Prisma、Drizzle 与主流 MySQL 驱动',
        '对外始终使用自动创建的应用账号（如 app），root@localhost 仅限容器内部回环',
      ],
    },
    codeTitle: {
      en: 'Hostname-verified MySQL STARTTLS connection to WodenBase',
      zh: '开启主机名校验的 MySQL STARTTLS 连接示例',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Hostname must match the gateway SAN certificate
mysql --host=wb-prod.example.com --port=28738 \\
  --user=app --password \\
  --ssl-mode=VERIFY_IDENTITY \\
  --ssl-ca=./webcasa-ca.pem \\
  app`,
  },
  {
    id: 'app-env',
    tabLabel: { en: 'App Env', zh: '环境变量注入' },
    portBadge: 'Private Bridge',
    title: {
      en: 'Zero-config linking with DATABASE_URL, MYSQL_* & WODENBASE_*',
      zh: '一键关联项目，自动注入三套兼容环境变量',
    },
    summary: {
      en: 'Linking WodenBase to any app environment injects WODENBASE_* and MYSQL_* aliases over the private Docker bridge — while keeping root, master encryption, and MCP keys strictly out of app containers.',
      zh: '关联至业务项目时，系统在私有 Docker 网桥上同步注入 DATABASE_URL、WODENBASE_* 与 MYSQL_*；绝不向业务容器注入 root、加密主密钥或 MCP 密钥。',
    },
    bullets: {
      en: [
        'Existing MySQL apps boot unmodified via DATABASE_URL and MYSQL_* variables',
        'WODENBASE_REST_URL & WODENBASE_REST_API_KEY appear only when enable_rest is enabled',
      ],
      zh: [
        '既有 MySQL 业务零改代码，直接读取 DATABASE_URL 或 MYSQL_* 即可启动',
        '仅当显式开启托管 TLS 与 enable_rest 时追加 WODENBASE_REST_URL 与 API Key',
      ],
    },
    codeTitle: {
      en: 'Variables auto-injected into a linked Web.Casa app container',
      zh: '关联项目后自动注入到业务容器的环境变量结构',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Always injected on the private Docker bridge
DATABASE_URL="mysql://app:<PW>@wodenbase-main:8738/app"
WODENBASE_URL="mysql://app:<PW>@wodenbase-main:8738/app"
MYSQL_HOST="wodenbase-main"
MYSQL_PORT="8738"

# Added only when Server TLS + enable_rest=true
WODENBASE_REST_URL="https://wodenbase-main:8739/api/v1/sql"
WODENBASE_REST_API_KEY="<scoped-app-rest-key>"`,
  },
  {
    id: 'rest-sql',
    tabLabel: { en: 'REST SQL', zh: 'HTTPS REST SQL' },
    portBadge: '127.0.0.1:<rest_port>',
    title: {
      en: 'Opt-in HTTPS REST SQL with managed Server TLS',
      zh: '按需开启 HTTPS REST SQL（需先启用托管 Server TLS）',
    },
    summary: {
      en: 'Disabled by default and requires managed Server TLS. Inside the container it serves HTTPS on 8739 for private bridge apps; on the host it maps strictly to 127.0.0.1:<rest_port> (never public 0.0.0.0).',
      zh: '默认关闭，开启前需先启用托管 Server TLS。容器内 8739 面向私有网桥提供 HTTPS 服务，宿主机端口映射严格绑定 127.0.0.1:<rest_port>（绝不发布至公网 0.0.0.0）。',
    },
    bullets: {
      en: [
        'Check the assigned host rest_port in the console (defaults to 8739 if free)',
        '32-byte WB_REST_ENCRYPT_KEY stays in the server container & encrypted control-plane config — never in app containers',
      ],
      zh: [
        '宿主机端口优先分配 8739，若被占用会自动分配其他端口（可在控制台查看 rest_port）',
        '32 字节 WB_REST_ENCRYPT_KEY 仅存于服务端容器并加密持久化于控制面配置，永不注入业务应用容器',
      ],
    },
    codeTitle: {
      en: 'Querying WodenBase over host-loopback HTTPS REST SQL',
      zh: '通过宿主机回环映射端口调用 HTTPS REST SQL',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Requires Server TLS + enable_rest=true; use mapped rest_port
REST_PORT="\${WODENBASE_REST_PORT:-8739}"
curl -fsS --cacert ./webcasa-ca.pem \\
  -H "Authorization: Bearer $WODENBASE_REST_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"sql":"SELECT VERSION() AS engine_ver"}' \\
  "https://127.0.0.1:\${REST_PORT}/api/v1/sql"`,
  },
  {
    id: 'mcp-ro',
    tabLabel: { en: 'Read-Only MCP', zh: '只读 MCP' },
    portBadge: 'wc_mcp · SELECT',
    title: {
      en: 'Strictly read-only native MCP bound to wc_mcp',
      zh: '原生 Streamable HTTP MCP，权限硬锁只读 wc_mcp',
    },
    summary: {
      en: 'Requires managed Server TLS + enable_mcp. Serves POST /mcp on internal port 8739 (host-mapped to 127.0.0.1:<rest_port>) using a separate webcasa-mcp key bound solely to SELECT-only wc_mcp.',
      zh: '需启用托管 Server TLS 与 enable_mcp。在容器 8739（宿主机映射 127.0.0.1:<rest_port>）提供 POST /mcp，使用独立 webcasa-mcp 密钥并硬锁 SELECT-only 账号 wc_mcp。',
    },
    bullets: {
      en: [
        'WODENBASE_MCP_API_KEY is never mixed into linked application environment variables',
        'Pairs with Web.Casa’s 3-layer ReadonlyQueryService (wc_ro + RO tx + 5s KILL QUERY)',
      ],
      zh: [
        'WODENBASE_MCP_API_KEY 永不混入业务应用环境变量，隔离 AI 凭据与业务写权限',
        '同时配合控制面 3 重只读 SQL 沙箱（wc_ro + 只读事务 + 5s 主动 KILL QUERY）',
      ],
    },
    codeTitle: {
      en: 'Local MCP config targeting host-mapped WodenBase /mcp',
      zh: '本地 AI 工具接入宿主机回环映射 /mcp 示例',
    },
    codeLang: 'json',
    codeSnippet: `{
  "mcpServers": {
    "wodenbase-ro": {
      "url": "https://127.0.0.1:8739/mcp",
      "headers": {
        "Authorization": "Bearer \${WODENBASE_MCP_API_KEY}"
      }
    }
  }
}`,
  },
];

export interface WodenbaseIsolationItem {
  name: string;
  badge: Record<Locale, string>;
  accent: AccentTone;
  detail: Record<Locale, string>;
}

export const WODENBASE_ACCOUNTS: WodenbaseIsolationItem[] = [
  {
    name: 'app@%',
    badge: { en: 'App Read / Write', zh: '业务读写账号' },
    accent: 'blue',
    detail: {
      en: 'Scoped solely to the target application database; owns the optional webcasa-rest API key when enable_rest is enabled.',
      zh: '仅授予目标业务库权限；用于业务连接、标准 mysql 客户端接入以及可选的 webcasa-rest 密钥。',
    },
  },
  {
    name: 'wc_ro@%',
    badge: { en: 'SELECT-Only SQL', zh: '只读 SQL 沙箱' },
    accent: 'emerald',
    detail: {
      en: 'Provisioned on demand on first read-only query; runs inside START TRANSACTION READ ONLY with 5s timeout, KILL QUERY & 200-row cap.',
      zh: '首次只读查询时由 ReadonlyQueryService 按需创建，强制只读事务、5 秒超时主动 KILL QUERY 与 200 行熔断。',
    },
  },
  {
    name: 'wc_mcp@%',
    badge: { en: 'SELECT-Only MCP', zh: '独立只读 MCP' },
    accent: 'rose',
    detail: {
      en: 'Owns the optional webcasa-mcp API key on port 8739; isolated from app write credentials and never injected into apps.',
      zh: '独占可选 8739 端口 webcasa-mcp 密钥，权限硬锁 SELECT-only，绝不注入业务应用环境变量。',
    },
  },
  {
    name: 'wc_metrics@%',
    badge: { en: 'Telemetry Only', zh: '隔离指标采集' },
    accent: 'amber',
    detail: {
      en: 'Dedicated least-privilege account for live health & MySQL-family metrics scraping without touching user tables.',
      zh: '独立最小权限监控账号，负责采集连接数与运行指标，不触碰任何业务数据表。',
    },
  },
];

export const WODENBASE_VOLUMES: WodenbaseIsolationItem[] = [
  {
    name: '/var/lib/wodenbase',
    badge: { en: 'Data · 10001:10001', zh: '数据卷 · 非 root' },
    accent: 'blue',
    detail: {
      en: 'Named wodenbase_data_<service>; preserves full database files safely across image upgrades and restarts.',
      zh: '独立命名卷 wodenbase_data_<服务名>，容器重启与版本升级全程持久化业务数据。',
    },
  },
  {
    name: '/var/lib/wodenbase-backup',
    badge: { en: 'Backup · Never /tmp', zh: '独立备份暂存卷' },
    accent: 'amber',
    detail: {
      en: 'Named wodenbase_backup_<service>; stages the native backup repo and uncompressed bundle before streaming gzip upload to S3.',
      zh: '独立命名卷 wodenbase_backup_<服务名>，先在卷内生成原生备份库与未压缩 bundle，再流式 gzip 分片直传 S3。',
    },
  },
  {
    name: '/etc/wodenbase/tls:ro',
    badge: { en: 'Read-Only TLS', zh: '只读证书卷' },
    accent: 'emerald',
    detail: {
      en: 'Mounted read-only with managed server cert & key, shared cleanly between MySQL STARTTLS (8738) and opt-in HTTPS (8739).',
      zh: '只读挂载托管 TLS 证书与私钥，同时服务 8738 MySQL STARTTLS 与可选 8739 HTTPS。',
    },
  },
];

export interface WodenbaseCompareRow {
  dimension: Record<Locale, string>;
  wodenbase: Record<Locale, string>;
  mysql: Record<Locale, string>;
  postgres: Record<Locale, string>;
}

export const WODENBASE_COMPARE_ROWS: WodenbaseCompareRow[] = [
  {
    dimension: { en: 'Wire Protocol', zh: '默认连接协议' },
    wodenbase: { en: 'MySQL 8.0 (:8738)', zh: 'MySQL 8.0（:8738）' },
    mysql: { en: 'MySQL 8.4 (:3306)', zh: 'MySQL 8.4（:3306）' },
    postgres: { en: 'PostgreSQL (:5432)', zh: 'PostgreSQL（:5432）' },
  },
  {
    dimension: { en: 'Public TLS Gateway', zh: '公网强制 TLS' },
    wodenbase: { en: 'STARTTLS + CIDR', zh: 'STARTTLS + 白名单' },
    mysql: { en: 'STARTTLS + CIDR', zh: 'STARTTLS + 白名单' },
    postgres: { en: 'STARTTLS + PgDog', zh: 'STARTTLS + PgDog' },
  },
  {
    dimension: { en: 'HTTP / AI Native API', zh: '原生 HTTP / MCP' },
    wodenbase: { en: 'Built-in 8739 (opt-in)', zh: '内置 8739（可选）' },
    mysql: { en: 'Via Web.Casa /mcp', zh: '经 Web.Casa /mcp' },
    postgres: { en: 'PostgREST + Edge SQL', zh: 'PostgREST + HTTP SQL' },
  },
  {
    dimension: { en: 'S3 Backup Engine', zh: 'S3 备份方式' },
    wodenbase: { en: 'wodenbase-backup (local)', zh: '原生备份 · 本机' },
    mysql: { en: 'mysqldump (local)', zh: 'mysqldump · 本机' },
    postgres: { en: 'WAL-G / pg_dump', zh: 'WAL-G / pg_dump' },
  },
  {
    dimension: { en: 'Memory Budget Guard', zh: '小主机内存控制' },
    wodenbase: { en: 'Auto 256 / 512 MiB', zh: '自动 256 / 512 MiB' },
    mysql: { en: 'Container cgroup', zh: '容器 cgroup 上限' },
    postgres: { en: 'Container cgroup', zh: '容器 cgroup 上限' },
  },
  {
    dimension: { en: 'TTL Branching', zh: 'TTL 分支克隆' },
    wodenbase: { en: 'Standalone only', zh: '按需独立创建' },
    mysql: { en: 'Standalone only', zh: '按需独立创建' },
    postgres: { en: 'Full / Schema + TTL', zh: '支持（15m–30d）' },
  },
];

export const WODENBASE_BACKUP_STEPS: Array<{
  step: string;
  accent: AccentTone;
  title: Record<Locale, string>;
  desc: Record<Locale, string>;
}> = [
  {
    step: '01',
    accent: 'amber',
    title: {
      en: 'Native repo & uncompressed bundle on backup volume',
      zh: '独立备份卷生成原生库与未压缩 bundle',
    },
    desc: {
      en: 'Runs BACKUP DATABASE inside the container to build a native repository and export an uncompressed bundle on /var/lib/wodenbase-backup (never host /tmp).',
      zh: '在容器内执行原生 BACKUP DATABASE 于 /var/lib/wodenbase-backup 生成备份仓库并导出未压缩 bundle（绝不写宿主机 /tmp）。',
    },
  },
  {
    step: '02',
    accent: 'blue',
    title: {
      en: 'Streaming gzip multipart upload to S3 / R2',
      zh: '流式 gzip 压缩并分片直传 S3 / R2',
    },
    desc: {
      en: 'Compresses the staged bundle on the fly into *.wodenbase.bundle.gz during multipart upload to S3/R2/MinIO. S3 credentials use AES-256-GCM; enable bucket SSE for archives.',
      zh: '读取暂存 bundle 时边流式 gzip 压缩为 *.wodenbase.bundle.gz 边分片上传至 S3/R2/MinIO；凭据经 AES-256-GCM 静态加密，归档建议开启桶侧 SSE。',
    },
  },
  {
    step: '03',
    accent: 'emerald',
    title: {
      en: 'Restore plan preview + execution-time verification',
      zh: '恢复计划预览 + 执行期完整性与指纹校验',
    },
    desc: {
      en: 'Restore Plan outlines the exact overwrite/new-service steps first; during restore execution Web.Casa verifies S3 archive integrity, local disk headroom, and rest_encrypt_key SHA-256 fingerprint compatibility.',
      zh: 'Restore Plan 先展示将执行的恢复步骤；正式执行恢复时实时校验远端归档完整性、本地磁盘余量与 rest_encrypt_key SHA-256 指纹兼容性，可配合 Protect 锁防误删。',
    },
  },
];

export const WODENBASE_FAQ: Record<Locale, FaqItem[]> = {
  en: [
    {
      q: 'Can I connect to Web.Casa’s managed WodenBase using standard mysql CLI and MySQL drivers?',
      a: 'Yes. WodenBase listens on port 8738 using the MySQL 8.0 wire protocol, and Web.Casa configures mysql_native_password by default. Connect via mysql CLI (using --ssl-mode=VERIFY_IDENTITY against a matching gateway hostname SAN), mariadb CLI, DataGrip, DBeaver, Prisma, Drizzle, PyMySQL, or Go drivers with the provisioned app account (never root@localhost).',
    },
    {
      q: 'How is port 8739 isolated, and what is required to turn on REST SQL or MCP?',
      a: 'Both enable_rest and enable_mcp are disabled by default and require managed Server TLS (WB_REST_TLS_MODE=required) before container startup. Inside the container, HTTPS listens on 0.0.0.0:8739 so co-located apps on the private Docker bridge can reach it; on the host, the port binding is strictly 127.0.0.1:<rest_port> (defaults to 8739 if available, or an auto-allocated host port shown in the console) and is never published on public 0.0.0.0.',
    },
    {
      q: 'How does automatic memory tuning work on a 2 GB or 4 GB VPS?',
      a: 'Web.Casa automatically computes WB_MEMORY_TARGET (default 256 MiB), WB_MEMORY_LIMIT (default 512 MiB), and WB_TOKIO_WORKERS (defaults to 2 when CPU limit is unset, or clamps to 1–8 from container CPU quota) so they always satisfy 0 < WB_MEMORY_TARGET <= WB_MEMORY_LIMIT <= container.memory_mb, preventing runaway RAM spikes on small VPS hosts.',
    },
    {
      q: 'How do native WodenBase S3 backups work and how much local disk space is needed?',
      a: 'On control-plane standalone instances, Web.Casa runs native BACKUP DATABASE into /var/lib/wodenbase-backup, exports an uncompressed bundle there, and streams gzip compression on the fly into *.wodenbase.bundle.gz on S3/R2/MinIO. Because the native repo and uncompressed bundle coexist transiently before cleanup, reserve roughly 2× your dataset size on the backup volume. S3 credentials use AES-256-GCM in Web.Casa; enable bucket SSE for archive encryption.',
    },
    {
      q: 'Does Web.Casa ship ARM64 images for WodenBase, and which release includes it?',
      a: 'Yes. Web.Casa builds and publishes a multi-arch linux/amd64 + linux/arm64 image (ghcr.io/web-casa/wodenbase:1.1.3) directly from verified upstream Apache-2.0 release binaries with SHA-256 checksum verification. WodenBase support is complete on the v2 branch and ships in the next v2.0.0-rc release after v2.0.0-rc.10.',
    },
  ],
  zh: [
    {
      q: '托管在 Web.Casa 中的 WodenBase 可以直接用标准 mysql 客户端和 MySQL 驱动连接吗？',
      a: '完全可以。WodenBase 8738 端口原生兼容 MySQL 8.0 线协议，且 Web.Casa 默认配置 mysql_native_password。使用官方 mysql CLI（域名公网连接建议使用 --ssl-mode=VERIFY_IDENTITY 校验网关证书 SAN）、mariadb CLI、DataGrip、DBeaver 或 Prisma / Drizzle / PyMySQL 等驱动，通过自动创建的应用账号（如 app，而非 root@localhost）即可直接连接。',
    },
    {
      q: '8739 端口（REST SQL / MCP）如何隔离？开启前有什么前提？',
      a: 'enable_rest 与 enable_mcp 默认关闭，开启前必须先启用托管 Server TLS（WB_REST_TLS_MODE=required）。容器内监听 0.0.0.0:8739 以便私有 Docker 网桥上的同机业务容器调用；宿主机端口映射严格绑定 127.0.0.1:<rest_port>（优先分配 8739，若冲突自动分配其他可用端口，可在控制台查看），绝不向公网 0.0.0.0 暴露。',
    },
    {
      q: '在 2 GB 或 4 GB 轻量 VPS 上运行 WodenBase 会不会内存失控？',
      a: '不会。Web.Casa 会根据容器资源配额自动计算并校验 WB_MEMORY_TARGET（默认 256 MiB）、WB_MEMORY_LIMIT（默认 512 MiB）与 WB_TOKIO_WORKERS（未设 CPU 上限时默认 2，配置配额后按核数钳制在 1–8），强制满足 0 < WB_MEMORY_TARGET <= WB_MEMORY_LIMIT <= 容器内存上限。',
    },
    {
      q: 'WodenBase 的原生 S3 备份如何工作？需要预留多少本地磁盘空间？',
      a: '针对控制面本机单实例，Web.Casa 先在独立备份卷（/var/lib/wodenbase-backup）创建原生备份仓库并导出未压缩 bundle，随后边读取边流式 gzip 压缩上传为 S3 上的 *.wodenbase.bundle.gz。由于原生仓库与未压缩 bundle 会在清理前短暂共存，小磁盘 VPS 建议为备份卷预留约 2 倍数据集的可用空间。S3 凭据采用 AES-256-GCM 静态加密，归档文件建议开启存储桶侧 SSE。',
    },
    {
      q: '是否支持 ARM64 服务器？哪个版本包含 WodenBase？',
      a: '支持。Web.Casa 基于上游 Apache-2.0 官方二进制（构建期强校验 SHA-256）发布多架构镜像 ghcr.io/web-casa/wodenbase:1.1.3，原生支持 linux/amd64 与 linux/arm64。WodenBase 全栈能力已合入 v2 分支，将随 v2.0.0-rc.10 之后的下一版 v2.0.0-rc 正式发布。',
    },
  ],
};
