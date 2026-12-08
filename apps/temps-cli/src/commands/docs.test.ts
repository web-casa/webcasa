// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { generateDocs } from './docs.js'

const tempDirs: string[] = []
const execFileAsync = promisify(execFile)

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => rm(path, { recursive: true, force: true })))
})

async function cliChannel(): Promise<string> {
  const { createProgram } = await import('../cli.js')
  const { npmChannel } = await import('./docs.js')
  return npmChannel(createProgram().version() ?? '')
}

describe('generateDocs', () => {
  test('writes the complete command catalog without requiring Bun globals', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'temps-cli-docs-'))
    tempDirs.push(directory)
    const output = join(directory, 'commands.json')

    await generateDocs({ format: 'json', output })

    const commands = JSON.parse(await readFile(output, 'utf8')) as Array<{ name: string }>
    for (const expected of ['monitors', 'analytics', 'projects', 'domains', 'backups', 'shield']) {
      expect(commands.some((command) => command.name === expected)).toBe(true)
    }
    // Removed v1 commands must not appear in the v2 catalog.
    for (const removed of ['kv', 'blob', 'cloud', 'otel-forward', 'errors']) {
      expect(commands.some((command) => command.name === removed)).toBe(false)
    }
    // Registered but not implemented: neither help nor docs advertise them.
    for (const unavailable of ['exec', 'dev']) {
      expect(commands.some((command) => command.name === unavailable)).toBe(false)
    }
  })

  test('shows the positional arguments a command requires', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'temps-cli-docs-'))
    tempDirs.push(directory)
    const output = join(directory, 'COMMANDS.md')

    await generateDocs({ format: 'markdown', output })

    const markdown = await readFile(output, 'utf8')
    const section = markdown.slice(markdown.indexOf('### `analytics ai-page`\n'))
    // The heading stays the bare name; the argument is in the usage line.
    expect(section.split('\n### ')[0]).toContain(
      '**Usage:** `analytics ai-page <path> [options]`',
    )
    const { createProgram } = await import('../cli.js')
    const { commandArguments } = await import('./docs.js')
    const program = createProgram()
    const analytics = program.commands.find((command) => command.name() === 'analytics')
    const aiPage = analytics?.commands.find((command) => command.name() === 'ai-page')
    expect(aiPage && commandArguments(aiPage)).toBe('<path>')
    const aiPages = analytics?.commands.find((command) => command.name() === 'ai-pages')
    expect(aiPages && commandArguments(aiPages)).toBe('')
  })

  test('hides unimplemented commands from help but keeps them runnable', async () => {
    const { createProgram } = await import('../cli.js')
    const program = createProgram()
    const help = program.helpInformation()
    for (const available of ['monitors', 'analytics', 'projects', 'domains', 'backups', 'shield']) {
      expect(help).toMatch(new RegExp(`^\\s+${available}\\b`, 'm'))
    }
    for (const unavailable of ['exec', 'dev']) {
      expect(help).not.toMatch(new RegExp(`^\\s+${unavailable}\\b`, 'm'))
      expect(program.commands.some((command) => command.name() === unavailable)).toBe(
        true,
      )
    }
  })

  test('pins examples to the dist-tag that publishes the CLI version', async () => {
    const { npmChannel } = await import('./docs.js')
    expect(npmChannel('0.1.38')).toBe('latest')
    expect(npmChannel('1.0.0')).toBe('latest')
    expect(npmChannel('0.2.0-beta.1')).toBe('beta')
  })

  test('generates a complete v2 command reference with valid anchors and index links', async () => {
    const channel = await cliChannel()
    const directory = await mkdtemp(join(tmpdir(), 'temps-cli-docs-'))
    tempDirs.push(directory)
    const output = join(directory, 'COMMANDS.md')

    await generateDocs({ format: 'markdown', output })
    const commandReference = await readFile(output, 'utf8')

    expect(commandReference).toContain('## Command index')
    expect(commandReference).toContain(`bunx @temps-sdk/cli@${channel} [command]`)
    for (const group of ['backups', 'domains', 'projects', 'monitors', 'analytics', 'shield']) {
      expect(commandReference).toMatch(new RegExp(`\\[\\\`${group}\\\`\\]\\(#${group}(-alias-[a-z0-9-]+)?\\)`))
    }
    const fragments = new Set(
      [...commandReference.matchAll(/^#{2,6} (.+)$/gm)].map((m) =>
        (m[1] as string).toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-'),
      ),
    )
    const broken = [...commandReference.matchAll(/\]\(#([^)]+)\)/g)]
      .map((m) => m[1])
      .filter((f) => !fragments.has(f as string))
    expect(broken).toEqual([])
    expect(commandReference).toContain(
      `bunx @temps-sdk/cli@${channel} --target-context production projects create --name my-app`,
    )
    expect(commandReference).toContain(
      `bunx @temps-sdk/cli@${channel} --target-context production environments vars set --project my-app DATABASE_URL --environments production`,
    )
    expect(commandReference).toContain(
      `bunx @temps-sdk/cli@${channel} --target-context production domains add --domain app.example.com`,
    )
    expect(commandReference).toContain(
      `bunx @temps-sdk/cli@${channel} --target-context production domains remove --domain app.example.com`,
    )
    expect(commandReference).toContain('| `-n, --limit <number>` | Limit results | `10` | No |')
  })

  test('routes generated v2 command references into per-group files', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'temps-skill-docs-'))
    tempDirs.push(directory)
    const source = join(directory, 'COMMANDS.md')
    const destination = join(directory, 'commands')
    const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

    await generateDocs({ format: 'markdown', output: source })
    await execFileAsync('python3', [
      join(repositoryRoot, 'skills/temps/scripts/generate_command_references.py'),
      '--source',
      source,
      '--destination',
      destination,
    ])

    const generatedFiles = (await readdir(destination)).sort()
    expect(generatedFiles).toContain('INDEX.md')
    for (const file of ['analytics.md', 'backups.md', 'domains.md', 'monitors.md', 'projects.md', 'shield.md']) {
      expect(generatedFiles).toContain(file)
    }
  })

  test('keeps the Temps router concise and focused', async () => {
    const channel = await cliChannel()
    const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
    const skill = await readFile(join(repositoryRoot, 'skills/temps/SKILL.md'), 'utf8')

    expect(skill.split('\n').length).toBeLessThanOrEqual(500)
    expect(skill).toContain('[references/commands/INDEX.md](references/commands/INDEX.md)')
    expect(skill).toContain('[howtos/observability-onboarding.md](howtos/observability-onboarding.md)')
    expect(skill).toContain(`bunx @temps-sdk/cli@${channel}`)
    expect(skill).not.toContain('npm install --global')
  })
})
