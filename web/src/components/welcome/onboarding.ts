// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * First run, in the order that reaches value fastest: the app live at an
 * address with an agent watching it. Only what that needs is asked now; the
 * rest waits on the Setup page. The state lives on the server
 * (`GET/PATCH /settings/onboarding`), so every admin and every browser sees
 * the same progress.
 */

import type { Locale } from '@/i18n'
import { consoleReach } from '@/lib/network-address'

export type StepKey = 'host' | 'reach' | 'agents' | 'app'

export const STEPS: Array<{ key: StepKey; n: string; title: string }> = [
  { key: 'host', n: '01', title: 'Check this machine' },
  { key: 'reach', n: '02', title: 'Reach your apps' },
  { key: 'agents', n: '03', title: 'Connect an agent' },
  { key: 'app', n: '04', title: 'Deploy an app' },
]

const ZH_STEPS: Array<{ key: StepKey; n: string; title: string }> = [
  { key: 'host', n: '01', title: '检查本机环境' },
  { key: 'reach', n: '02', title: '配置访问方式' },
  { key: 'agents', n: '03', title: '连接 AI 助手' },
  { key: 'app', n: '04', title: '部署首个应用' },
]

export function getSteps(
  locale: Locale = 'en'
): Array<{ key: StepKey; n: string; title: string }> {
  return locale === 'zh-CN' ? ZH_STEPS : STEPS
}

/** The subset of the server's onboarding record the flow reads. */
export interface OnboardingLike {
  completed_at?: string | null
  done?: StepKey[]
  later?: Array<{ step: StepKey; reason: string }>
}

/** The next step neither done nor put off, in order; null once all are settled. */
export function nextStep(state: OnboardingLike): StepKey | null {
  const settled = new Set<StepKey>([
    ...(state.done ?? []),
    ...(state.later ?? []).map((l) => l.step),
  ])
  return STEPS.find((step) => !settled.has(step.key))?.key ?? null
}

/** Whether the first-run flow should open on its own for this console. */
export function shouldWelcome(
  state: OnboardingLike | undefined,
  projectCount: number | undefined
): boolean {
  if (!state || projectCount === undefined) return false
  return !state.completed_at && projectCount === 0
}

/** Where one step stands, in words for the Setup list. */
export function stepStatus(
  state: OnboardingLike,
  step: StepKey
): { kind: 'done' | 'later' | 'todo'; note?: string } {
  if (state.done?.includes(step)) return { kind: 'done' }
  const later = state.later?.find((l) => l.step === step)
  if (later) return { kind: 'later', note: later.reason }
  return { kind: 'todo' }
}

/** What a step marked "later" says it is waiting for, so the Setup page can ask again. */
export const LATER_REASONS: Record<StepKey, string> = {
  host: 'Checked later',
  reach:
    'Local / LAN access for now; configure a public domain anytime in Domains settings',
  agents: 'No agent connected yet',
  app: 'Nothing deployed yet',
}

const ZH_LATER_REASONS: Record<StepKey, string> = {
  host: '稍后检查主机环境',
  reach: '暂不配置公网域名（仅本机/局域网访问，稍后可在域名设置中开启）',
  agents: '尚未连接 AI 助手',
  app: '尚未部署应用',
}

const LEGACY_EN_LATER_REASONS: Partial<Record<StepKey, readonly string[]>> = {
  reach: ['Apps stay on this network until a way in is chosen'],
}

export function getLaterReasons(
  locale: Locale = 'en'
): Record<StepKey, string> {
  return locale === 'zh-CN' ? ZH_LATER_REASONS : LATER_REASONS
}

export function localizeLaterReason(
  step: StepKey,
  rawReason: string,
  locale: Locale = 'en'
): string {
  const knownStock = new Set<string>([
    LATER_REASONS[step],
    ZH_LATER_REASONS[step],
    ...(LEGACY_EN_LATER_REASONS[step] ?? []),
  ])
  if (knownStock.has(rawReason)) {
    return getLaterReasons(locale)[step]
  }
  return rawReason
}

/**
 * The commands for connecting the agent you already use: install the skill
 * for your user (`-g`, so no repository is needed; `-y`, so an agent running
 * it is not stopped by a question), then log the CLI in.
 */
export function harnessCommands(consoleOrigin: string): string[] {
  return [
    'bunx skills add web-casa/webcasa --skill webcasa -g -y',
    `bunx @webcasa/cli login ${consoleOrigin}`,
  ]
}

/**
 * One line under the prompt saying where the agent must run, or null for a
 * public console that any agent can reach.
 */
export function reachHint(
  consoleOrigin: string,
  locale: Locale = 'en'
): string | null {
  const kind = consoleReach(consoleOrigin)
  if (locale === 'zh-CN') {
    switch (kind) {
      case 'loopback':
        return '此控制台运行在 localhost，你的 AI 助手必须运行在同一台电脑上。'
      case 'private':
        return '此控制台位于私网中，你的 AI 助手必须运行在可访问该私网的设备上（云端 Agent 和 Claude 客户端沙箱通常无法直连）。'
      case 'public':
        return null
    }
  }
  switch (kind) {
    case 'loopback':
      return 'This console is on localhost, so your agent must run on this computer.'
    case 'private':
      return "This console is on a private network, so your agent must run on a machine that reaches it. Cloud agents and the Claude app's shell can't."
    case 'public':
      return null
  }
}

/** Where the agent must run to reach this console, as prompt lines. */
function whereToRun(consoleOrigin: string, locale: Locale = 'en'): string[] {
  const kind = consoleReach(consoleOrigin)
  if (locale === 'zh-CN') {
    return {
      loopback: [
        `服务器运行在我的本机 localhost 地址上。请在本机能够访问 ${consoleOrigin} 的终端中执行以下命令（云端工作区或远程虚拟机无法访问）。`,
        '',
      ],
      private: [
        `服务器运行在私有网络中。请在能够访问 ${consoleOrigin} 的设备（例如我的电脑）上执行以下命令；云端工作区或隔离虚拟机通常无法直连。`,
        '',
      ],
      public: [],
    }[kind]
  }
  return {
    loopback: [
      `The server runs on my computer at a localhost address. Run these commands on my computer, in a shell that can reach ${consoleOrigin}; a cloud workspace or a VM cannot.`,
      '',
    ],
    private: [
      `The server is on a private network. Run these commands on a machine that can reach ${consoleOrigin}, such as my computer; a cloud workspace or a VM usually cannot.`,
      '',
    ],
    public: [],
  }[kind]
}

/**
 * A prompt to paste into the agent you already use. It checks it can reach
 * this console first (an agent in a cloud workspace or a VM often cannot
 * reach a localhost console), installs the skill for the user, logs the CLI
 * in with your approval in the browser, checks the connection and says what
 * it can now do. It stops on a failure rather than working around it.
 */
export function connectAgentPrompt(
  consoleOrigin: string,
  locale: Locale = 'en'
): string {
  const [skill, login] = harnessCommands(consoleOrigin)
  const where = whereToRun(consoleOrigin, locale)
  if (locale === 'zh-CN') {
    return [
      `请连接到我的 Web.Casa 服务器（${consoleOrigin}），以便帮我部署和运维应用。`,
      '',
      ...where,
      '1. 检查你是否能够访问该服务器：',
      `   curl -sS -o /dev/null -w "%{http_code}\\n" ${consoleOrigin}`,
      `   返回任意 HTTP 状态码即表示可达。如果 curl 无法连接，请直接告诉我你当前运行环境无法访问 ${consoleOrigin} 并停止。`,
      '2. 为当前用户全局安装 Web.Casa skill（在任意代码仓库均可生效）：',
      `   ${skill}`,
      '3. 使用 Web.Casa CLI 登录服务器：',
      `   ${login}`,
      '   命令会打印授权链接并尝试打开浏览器。请把链接展示给我，请我在浏览器中批准登录，并等待命令完成。不要使用 --api-key。',
      '4. 验证登录状态：',
      '   bunx @webcasa/cli whoami',
      `   确认输出已登录到 ${consoleOrigin}。`,
      '5. 阅读 webcasa skill，然后用两三句话告诉我你现在可以在 Web.Casa 上帮我做什么。',
      '',
      '如果任何命令失败，请展示输出并立即停止，不要自行绕过。',
    ].join('\n')
  }
  return [
    `Connect yourself to my Web.Casa server at ${consoleOrigin}, so you can deploy and run my apps on it.`,
    '',
    ...where,
    '1. Check that you can reach the server:',
    `   curl -sS -o /dev/null -w "%{http_code}\\n" ${consoleOrigin}`,
    `   Any HTTP status means it is reachable. If curl cannot connect, tell me you cannot reach ${consoleOrigin} from where you run, and stop.`,
    '2. Install the Web.Casa skill for my user, so it works in every repository:',
    `   ${skill}`,
    '3. Log the Web.Casa CLI in to the server:',
    `   ${login}`,
    '   It prints a link and tries to open my browser. Show me the link, ask me to approve the login there, then wait for the command to finish. Do not use --api-key.',
    '4. Check the connection:',
    '   bunx @webcasa/cli whoami',
    `   It should show that you are logged in to ${consoleOrigin}.`,
    '5. Read the Web.Casa skill, then tell me in two or three sentences what you can now do on Web.Casa.',
    '',
    'If a command fails, show me its output and stop. Do not work around it.',
  ].join('\n')
}

/**
 * What to ask an agent for the first deploy. It works whether or not the
 * agent is logged in yet: it checks first, and only when it isn't does it
 * install the skill and log in, with your approval in the browser, as the
 * connect prompt does. An agent that reaches Web.Casa through MCP tools uses
 * those instead. Then the agent interviews you, one question at a time, about
 * what to deploy or build, says back its plan, and changes nothing on Web.Casa
 * until you confirm. The console watches for the project it creates.
 */
export function deployAppPrompt(
  consoleOrigin: string,
  locale: Locale = 'en'
): string {
  const [skill, login] = harnessCommands(consoleOrigin)
  if (locale === 'zh-CN') {
    return [
      `帮我在我的 Web.Casa 服务器（${consoleOrigin}）上部署并上线第一个应用。`,
      '',
      ...whereToRun(consoleOrigin, locale),
      '1. 先检查是否已登录该服务器：',
      '   bunx @webcasa/cli whoami',
      `   如果显示已登录到 ${consoleOrigin}，直接进入第 2 步。否则执行：`,
      `   - 全局安装 Web.Casa skill：${skill}`,
      `   - 登录 Web.Casa CLI：${login}`,
      '     命令会打印授权链接并尝试打开浏览器。请把链接展示给我，请我在浏览器中批准登录，并等待命令完成。不要使用 --api-key。',
      '   如果你是通过 Web.Casa MCP 工具接入的，请直接使用 MCP 工具并跳过本步。',
      '2. 每次只问我一个问题并等待回答，不要自行假设：',
      '   - 我是想部署一个现有应用，还是从零构建一个新应用？',
      '   - 如果是现有应用：代码在哪里（本机目录还是 Git 仓库）？请先自行查看代码，告诉我你识别到的语言、框架和启动方式，只追问代码中无法确认的信息。',
      '   - 如果是新建应用：它要实现什么功能、面向谁使用？是否有偏好的语言或框架？保持精简以便今天就能上线。',
      '   - 是否需要托管数据库、对象存储或 API 密钥等环境变量？绝不要让我在聊天中粘贴密钥明文，请告诉我在 Web.Casa 哪里配置。',
      '   - 是否需要绑定自定义域名（内置 Pingora 自动签发 HTTPS 证书），还是先使用默认预览地址？',
      '3. 用几行话复述你的执行计划：项目名称、将在 Web.Casa 创建的资源（项目、托管数据库等）以及上线后的访问地址。在我明确确认前，不要修改 Web.Casa 上的任何配置。',
      '4. 阅读 webcasa skill 后开始执行：如为新应用先编写代码，创建项目并完成部署，上线后把访问地址告诉我。',
      '',
      '如果任何命令失败，请展示输出并立即停止，不要自行绕过。',
    ].join('\n')
  }
  return [
    `Help me put my first app live on my Web.Casa server at ${consoleOrigin}.`,
    '',
    ...whereToRun(consoleOrigin, locale),
    '1. Check that you are logged in to it:',
    '   bunx @webcasa/cli whoami',
    `   If it shows you logged in to ${consoleOrigin}, go to step 2. Otherwise:`,
    `   - install the Web.Casa skill for my user: ${skill}`,
    `   - log the Web.Casa CLI in: ${login}`,
    '     It prints a link and tries to open my browser. Show me the link, ask me to approve the login there, then wait for the command to finish. Do not use --api-key.',
    '   If you reach Web.Casa through its MCP tools instead, use those and skip this step.',
    '2. Ask me what I want, one question at a time, and wait for each answer. Do not assume.',
    '   - Do I want to deploy an app I already have, or build something new?',
    '   - An app I have: where is it (a folder on this computer, or a Git repository)? Look at it yourself, then tell me what you found (language, framework, how it starts) and ask only what the code cannot tell you.',
    '   - Something new: what should it do, and who is it for? Do I have a language or framework in mind? Then keep it small enough to be live today.',
    '   - Does it need a database, file storage, or secrets such as API keys? Never ask me to paste a secret into this chat; tell me where to set it in Web.Casa instead.',
    '   - Does it need its own custom domain with automatic HTTPS, or is the default preview URL fine to start?',
    '3. Say back what you will do in a few lines: the project name, what you will create on Web.Casa (the project, any database), and where the app will be. Wait for my yes before you change anything on Web.Casa.',
    '4. Read the Web.Casa skill, then do it: build the app if it is new, create the project, deploy it, and tell me its address once it is live.',
    '',
    'If a command fails, show me its output and stop. Do not work around it.',
  ].join('\n')
}

/** Bytes as the largest unit that keeps a number above one, for the host facts. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return 'unknown'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}

/**
 * The project count the projects page gives the welcome redirect: known
 * only from an unfiltered, fully loaded answer, so a search with no hits
 * never redirects, and withheld while the user is creating a project (the
 * command palette's Create project, or the dialog open), so the redirect
 * never replaces what they asked for.
 */
export function welcomeProjectCount(
  count: number | undefined,
  { searching, creating }: { searching: boolean; creating: boolean }
): number | undefined {
  return searching || creating ? undefined : count
}
