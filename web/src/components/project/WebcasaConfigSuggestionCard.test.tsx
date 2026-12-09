// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { WebcasaConfigSuggestion } from '@/api/client'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import {
  suggestionCommitKey,
  WebcasaConfigSuggestionCard,
} from './WebcasaConfigSuggestionCard'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

describe('WebcasaConfigSuggestionCard', () => {
  test('renders commit SHA, conflicts, and requires explicit confirmation before calling onApply', () => {
    const onApply = mock(() => {})
    const onDismiss = mock(() => {})
    const suggestion: WebcasaConfigSuggestion = {
      source_path: 'webcasa.json',
      commit_sha: '1234567890abcdef',
      config_conflicts: ['autopack.json', 'nixpacks.toml'],
      validation_errors: [],
      config: {
        preset: 'vite',
        install_command: 'bun install',
        build_command: 'bun run build',
        output_directory: 'dist',
        port: 4173,
        healthcheck_path: '/healthz',
        env: [
          {
            key: 'API_URL',
            required: true,
            description: 'Backend endpoint',
          },
        ],
      },
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <WebcasaConfigSuggestionCard
          suggestion={suggestion}
          appliedCommitKey={null}
          dismissed={false}
          onApply={onApply}
          onDismiss={onDismiss}
        />
      </I18nProvider>
    )

    expect(view.getByText('Commit 1234567')).toBeTruthy()
    expect(view.getByText(/autopack\.json, nixpacks\.toml/)).toBeTruthy()
    expect(view.getByText('API_URL (Required)')).toBeTruthy()
    // Must NEVER auto-apply on render
    expect(onApply).not.toHaveBeenCalled()

    fireEvent.click(
      view.getByRole('button', { name: 'Apply suggested settings' })
    )
    expect(onApply).toHaveBeenCalledWith(
      suggestion.config,
      suggestionCommitKey(suggestion)
    )
  })

  test('renders validation errors and hides Apply button when webcasa.json is invalid', () => {
    const onApply = mock(() => {})
    const invalid: WebcasaConfigSuggestion = {
      source_path: 'webcasa.json',
      commit_sha: 'abcdef1234567890',
      config: null,
      config_conflicts: [],
      validation_errors: [
        'output_directory: must not contain \'..\' parent traversal segments',
      ],
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <WebcasaConfigSuggestionCard
          suggestion={invalid}
          appliedCommitKey={null}
          dismissed={false}
          onApply={onApply}
          onDismiss={mock(() => {})}
        />
      </I18nProvider>
    )

    expect(view.getByText('webcasa.json has validation errors')).toBeTruthy()
    expect(view.getByText(/parent traversal segments/)).toBeTruthy()
    expect(
      view.queryByRole('button', { name: 'Apply suggested settings' })
    ).toBeNull()
  })

  test('labels informational-only fields and lists exact applied fields when applied', () => {
    const suggestion: WebcasaConfigSuggestion = {
      source_path: 'webcasa.json',
      commit_sha: '9988776655443322',
      config_conflicts: [],
      validation_errors: [],
      config: {
        preset: 'nodejs',
        build_command: 'bun run build',
        start_command: 'bun run start',
        healthcheck_path: '/healthz',
        port: 3000,
        env: [{ key: 'DATABASE_URL', required: true }],
      },
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <WebcasaConfigSuggestionCard
          suggestion={suggestion}
          appliedCommitKey={suggestionCommitKey(suggestion)}
          dismissed={false}
          onApply={mock(() => {})}
          onDismiss={mock(() => {})}
        />
      </I18nProvider>
    )

    // Both start_command and healthcheck_path must be clearly tagged Reference only
    expect(view.getAllByText('Reference only')).toHaveLength(2)
    expect(
      view.getByText(
        /Applied to form: Preset, Port, Build command, Declared env variables \(keys only\)\./
      )
    ).toBeTruthy()
    expect(
      view.getByText(/Reference-only fields \(start command, healthcheck path\) are not written here/)
    ).toBeTruthy()
    expect(
      view.getByText(/Required environment variable keys were added empty/)
    ).toBeTruthy()
  })

  test('disables Apply button if commit_sha is missing (fail-closed)', () => {
    const onApply = mock(() => {})
    const unpinned: WebcasaConfigSuggestion = {
      source_path: 'webcasa.json',
      commit_sha: null,
      config_conflicts: [],
      validation_errors: [],
      config: {
        preset: 'nodejs',
        build_command: 'bun run build',
      },
    }

    const view = render(
      <I18nProvider initialPreference="en">
        <WebcasaConfigSuggestionCard
          suggestion={unpinned}
          appliedCommitKey={null}
          dismissed={false}
          onApply={onApply}
          onDismiss={mock(() => {})}
        />
      </I18nProvider>
    )

    const applyBtn = view.getByRole('button', {
      name: 'Apply suggested settings',
    }) as HTMLButtonElement
    expect(applyBtn.disabled).toBe(true)
    fireEvent.click(applyBtn)
    expect(onApply).not.toHaveBeenCalled()
  })
})
