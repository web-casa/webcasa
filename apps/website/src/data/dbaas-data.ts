// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { FaqItem, Locale } from './site-content';
import type { AccentTone } from './features-data';
import type { SolarIconName } from '@/components/atelier/SolarIcons';

export type DbaasEngineId =
  | 'postgres'
  | 'mysql'
  | 'mariadb'
  | 'redis'
  | 'valkey'
  | 'mongodb'
  | 'wodenbase';

export interface DbaasEngineSpec {
  id: DbaasEngineId;
  name: string;
  iconSrc: string;
  accent: AccentTone;
  category: Record<Locale, string>;
  /** Short version token for compact single-line matrix headers (e.g. "18", "8.4 LTS"). */
  shortVersion: string;
  defaultVersion: Record<Locale, string>;
  ports: string;
  tagline: Record<Locale, string>;
  capabilities: {
    publicTls: Record<Locale, string> | null;
    publicTlsShort: Record<Locale, string> | null;
    s3Backup: Record<Locale, string>;
    s3BackupShort: Record<Locale, string>;
    dataBrowser: boolean;
    readonlySql: Record<Locale, string> | null;
    readonlySqlShort: Record<Locale, string> | null;
    branching: Record<Locale, string> | null;
    branchingShort: Record<Locale, string> | null;
    special: Record<Locale, string>;
  };
  highlights: Record<Locale, string[]>;
  codeTitle: Record<Locale, string>;
  codeLang: 'shellscript' | 'json';
  codeSnippet: string;
}

export const DBAAS_ENGINES: DbaasEngineSpec[] = [
  {
    id: 'postgres',
    name: 'PostgreSQL',
    iconSrc: '/icons/postgresql.svg',
    accent: 'blue',
    category: { en: 'Relational + Vector', zh: '关系型 + 向量' },
    shortVersion: '18',
    defaultVersion: { en: '18 (presets 17–19)', zh: '18（预设 17–19）' },
    ports: '5432',
    tagline: {
      en: 'Flagship self-hosted DBaaS stack with PgDog pooling, PostgREST, Edge HTTP SQL, TTL branches, Performance Advisor, Studio Lite & pgvector.',
      zh: '最完整的自托管 DBaaS 旗舰栈：PgDog 连接池、PostgREST、Edge HTTP SQL、TTL 分支、性能顾问、Studio Lite 与 pgvector。',
    },
    capabilities: {
      publicTls: { en: 'STARTTLS + CIDR + DNS-Only', zh: 'STARTTLS + 白名单 + 灰云域名' },
      publicTlsShort: { en: 'STARTTLS', zh: 'STARTTLS' },
      s3Backup: { en: 'WAL-G / pg_dump + restore branch', zh: 'WAL-G / pg_dump + 恢复分支' },
      s3BackupShort: { en: 'WAL-G / pg_dump', zh: 'WAL-G / pg_dump' },
      dataBrowser: true,
      readonlySql: { en: '4-layer Extended Query RO', zh: '4 重防线（Extended Query）' },
      readonlySqlShort: { en: '4-layer RO', zh: '4 重防线' },
      branching: { en: 'full / schema_only + TTL', zh: 'full / schema_only + TTL' },
      branchingShort: { en: 'TTL 15m–30d', zh: 'TTL 15m–30d' },
      special: {
        en: 'PgDog Pooled/Direct, PostgREST, Edge HTTP SQL, Advisor, Studio Lite & pgvector',
        zh: 'PgDog 双连接串、PostgREST、Edge HTTP SQL、性能顾问、Studio Lite 与 pgvector',
      },
    },
    highlights: {
      en: [
        'Managed WAL-G (17/18) + isolated 128 MiB PgDog emitting Pooled & Direct URIs',
        'Optional 96 MiB PostgREST (HS256 JWT) & Edge HTTP SQL over existing port 443',
        'Streaming full / schema_only branches with 15 min–30 day auto-reaping TTL',
      ],
      zh: [
        '托管 WAL-G（17/18）支持 PITR；128 MiB 隔离 PgDog 签发 Pooled / Direct 双连接串',
        '一键开启 96 MiB PostgREST（HS256 JWT）与 Edge HTTP SQL（复用 443 端口）',
        '流式 full / schema_only 分支克隆，支持 15 分钟至 30 天 TTL 自动回收',
      ],
    },
    codeTitle: {
      en: 'Vercel / Prisma / Drizzle via PgDog Pooled & Direct TLS',
      zh: 'Vercel / Prisma / Drizzle 接入 PgDog 双连接串',
    },
    codeLang: 'shellscript',
    codeSnippet: `HOST="pg-prod.example.com"
SSL="sslmode=verify-full&sslrootcert=./ca.pem"

# Serverless runtime via PgDog pooler (:25433)
DATABASE_URL="postgresql://app:<PW>@\${HOST}:25433/db?\${SSL}"

# Schema migrations via direct STARTTLS (:25432)
DIRECT_URL="postgresql://app:<PW>@\${HOST}:25432/db?\${SSL}"`,
  },
  {
    id: 'mysql',
    name: 'MySQL',
    iconSrc: '/icons/mysql.svg',
    accent: 'blue',
    category: { en: 'Relational SQL', zh: '关系型 SQL' },
    shortVersion: '8.4 LTS',
    defaultVersion: { en: '8.4 LTS (presets 9.7, 26.10)', zh: '8.4 LTS（预设 9.7 / 26.10）' },
    ports: '3306',
    tagline: {
      en: 'Production MySQL 8.4 LTS with mandatory STARTTLS gateway, native Server TLS, AI read-only SQL, S3 backups & isolated metrics.',
      zh: '面向生产的 MySQL 8.4 LTS：强制 STARTTLS 网关、原生 Server TLS、AI 只读 SQL、流式 S3 备份与隔离监控。',
    },
    capabilities: {
      publicTls: { en: 'STARTTLS + CIDR + DNS-Only', zh: 'STARTTLS + 白名单 + 灰云域名' },
      publicTlsShort: { en: 'STARTTLS', zh: 'STARTTLS' },
      s3Backup: { en: 'Streaming mysqldump (local)', zh: '流式 mysqldump（本机单实例）' },
      s3BackupShort: { en: 'mysqldump (local)', zh: 'mysqldump · 本机' },
      dataBrowser: true,
      readonlySql: { en: '3-layer wc_ro + RO tx + 5s', zh: '3 重防线（wc_ro + 只读事务）' },
      readonlySqlShort: { en: '3-layer RO', zh: '3 重防线' },
      branching: null,
      branchingShort: null,
      special: {
        en: 'Native Server TLS, isolated MySQL metrics & version-safe upgrade guardrails',
        zh: '原生 Server TLS、隔离指标采集与跨版本升级安全护栏',
      },
    },
    highlights: {
      en: [
        'Protocol-aware MySQL STARTTLS gateway with fail-closed IPv4/IPv6 CIDR allowlist',
        'Engine-enforced wc_ro read-only SQL & Schema Overview for safe AI/MCP inspection',
        'Streaming mysqldump S3/R2 backups (standalone local) with preflight & Protect locks',
      ],
      zh: [
        '协议感知 MySQL STARTTLS 网关，空 CIDR 白名单默认 Fail-Closed 拒连',
        '引擎层 wc_ro 最小权限账号 + 只读事务 + 5 秒超时，安全供 AI/MCP 排查',
        '本机单实例流式 mysqldump 备份至 S3/R2，支持预检、Protect 锁定与恢复向导',
      ],
    },
    codeTitle: {
      en: 'Verified MySQL 8.4 mandatory TLS connection',
      zh: 'MySQL 8.4 强制 TLS 校验连接',
    },
    codeLang: 'shellscript',
    codeSnippet: `mysql \\
  --host=mysql-prod.example.com \\
  --port=23306 \\
  --user=app_user --password \\
  --ssl-mode=VERIFY_IDENTITY \\
  --ssl-ca=./webcasa-ca.pem \\
  appdb`,
  },
  {
    id: 'mariadb',
    name: 'MariaDB',
    iconSrc: '/icons/mariadb.svg',
    accent: 'emerald',
    category: { en: 'Relational SQL', zh: '关系型 SQL' },
    shortVersion: '11.4',
    defaultVersion: { en: '11.4 WAL-G (presets 11.8, 12.3)', zh: '11.4 WAL-G（预设 11.8 / 12.3）' },
    ports: '3306',
    tagline: {
      en: 'MariaDB 11.4+ with native Server TLS, streaming full/schema_only branching + TTL reaper, AI read-only SQL & S3 backups.',
      zh: 'MariaDB 11.4+ 全栈托管：原生 Server TLS、流式分支克隆与 TTL 自动回收、AI 三重只读 SQL 与 S3 备份恢复。',
    },
    capabilities: {
      publicTls: { en: 'STARTTLS + CIDR + DNS-Only', zh: 'STARTTLS + 白名单 + 灰云域名' },
      publicTlsShort: { en: 'STARTTLS', zh: 'STARTTLS' },
      s3Backup: { en: 'Physical / mariadb-dump + branch', zh: '物理 / 流式 dump + 恢复分支' },
      s3BackupShort: { en: 'Physical / dump', zh: '物理 / dump' },
      dataBrowser: true,
      readonlySql: { en: '3-layer wc_ro + RO tx + 5s', zh: '3 重防线（wc_ro + 只读事务）' },
      readonlySqlShort: { en: '3-layer RO', zh: '3 重防线' },
      branching: { en: 'full / schema_only + TTL', zh: 'full / schema_only + TTL' },
      branchingShort: { en: 'TTL 15m–30d', zh: 'TTL 15m–30d' },
      special: {
        en: 'Read-only TLS cert volume mount, streaming branching & S3 restore branch registration',
        zh: '只读证书卷原生 TLS、流式分支克隆与 S3 备份恢复分支登记',
      },
    },
    highlights: {
      en: [
        'Stream-clone full or schema_only MariaDB branches directly container-to-container',
        'Read-only TLS certificate volume for native Server TLS + mandatory STARTTLS',
        'Register S3-restored MariaDB instances as TTL-reaped drill branches in one click',
      ],
      zh: [
        '容器间直接流式克隆 full / schema_only 分支，不占用宿主机巨型临时磁盘',
        '只读证书卷开启原生 Server TLS，并与公网 STARTTLS 网关端到端加密',
        '支持将 S3 还原的隔离实例登记为带 TTL 自动回收的演练分支',
      ],
    },
    codeTitle: {
      en: 'MariaDB 11.4 mandatory TLS connection',
      zh: 'MariaDB 11.4 强制 TLS 连接验证',
    },
    codeLang: 'shellscript',
    codeSnippet: `mariadb \\
  --host=maria-prod.example.com \\
  --port=23306 \\
  --user=app_user --password \\
  --ssl-verify-server-cert \\
  --ssl-ca=./webcasa-ca.pem \\
  appdb`,
  },
  {
    id: 'redis',
    name: 'Redis',
    iconSrc: '/icons/redis.svg',
    accent: 'rose',
    category: { en: 'In-Memory KV', zh: '内存键值缓存' },
    shortVersion: '8.2',
    defaultVersion: { en: '8.2 (presets 7.4–8.12)', zh: '8.2（预设 7.4–8.12）' },
    ports: '6379',
    tagline: {
      en: 'Managed Redis with container memory limits, AOF persistence, mandatory requirepass, Implicit TLS (rediss://) gateway & key browser.',
      zh: '生产托管 Redis：容器级内存配额、AOF 持久化、强制密码认证、隐式 TLS（rediss://）公网网关与键空间浏览器。',
    },
    capabilities: {
      publicTls: { en: 'Implicit TLS (rediss://) + CIDR', zh: '隐式 TLS (rediss://) + 白名单' },
      publicTlsShort: { en: 'Implicit TLS', zh: '隐式 TLS' },
      s3Backup: { en: 'RDB / WAL-G to S3/R2', zh: 'RDB / WAL-G 备份与恢复' },
      s3BackupShort: { en: 'RDB / WAL-G', zh: 'RDB / WAL-G' },
      dataBrowser: true,
      readonlySql: null,
      readonlySqlShort: null,
      branching: null,
      branchingShort: null,
      special: {
        en: 'Strong-password gate before public TLS, AOF persistence & container cgroup limits',
        zh: '公网 TLS 前置强密码校验、AOF 持久化与容器级资源配额',
      },
    },
    highlights: {
      en: [
        'Byte-0 Implicit TLS (rediss://) handshake with mandatory strong-password enforcement',
        'In-console paginated key browser without exposing port 6379 to 0.0.0.0',
        'Scheduled S3/R2 RDB snapshot backups with preflight checks and guided restore',
      ],
      zh: [
        '公网入口首字节强制隐式 TLS（rediss://）握手，开启前强制校验强密码',
        '控制台内置分页键空间浏览器，无需裸露 6379 端口即可排查缓存与 TTL',
        '支持 S3/R2 定时 RDB 快照备份、四步连通性预检与向导式安全恢复',
      ],
    },
    codeTitle: {
      en: 'Redis Implicit TLS (rediss://) with CA verification',
      zh: 'Redis 隐式 TLS（rediss://）证书校验连接',
    },
    codeLang: 'shellscript',
    codeSnippet: `REDIS_URL="rediss://default:<PW>@redis.example.com:26379/0"

redis-cli \\
  -u "$REDIS_URL" \\
  --cacert ./webcasa-ca.pem \\
  PING`,
  },
  {
    id: 'valkey',
    name: 'Valkey',
    iconSrc: '/icons/valkey.svg',
    accent: 'blue',
    category: { en: 'Open-Source KV', zh: '开源键值引擎' },
    shortVersion: '8.1',
    defaultVersion: { en: '8.1 (presets 7.2–9.2)', zh: '8.1（预设 7.2–9.2）' },
    ports: '6379',
    tagline: {
      en: 'BSD-licensed Valkey 7.2–9.2 with Redis-compatible Implicit TLS, data browser, S3 backups & automatic forkless persistence on 9.2+.',
      zh: 'BSD 许可的 Valkey 7.2–9.2：隐式 TLS 网关、键空间浏览器、S3 备份与监控，9.2+ 自动启用无 fork 持久化。',
    },
    capabilities: {
      publicTls: { en: 'Implicit TLS (rediss://) + CIDR', zh: '隐式 TLS (rediss://) + 白名单' },
      publicTlsShort: { en: 'Implicit TLS', zh: '隐式 TLS' },
      s3Backup: { en: 'Streaming RDB (local)', zh: '流式 RDB（本机单实例）' },
      s3BackupShort: { en: 'RDB (local)', zh: 'RDB · 本机' },
      dataBrowser: true,
      readonlySql: null,
      readonlySqlShort: null,
      branching: null,
      branchingShort: null,
      special: {
        en: 'Auto-enables --forkless-infrastructure-enabled on Valkey 9.2+ to avoid fork RAM spikes',
        zh: 'Valkey 9.2+ 自动启用 prefer-forkless 无 fork 持久化，避免小内存 VPS 尖峰 OOM',
      },
    },
    highlights: {
      en: [
        'Core parity with Redis: Implicit TLS gateway, CIDR allowlist, data browser & local S3 RDB',
        'Automatically enables forkless persistence flags on Valkey 9.2+ for small-VPS safety',
        'Drop-in wire compatibility with existing Redis clients, BullMQ & Sidekiq',
      ],
      zh: [
        '与 Redis 核心能力对齐：隐式 TLS 网关、CIDR 白名单、数据浏览器与本机 S3 RDB',
        '检测到 Valkey 9.2+ 镜像时自动开启无 fork 持久化，保护轻量 VPS 内存水位',
        '无缝兼容现有 Redis 客户端、队列与缓存 SDK，零协议迁移成本',
      ],
    },
    codeTitle: {
      en: 'Valkey 8.1+ Implicit TLS (Redis wire-compatible)',
      zh: 'Valkey 8.1+ 隐式 TLS 连接（兼容 Redis 协议）',
    },
    codeLang: 'shellscript',
    codeSnippet: `VALKEY_URL="rediss://default:<PW>@valkey.example.com:26379/0"

valkey-cli \\
  -u "$VALKEY_URL" \\
  --cacert ./webcasa-ca.pem \\
  INFO server`,
  },
  {
    id: 'mongodb',
    name: 'MongoDB',
    iconSrc: '/icons/mongodb.svg',
    accent: 'emerald',
    category: { en: 'Document Store', zh: '文档型数据库' },
    shortVersion: '8',
    defaultVersion: { en: '8 WAL-G (preset 9)', zh: '8 WAL-G（预设 9）' },
    ports: '27017',
    tagline: {
      en: 'Managed MongoDB 8 with WAL-G S3 streaming backups, container memory limits, private bridge networking & collection browser.',
      zh: '托管 MongoDB 8：内置 WAL-G 流式 S3 备份镜像、容器内存配额、私网桥接隔离、可选副本集与文档浏览器。',
    },
    capabilities: {
      publicTls: null,
      publicTlsShort: null,
      s3Backup: { en: 'WAL-G / mongodump to S3/R2', zh: 'WAL-G / mongodump 备份恢复' },
      s3BackupShort: { en: 'WAL-G / dump', zh: 'WAL-G / dump' },
      dataBrowser: true,
      readonlySql: null,
      readonlySqlShort: null,
      branching: null,
      branchingShort: null,
      special: {
        en: 'Managed WAL-G image (8.0), container limits, optional replica set & MONGODB_URL injection',
        zh: '托管 WAL-G 镜像（8.0）、容器配额、可选单节点副本集与 MONGODB_URL 自动注入',
      },
    },
    highlights: {
      en: [
        'Defaults to managed MongoDB 8 (mongodb-walg:8.0) with container CPU & memory limits',
        'Stays private on internal Docker bridge; linked apps receive MONGODB_URL automatically',
        'In-console collection explorer plus scheduled S3/R2 backups and guided restore',
      ],
      zh: [
        '默认托管 MongoDB 8（mongodb-walg:8.0），支持容器级内存与 CPU 配额上限',
        '保持私网桥接隔离，关联应用自动注入指向容器内网端口的 MONGODB_URL',
        '内置集合与文档浏览器，支持 S3/R2 定时备份与向导式恢复',
      ],
    },
    codeTitle: {
      en: 'Private linked MongoDB 8 URL (auto-injected MONGODB_URL)',
      zh: '同机应用自动注入的 MongoDB 8 私网连接（MONGODB_URL）',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Auto-injected as MONGODB_URL on the private bridge:
# mongodb://root:<PW>@mongodb-app:27017/app?authSource=admin
mongosh "$MONGODB_URL" --eval "db.runCommand({ ping: 1 })"

# Optional remote inspection over SSH tunnel
ssh -N -L 27017:127.0.0.1:27017 ubuntu@203.0.113.10`,
  },
  {
    id: 'wodenbase',
    name: 'WodenBase',
    iconSrc: '/icons/wodenbase.svg',
    accent: 'amber',
    category: { en: 'MySQL-Compat + REST/MCP', zh: 'MySQL 兼容 + REST/MCP' },
    shortVersion: '1.1.4',
    defaultVersion: { en: '1.1.4 (multi-arch GHCR)', zh: '1.1.4（多架构镜像）' },
    ports: '8738',
    tagline: {
      en: 'MySQL 8.0 wire-compatible database (8738) with native wodenbase-backup S3 snapshots, STARTTLS gateway, AI read-only SQL & optional loopback HTTPS REST/MCP (8739).',
      zh: '兼容 MySQL 8.0 协议（8738 端口），集成原生 wodenbase-backup S3 备份、STARTTLS 网关、AI 只读 SQL 与可选回环 HTTPS REST/MCP（8739）。',
    },
    capabilities: {
      publicTls: { en: 'MySQL STARTTLS + CIDR + DNS-Only', zh: 'MySQL STARTTLS + 白名单 + 灰云域名' },
      publicTlsShort: { en: 'STARTTLS', zh: 'STARTTLS' },
      s3Backup: { en: 'Native wodenbase-backup (local)', zh: '原生 wodenbase-backup（本机）' },
      s3BackupShort: { en: 'wodenbase-backup', zh: '原生备份 · 本机' },
      dataBrowser: true,
      readonlySql: { en: '3-layer wc_ro + 5s KILL QUERY', zh: '3 重防线 + 5s KILL QUERY' },
      readonlySqlShort: { en: '3-layer RO', zh: '3 重防线' },
      branching: null,
      branchingShort: null,
      special: {
        en: 'MySQL 8.0 wire protocol (8738) + opt-in loopback HTTPS REST SQL & read-only MCP (8739)',
        zh: 'MySQL 8.0 协议直连（8738）+ 可选回环 HTTPS REST SQL 与只读 MCP（8739）',
      },
    },
    highlights: {
      en: [
        'Connect directly with standard mysql CLI & drivers over port 8738 + mandatory STARTTLS',
        'Native wodenbase-backup stages a bundle on its dedicated backup volume before S3 upload',
        'Opt-in port 8739 binds strictly to 127.0.0.1 for HTTPS REST SQL & scoped read-only wc_mcp',
      ],
      zh: [
        '8738 端口原生兼容 MySQL 8.0 协议，可直接用标准 mysql 客户端与 ORM 加密连接',
        '原生 wodenbase-backup 在独立备份卷暂存后分片上传 S3/R2 并支持向导式恢复',
        '可选 8739 端口仅绑 127.0.0.1 回环，按需提供 HTTPS REST SQL 与只读 wc_mcp',
      ],
    },
    codeTitle: {
      en: 'WodenBase MySQL STARTTLS (8738) & opt-in REST SQL (8739)',
      zh: 'WodenBase MySQL STARTTLS（8738）与可选 REST SQL（8739）',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Standard MySQL client over STARTTLS (verify gateway SAN)
mysql --host=wb-prod.example.com --port=28738 \\
  --user=app --password \\
  --ssl-mode=VERIFY_IDENTITY --ssl-ca=./webcasa-ca.pem app

# Opt-in HTTPS REST SQL (Server TLS + host rest_port)
curl -fsS --cacert ./webcasa-ca.pem \\
  -H "Authorization: Bearer $WODENBASE_REST_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"sql":"SELECT 1"}' \\
  "https://127.0.0.1:\${REST_PORT:-8739}/api/v1/sql"`,
  },
];

export interface DbaasPillar {
  icon: SolarIconName;
  accent: AccentTone;
  badge: Record<Locale, string>;
  title: Record<Locale, string>;
  body: Record<Locale, string>;
  bullets: Record<Locale, string[]>;
}

export const DBAAS_PILLARS: DbaasPillar[] = [
  {
    icon: 'shieldCheck',
    accent: 'emerald',
    badge: { en: 'ZERO-TRUST GATEWAY', zh: '零信任公网边界' },
    title: {
      en: 'Mandatory TLS, fail-closed CIDR & DNS-Only',
      zh: '强制 TLS 网关、空名单拒连与灰云域名',
    },
    body: {
      en: 'External sockets terminate in Web.Casa’s protocol-aware TLS gateway with strict CIDR checks and auto-renewed SAN certificates — never raw container ports on 0.0.0.0.',
      zh: '绝不直接暴露容器端口。所有公网连接必经协议感知 TLS 网关，先过 CIDR 白名单再加密握手，并支持一键灰云域名自动签发 SAN 证书。',
    },
    bullets: {
      en: [
        'Empty CIDR allowlist fails closed by default across all 6 public-TLS engines',
        'Enforces proxied = false (DNS-Only) so CDN proxies never break TCP handshakes',
      ],
      zh: [
        '白名单为空默认拒绝全部公网连接（Fail-Closed），杜绝误开裸露',
        '强制 proxied = false 灰云直连，自动续签证书满足 sslmode=verify-full',
      ],
    },
  },
  {
    icon: 'bolt',
    accent: 'blue',
    badge: { en: 'SERVERLESS POSTGRESQL', zh: 'SERVERLESS POSTGRESQL' },
    title: {
      en: 'PgDog pooling, PostgREST & Edge HTTP SQL',
      zh: 'PgDog 连接池、PostgREST 与 Edge HTTP SQL',
    },
    body: {
      en: 'Built for Vercel, Cloudflare Workers, and edge runtimes. Toggle an isolated PgDog sidecar for Pooled + Direct URIs, or serve PostgREST and HTTP SQL right over port 443.',
      zh: '专为 Vercel、Cloudflare Workers 与边缘函数打造：一键开启隔离 PgDog 签发双连接串，或复用现有 443 端口提供 PostgREST 与 HTTP SQL。',
    },
    bullets: {
      en: [
        'PgDog (128 MiB cap) & PostgREST (96 MiB cap, 0400 in-memory config, HS256 JWT)',
        'Edge HTTP SQL uses non-superuser wc_sql roles, read_only default & 20-stmt batches',
      ],
      zh: [
        'PgDog（128 MiB 上限）与 PostgREST（96 MiB 上限、0400 内存配置、HS256 JWT）',
        'Edge HTTP SQL 采用非超管 wc_sql 角色，默认只读并支持 20 条原子事务批处理',
      ],
    },
  },
  {
    icon: 'history',
    accent: 'amber',
    badge: { en: 'BRANCHING & S3 RECOVERY', zh: '分支克隆与 S3 演练' },
    title: {
      en: 'Streaming TTL branches & verifiable S3 drills',
      zh: '流式 TTL 分支克隆与 S3 恢复演练',
    },
    body: {
      en: 'Clone isolated PostgreSQL or MariaDB branches for PR previews and migration dry runs with automatic TTL reaping, paired with preflighted S3/R2 backups across all 7 engines.',
      zh: '秒级拉起隔离的 PG / MariaDB 分支用于 PR 预览与迁移预演，到期自动回收；全 7 引擎统一配套四步预检 S3/R2 定时备份与向导式恢复。',
    },
    bullets: {
      en: [
        'full / schema_only clones with 15 min–30 day TTL, 2-clone cap & 5-minute rollback',
        'S3-restored PG/MariaDB instances register as TTL-tracked backup_restore branches',
      ],
      zh: [
        'full / schema_only 流式克隆，15m–30d 自动过期回收，全局 2 并发保护小主机',
        '从 S3 还原的隔离库可一键登记为受 TTL 管理的演练分支，零风险校验数据',
      ],
    },
  },
  {
    icon: 'mcp',
    accent: 'rose',
    badge: { en: 'AI-SAFE INSPECTION', zh: 'AI 引擎级安全边界' },
    title: {
      en: 'Engine-enforced read-only SQL & Advisor',
      zh: '引擎层强制只读 SQL 与性能体检',
    },
    body: {
      en: 'Read-only boundaries live inside the database engine — never fragile regex filters — letting AI agents inspect schemas and performance safely without touching production rows.',
      zh: '不依赖脆弱正则拦写 SQL，而是把只读边界下沉到数据库角色与协议层，让 AI 安全排查表结构与性能瓶颈，同时保护生产数据零修改。',
    },
    bullets: {
      en: [
        'PG 4-layer guard (wc_ro + Extended Query + RO tx + 5s); MySQL/MariaDB/WodenBase 3-layer',
        'PG Performance Advisor shares index/bloat diagnostics via MCP with zero raw SQL',
      ],
      zh: [
        'PG 四重防线（wc_ro + Extended Query + 只读事务 + 5s）；MySQL 系三重防线 + 200 行限流',
        'PG 性能体检顾问零原始 SQL 泄漏可接入 MCP；Studio Lite 行编辑显式禁入 MCP',
      ],
    },
  },
];

export interface DbaasPipelineStep {
  step: string;
  label: Record<Locale, string>;
  detail: Record<Locale, string>;
  accent: AccentTone;
}

export const DBAAS_SECURITY_PIPELINE: DbaasPipelineStep[] = [
  {
    step: '01',
    label: { en: 'Fail-Closed CIDR Gate', zh: 'Fail-Closed CIDR 白名单' },
    detail: {
      en: 'Matches IPv4/IPv6 before protocol bytes; empty allowlists reject all public sockets.',
      zh: '握手前校验 IPv4/IPv6 网段；白名单为空默认拒绝全部公网连接。',
    },
    accent: 'rose',
  },
  {
    step: '02',
    label: { en: 'Mandatory Protocol TLS', zh: '协议感知强制 TLS' },
    detail: {
      en: 'Enforces STARTTLS or byte-0 Implicit TLS with SAN certs synced to DNS-Only domains.',
      zh: '按引擎强制 STARTTLS 或隐式 TLS，灰云域名自动续签 SAN 证书。',
    },
    accent: 'emerald',
  },
  {
    step: '03',
    label: { en: 'Scoped Pool & Roles', zh: '最小权限池与角色隔离' },
    detail: {
      en: 'Routes via isolated PgDog, PostgREST, or least-privilege roles; blocks control DBs.',
      zh: '按需经由隔离 PgDog / PostgREST 或受限账号接入，网关层拦截管理库。',
    },
    accent: 'blue',
  },
  {
    step: '04',
    label: { en: 'Private Engine + S3', zh: '私网引擎与 S3 备份' },
    detail: {
      en: 'Engines stay on private bridges; S3 credentials use AES-256-GCM (enable bucket SSE).',
      zh: '容器隔离于私网桥接；S3 凭据 AES-256-GCM 静态加密，归档建议开启桶侧 SSE。',
    },
    accent: 'amber',
  },
];

export const DBAAS_FAQ: Record<Locale, FaqItem[]> = {
  en: [
    {
      q: 'Can I connect Vercel, Cloudflare Workers, Prisma, or Drizzle to a Web.Casa database?',
      a: 'Yes. On control-plane local standalone databases, enable a Public TLS Endpoint with a CIDR allowlist and optional DNS-Only custom hostname. For PostgreSQL, toggle the isolated PgDog sidecar to get both a Pooled DATABASE_URL (for serverless bursts) and a Direct DIRECT_URL (for schema migrations), or enable PostgREST / Edge HTTP SQL directly over HTTPS port 443.',
    },
    {
      q: 'Why do the 7 database engines have different DBaaS capabilities?',
      a: 'Web.Casa maps each feature honestly to what the backend implements cleanly: all 7 engines support container-level resource limits, an in-console Data Explorer, and S3/R2 backups (standalone local for MySQL, Valkey & WodenBase; local + worker nodes for PG, MariaDB, Redis & MongoDB); 6 standalone local engines (all except MongoDB) support the mandatory public TLS gateway; the 4 SQL engines support engine-enforced read-only SQL; PostgreSQL & MariaDB support streaming TTL branching; PostgreSQL adds PgDog, PostgREST, Edge HTTP SQL, Performance Advisor & Studio Lite; and WodenBase adds optional loopback HTTPS REST/MCP on port 8739.',
    },
    {
      q: 'Will database branching or S3 backups OOM-kill a 2 GB VPS?',
      a: 'Branching and S3 multipart uploads stream in bounded memory chunks so control-plane RAM stays low. Branching is capped at 2 concurrent clones with a 5-minute rollback timeout, PgDog is capped at 128 MiB, and PostgREST is capped at 96 MiB. Note on disk headroom: managed WAL-G/streaming engines avoid large host dumps, whereas custom images and WodenBase stage a local bundle (on WodenBase’s dedicated /var/lib/wodenbase-backup volume) before streaming it to S3.',
    },
    {
      q: 'How does Web.Casa guarantee AI agents cannot run DROP or DELETE via read-only SQL?',
      a: 'Web.Casa never relies on regex blacklists. PostgreSQL runs under a dedicated SELECT-only role (wc_ro) using the wire-level Extended Query Protocol inside BEGIN TRANSACTION READ ONLY with a 5-second timeout, blocking multi-statement and escape smuggling. MySQL, MariaDB, and WodenBase use dedicated SELECT-only accounts, READ ONLY transactions, and 5-second query timeouts (plus KILL QUERY on WodenBase).',
    },
    {
      q: 'Does enabling a custom database domain work with Cloudflare proxy (orange cloud)?',
      a: 'No — HTTP CDN proxies break raw TCP database protocols. When you bind a custom hostname through Web.Casa’s managed DNS flow, Web.Casa enforces proxied = false (DNS-Only grey cloud) and automatically re-issues the gateway TLS certificate with the new hostname SAN so sslmode=verify-full works out of the box.',
    },
    {
      q: 'Which Web.Casa release includes all 7 DBaaS engines, including WodenBase and MySQL/Valkey Public TLS?',
      a: 'Web.Casa v2.0.2 ships all 7 managed database engines out of the box: PostgreSQL, MySQL 8.4 LTS, MariaDB 11.4+, Redis, Valkey 7.2–9.2, MongoDB 8, and multi-arch WodenBase 1.1.4 — including mandatory public TLS gateways (all 6 TCP/STARTTLS/Implicit-TLS engines), PgDog, PostgREST, Edge HTTP SQL, TTL branching, engine-enforced read-only SQL, and S3 backups.',
    },
  ],
  zh: [
    {
      q: '应用跑在 Vercel、Cloudflare Workers，或者使用 Prisma / Drizzle，能安全连回自建的 Web.Casa 数据库吗？',
      a: '完全可以。针对控制面本机的单实例数据库，开启公网强制 TLS 端点、配置 CIDR 白名单并一键绑定 Cloudflare DNS-Only 自定义域名即可。对于 PostgreSQL，一键开启隔离 PgDog Sidecar 后会同时生成 Pooled（运行时短连接池）与 Direct（迁移直连）双连接串；边缘无长连接环境还可复用现有 443 端口开启 PostgREST 或 Edge HTTP SQL。',
    },
    {
      q: '为什么 7 大数据库引擎的能力矩阵略有差异？',
      a: '我们严格按后端真实实现与协议边界实事求是列出能力：全部 7 大引擎均支持容器级资源配额、内置数据浏览器与 S3/R2 定时备份恢复（PG / MariaDB / Redis / MongoDB 同时支持远端 Worker 节点备份，MySQL / Valkey / WodenBase 目前限控制面本机单实例）；除 MongoDB 外其余 6 大控制面本机单实例引擎均支持公网强制 TLS 网关；4 大 SQL 引擎支持引擎级强制只读 SQL；PostgreSQL 与 MariaDB 支持流式 TTL 分支克隆；PostgreSQL 独享 PgDog、PostgREST、Edge HTTP SQL、性能体检顾问与 Studio Lite；WodenBase 独享原生 wodenbase-backup 与可选 8739 端口隔离 REST/MCP。',
    },
    {
      q: '在 2 GB 内存的小主机上跑分支克隆或 S3 备份会触发 OOM 吗？',
      a: '流式分支克隆与 S3 分片上传均采用有界内存管道，控制面内存开销极低；同时后端施加了明确上限：全局最多 2 个并发克隆与 5 分钟超时回滚、PgDog 硬上限 128 MiB、PostgREST 硬上限 96 MiB。磁盘余量提示：托管 WAL-G / 流式导出引擎无需在宿主机落盘巨型转储文件，但自定义镜像与 WodenBase 会在本地暂存完整备份包（WodenBase 使用独立备份卷 /var/lib/wodenbase-backup）后再分片上传至 S3，小磁盘主机需预留对应空间。',
    },
    {
      q: 'AI 通过 MCP 调用只读 SQL 时，怎么防止提示词注入绕过并执行 DROP/DELETE？',
      a: 'Web.Casa 绝不依赖容易被绕过的正则黑名单。PostgreSQL 强制切换至最小权限 SELECT-only 角色（wc_ro），并走底层 Extended Query 单语句协议 + BEGIN TRANSACTION READ ONLY + 5 秒超时，在协议与引擎层彻底阻断多语句与转义逃逸；MySQL、MariaDB 与 WodenBase 同样采用最小权限只读账号 + 只读事务 + 5 秒超时（WodenBase 额外触发 KILL QUERY），并统一限制单次最多返回 200 行 / 64 KiB。',
    },
    {
      q: '绑定自定义数据库域名时，能开启 Cloudflare 小黄云代理吗？',
      a: '不能，HTTP CDN 代理会破坏原生 TCP 数据库握手。通过 Web.Casa 一键绑定受管 DNS 域名时，系统会强制以 proxied = false（DNS-Only 灰云直连）创建 A/AAAA 记录，并自动重新签发包含该域名 SAN 的网关证书，直接支持严格的 sslmode=verify-full 校验。',
    },
    {
      q: '哪个 Web.Casa 版本包含全部 7 大引擎（含 WodenBase 及 MySQL / Valkey 公网 TLS）？',
      a: 'Web.Casa v2.0.2 正式版已完整内置全部 7 大托管数据库引擎（PostgreSQL、MySQL 8.4 LTS、MariaDB 11.4+、Redis、Valkey 7.2–9.2、MongoDB 8 与多架构 WodenBase 1.1.4），覆盖公网强制 TLS 网关、PgDog 连接池、PostgREST、Edge HTTP SQL、TTL 分支克隆、引擎级只读 SQL 与全引擎 S3 备份恢复。',
    },
  ],
};
