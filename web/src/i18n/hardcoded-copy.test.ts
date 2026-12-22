// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { en } from './locales/en'
import { zhCN } from './locales/zh-CN'

const AUDITED_FILES = [
  'src/pages/Alarms.tsx',
  'src/components/deployments/DeploymentStages.tsx',
  'src/pages/servers/SshServersPage.tsx',
  'src/pages/Projects.tsx',
  'src/components/dashboard/ThreeSecondStatusBar.tsx',
] as const

const GUARDED_JSX_ATTRS = new Set([
  'placeholder',
  'title',
  'label',
  'aria-label',
  'description',
  'resource',
])

const TOAST_METHODS = new Set(['success', 'error', 'warning', 'info'])

/** Exact technical identifiers / literals that are language-neutral. */
const TECHNICAL_ALLOWLIST = new Set([
  'SHA-256',
  'SHA-256:',
  'HTTP',
  'HTTPS',
  'TCP',
  'UDP',
  'TLS',
  'SSH',
  'DNS',
  'URL',
  'URI',
  'CPU',
  'RAM',
  'OS',
  'ID',
  'IP',
  'JSON',
  'YAML',
  'PEM',
  'PQC',
  'ops',
  'stdout',
  'stderr',
  'ssh',
  'docker',
  'http',
  'https',
  'tls',
  'pqc',
  'cpu',
  'ram',
  'ip',
  'dns',
  'url',
  'json',
  'yaml',
  'pem',
  'id',
  'ok',
  'utf-8',
])

function extractPlaceholders(template: string): string[] {
  return Array.from(template.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1]).sort()
}

function isTechnicalLiteral(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  if (TECHNICAL_ALLOWLIST.has(trimmed)) return true
  // Pure symbols, numbers, punctuation, whitespace
  if (!/[A-Za-z]/.test(trimmed)) return true
  // PEM key header/footer literal
  if (/^-{3,}(BEGIN|END)\s+[A-Z0-9 ]+-{3,}$/.test(trimmed)) return true
  // Absolute path or URL
  if (/^(\/|https?:\/\/)/.test(trimmed)) return true
  // Technical identifier token with syntax characters (`.`, `/`, `_`, `-`, `:`, digits)
  // — never matches plain lowercase English prose words like "active" or "cancel".
  if (/^(?=.*[./_:\d-])[a-z0-9][a-z0-9./_:-]*$/.test(trimmed)) return true
  // Date-fns / format pattern like "PPpp"
  if (trimmed === 'PPpp') return true
  return false
}

function looksLikeHardcodedEnglish(
  text: string,
  kind: 'jsx-text' | 'attr' | 'toast' | 'placeholder'
): boolean {
  const trimmed = text.trim()
  if (isTechnicalLiteral(trimmed)) return false

  // Multi-word strings containing at least one ASCII word (e.g. "Select a service…", "10.0.1.10 or 100.64.0.12")
  const words = trimmed.split(/\s+/).filter(Boolean)
  const englishWords = words.filter((w) => /[A-Za-z]{2,}/.test(w))
  if (englishWords.length === 0) return false
  if (englishWords.length >= 2) return true
  if (words.length >= 2 && englishWords.length === 1) return true

  // Single word: flag capitalized prose words in JSX text, attrs, and toasts
  // (e.g. "Active", "Restart", "Resolve", "Previous", "Next", "Ack").
  if (kind === 'placeholder') {
    return /^[A-Z][a-z]{2,}/.test(trimmed)
  }
  return /^[A-Za-z]{2,}/.test(trimmed)
}

interface Violation {
  file: string
  line: number
  column: number
  kind: string
  text: string
}

function collectExpressionLiterals(
  expr: ts.Expression,
  out: Array<{ node: ts.Node; text: string }>
): void {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    out.push({ node: expr, text: expr.text })
    return
  }
  if (ts.isTemplateExpression(expr)) {
    const staticText = [
      expr.head.text,
      ...expr.templateSpans.map((span) => span.literal.text),
    ]
      .join(' ')
      .trim()
    if (staticText) {
      out.push({ node: expr, text: staticText })
    }
    return
  }
  if (ts.isConditionalExpression(expr)) {
    collectExpressionLiterals(expr.whenTrue, out)
    collectExpressionLiterals(expr.whenFalse, out)
    return
  }
  if (ts.isParenthesizedExpression(expr)) {
    collectExpressionLiterals(expr.expression, out)
    return
  }
  if (ts.isBinaryExpression(expr)) {
    if (
      expr.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
      expr.operatorToken.kind === ts.SyntaxKind.BarBarToken
    ) {
      collectExpressionLiterals(expr.right, out)
    }
  }
}

function scanFileForHardcodedCopy(relativePath: string): Violation[] {
  const fullPath = resolve(process.cwd(), relativePath)
  const sourceText = readFileSync(fullPath, 'utf8')
  const sourceFile = ts.createSourceFile(
    fullPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    relativePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )

  const violations: Violation[] = []
  const record = (node: ts.Node, kind: string, text: string) => {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile)
    )
    violations.push({
      file: relativePath,
      line: line + 1,
      column: character + 1,
      kind,
      text: text.trim().replace(/\s+/g, ' '),
    })
  }

  const visit = (node: ts.Node) => {
    // 1. JSX text nodes
    if (ts.isJsxText(node)) {
      const text = node.getText(sourceFile)
      if (looksLikeHardcodedEnglish(text, 'jsx-text')) {
        record(node, 'jsx-text', text)
      }
    }

    // 2. Guarded JSX attributes (placeholder, title, label, aria-label, description, resource)
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      const attrName = node.name.text
      if (GUARDED_JSX_ATTRS.has(attrName) && node.initializer) {
        const checkKind = attrName === 'placeholder' ? 'placeholder' : 'attr'
        if (ts.isStringLiteral(node.initializer)) {
          if (looksLikeHardcodedEnglish(node.initializer.text, checkKind)) {
            record(node.initializer, `${attrName}=`, node.initializer.text)
          }
        } else if (
          ts.isJsxExpression(node.initializer) &&
          node.initializer.expression
        ) {
          const literals: Array<{ node: ts.Node; text: string }> = []
          collectExpressionLiterals(node.initializer.expression, literals)
          for (const lit of literals) {
            if (looksLikeHardcodedEnglish(lit.text, checkKind)) {
              record(lit.node, `${attrName}=`, lit.text)
            }
          }
        }
      }
    }

    // 3. toast.(success|error|warning|info)(...) calls
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'toast' &&
      TOAST_METHODS.has(node.expression.name.text)
    ) {
      const method = node.expression.name.text
      const firstArg = node.arguments[0]
      if (firstArg) {
        const literals: Array<{ node: ts.Node; text: string }> = []
        collectExpressionLiterals(firstArg, literals)
        for (const lit of literals) {
          if (looksLikeHardcodedEnglish(lit.text, 'toast')) {
            record(lit.node, `toast.${method}`, lit.text)
          }
        }
      }
      const secondArg = node.arguments[1]
      if (secondArg && ts.isObjectLiteralExpression(secondArg)) {
        for (const prop of secondArg.properties) {
          if (
            ts.isPropertyAssignment(prop) &&
            ts.isIdentifier(prop.name) &&
            prop.name.text === 'description'
          ) {
            const literals: Array<{ node: ts.Node; text: string }> = []
            collectExpressionLiterals(prop.initializer, literals)
            for (const lit of literals) {
              if (looksLikeHardcodedEnglish(lit.text, 'toast')) {
                record(lit.node, `toast.${method}.description`, lit.text)
              }
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}

describe('i18n parity and placeholder integrity', () => {
  test('en and zh-CN have identical key sets with zero missing, extra, or empty entries', () => {
    const enKeys = Object.keys(en).sort()
    const zhKeys = Object.keys(zhCN).sort()

    const missingInZh = enKeys.filter((k) => !(k in zhCN))
    const extraInZh = zhKeys.filter((k) => !(k in en))
    expect(missingInZh).toEqual([])
    expect(extraInZh).toEqual([])

    const emptyEn = enKeys.filter(
      (k) => en[k as keyof typeof en].trim().length === 0
    )
    const emptyZh = zhKeys.filter(
      (k) => zhCN[k as keyof typeof zhCN].trim().length === 0
    )
    expect(emptyEn).toEqual([])
    expect(emptyZh).toEqual([])
  })

  test('every key has identical {{placeholder}} sets in en and zh-CN', () => {
    const mismatches: Array<{ key: string; en: string[]; zh: string[] }> = []
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      const enPlaceholders = extractPlaceholders(en[key])
      const zhPlaceholders = extractPlaceholders(zhCN[key])
      if (enPlaceholders.join(',') !== zhPlaceholders.join(',')) {
        mismatches.push({
          key,
          en: enPlaceholders,
          zh: zhPlaceholders,
        })
      }
    }
    expect(mismatches).toEqual([])
  })
})

describe('hardcoded English copy regression guard', () => {
  for (const file of AUDITED_FILES) {
    test(`${file} contains no hardcoded English UI literals`, () => {
      const violations = scanFileForHardcodedCopy(file)
      expect(violations).toEqual([])
    })
  }
})
