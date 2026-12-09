// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import * as z from 'zod/v4'
import { translate, type TranslateFn } from '@/i18n'

export const PROJECT_ENVIRONMENT_VARIABLE_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/

const LIKELY_SECRET_KEY =
  /(?:^|_)(?:SECRET|PASSWORD|PASSWD|TOKEN|API_KEY|PRIVATE_KEY|ACCESS_KEY|DATABASE_URL|POSTGRES_URL|MYSQL_URL|MONGODB_URL|MONGODB_URI|REDIS_URL|AMQP_URL|CONNECTION_STRING|DSN|WEBHOOK_URL)(?:_|$)/i

/**
 * Picks a safe initial value for the explicit "Treat as secret" control.
 * This intentionally avoids broad matches such as `AUTH`, which would mark
 * public values like `NEXTAUTH_URL` as secrets.
 */
export function isLikelySecretProjectEnvironmentVariable(key: string): boolean {
  return LIKELY_SECRET_KEY.test(key.trim())
}

/**
 * Credential-like values and generated secrets use the stricter, audited
 * reveal flow for every template kind. The server enforces the same rule, so
 * a modified client cannot downgrade a template credential to a regular value.
 */
export function templateEnvironmentVariableDefaultsToSecret({
  key,
  defaultGenerator,
  explicitSecret,
}: {
  templateKind: string | undefined
  key: string
  defaultGenerator: string | null | undefined
  explicitSecret?: boolean
}): boolean {
  return (
    explicitSecret === true ||
    isLikelySecretProjectEnvironmentVariable(key) ||
    defaultGenerator?.includes('secret') === true
  )
}

const defaultTranslate: TranslateFn = (key, values) =>
  translate('en', key, values)

export function createProjectEnvironmentVariablesSchema(
  t: TranslateFn = defaultTranslate
) {
  return z
    .array(
      z
        .object({
          key: z
            .string()
            .trim()
            .min(1, t('projectEnvSchema.keyRequired'))
            .regex(
              PROJECT_ENVIRONMENT_VARIABLE_KEY,
              t('projectEnvSchema.keyInvalid')
            ),
          value: z.string(),
          isSecret: z.boolean(),
        })
        // Empty secret values are unusable credentials; the server rejects them
        // too. Regular environment variables may intentionally be empty.
        .refine((variable) => !variable.isSecret || variable.value.length > 0, {
          message: t('projectEnvSchema.secretValueRequired'),
          path: ['value'],
        })
    )
    .superRefine((variables, context) => {
      const firstIndexByKey = new Map<string, number>()

      variables.forEach((variable, index) => {
        if (
          !variable.key ||
          !PROJECT_ENVIRONMENT_VARIABLE_KEY.test(variable.key)
        ) {
          return
        }

        const firstIndex = firstIndexByKey.get(variable.key)
        if (firstIndex === undefined) {
          firstIndexByKey.set(variable.key, index)
          return
        }

        context.addIssue({
          code: 'custom',
          message: t('projectEnvSchema.duplicateKey', { key: variable.key }),
          path: [index, 'key'],
        })
      })
    })
}

export const projectEnvironmentVariablesSchema =
  createProjectEnvironmentVariablesSchema()

export type ProjectEnvironmentVariable = z.infer<
  typeof projectEnvironmentVariablesSchema
>[number]
