// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'

import {
  buildPlacementPayload,
  isSshServerDeployable,
  targetLabelsToPayload,
  targetNodesToPayload,
  targetSshServerIdToPayload,
  targetSshServerIdToSelect,
} from './environment-placement'

describe('targetNodesToPayload', () => {
  test('keeps an empty list so saving clears an existing node pin', () => {
    const body = { target_nodes: targetNodesToPayload([]) }

    expect(JSON.stringify(body)).toBe('{"target_nodes":[]}')
  })

  test('preserves selected node ids', () => {
    expect(targetNodesToPayload([2, 7])).toEqual([2, 7])
  })

  test('keeps an empty label object so saving clears an existing label pin', () => {
    const body = { target_labels: targetLabelsToPayload({}) }

    expect(JSON.stringify(body)).toBe('{"target_labels":{}}')
  })
})

describe('SSH target placement helpers', () => {
  test('maps nullable targetSshServerId to select and back', () => {
    expect(targetSshServerIdToSelect(null)).toBe('inherit')
    expect(targetSshServerIdToSelect(undefined)).toBe('inherit')
    expect(targetSshServerIdToSelect(0)).toBe('inherit')
    expect(targetSshServerIdToSelect(12)).toBe('12')

    expect(targetSshServerIdToPayload('inherit')).toBeNull()
    expect(targetSshServerIdToPayload('12')).toBe(12)
  })

  test('enforces host key verification status for deployability', () => {
    expect(
      isSshServerDeployable({
        host_key_fingerprint: 'SHA256:abc123',
        status: 'online',
      })
    ).toBe(true)
    expect(
      isSshServerDeployable({
        host_key_fingerprint: null,
        status: 'online',
      })
    ).toBe(false)
    expect(
      isSshServerDeployable({
        host_key_fingerprint: 'SHA256:abc123',
        status: 'host_key_mismatch',
      })
    ).toBe(false)
  })

  test('clears cluster nodes and labels when an SSH target is selected', () => {
    expect(
      buildPlacementPayload({
        targetSshServer: '5',
        targetNodes: [1, 2],
        targetLabels: { region: 'eu' },
      })
    ).toEqual({
      target_ssh_server_id: 5,
      target_nodes: [],
      target_labels: {},
    })
  })

  test('sends explicit null target_ssh_server_id when inheriting or using nodes', () => {
    const payload = buildPlacementPayload({
      targetSshServer: 'inherit',
      targetNodes: [3],
      targetLabels: { tier: 'edge' },
    })
    expect(payload).toEqual({
      target_ssh_server_id: null,
      target_nodes: [3],
      target_labels: { tier: 'edge' },
    })
    expect(JSON.stringify(payload)).toContain('"target_ssh_server_id":null')
  })
})
