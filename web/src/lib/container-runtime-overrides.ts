// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn } from '@/i18n'
import { z } from 'zod'

/** Blank restores image defaults; JSON preserves argument boundaries exactly. */
export function parseRuntimeArguments(
  value: string,
  t?: TranslateFn
): string[] | null {
  if (!value.trim()) return null
  const parsed: unknown = JSON.parse(value)
  if (
    !Array.isArray(parsed) ||
    !parsed.every((part) => typeof part === 'string')
  ) {
    throw new Error(
      t
        ? t('projectBuild.startup.errJsonArrayOfStrings')
        : 'Enter a JSON array of strings'
    )
  }
  return parsed
}

function runtimeArgumentsSchema(allowEmpty: boolean, t?: TranslateFn) {
  return z.string().superRefine((value, context) => {
    try {
      const args = parseRuntimeArguments(value, t)
      if (args === null) return
      if ((!allowEmpty && args.length === 0) || args.length > 64) {
        throw new Error(
          allowEmpty
            ? t
              ? t('projectBuild.startup.errMaxArgs')
              : 'Use at most 64 arguments'
            : t
              ? t('projectBuild.startup.errArgCountRange')
              : 'Use 1–64 arguments, or leave blank for the image default'
        )
      }
      if (
        args.some(
          (part) =>
            new TextEncoder().encode(part).length > 1024 || part.includes('\0')
        )
      ) {
        throw new Error(
          t
            ? t('projectBuild.startup.errArgBytesOrNull')
            : 'Each argument must be at most 1024 bytes and contain no null characters'
        )
      }
      if (args.length > 0 && !args[0].trim()) {
        throw new Error(
          t
            ? t('projectBuild.startup.errFirstArgBlank')
            : 'The first argument cannot be blank'
        )
      }
    } catch (error) {
      context.addIssue({
        code: 'custom',
        message:
          error instanceof SyntaxError
            ? t
              ? t('projectBuild.startup.errJsonSyntax')
              : 'Enter a JSON array, for example ["python", "-m", "worker"]'
            : (error as Error).message,
      })
    }
  })
}

export function createContainerRuntimeSchema(t?: TranslateFn) {
  return z.object({
    command: runtimeArgumentsSchema(false, t),
    entrypoint: runtimeArgumentsSchema(true, t),
  })
}

export const containerRuntimeSchema = createContainerRuntimeSchema()

/** Creation includes startup overrides before the automatic first deployment. */
export function dockerfileCreationConfig(values: {
  dockerfilePath?: string
  command?: string
  entrypoint?: string
}) {
  return {
    dockerfilePath: values.dockerfilePath || 'Dockerfile',
    command: parseRuntimeArguments(values.command ?? ''),
    entrypoint: parseRuntimeArguments(values.entrypoint ?? ''),
  }
}
