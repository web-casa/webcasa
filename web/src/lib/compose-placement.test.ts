// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'

import {
  composeHomeOffline,
  composeHomeSummary,
  composeHostStatusHealthy,
  composeMoveCandidates,
  composeMoveLosesData,
  composeMoveSshCandidates,
  composeMoveTargetLosesData,
  composePlacementHasPendingMove,
  composeRunningNodeId,
  composeRunningTarget,
} from './compose-placement'

describe('composeHomeSummary', () => {
  test('an unpinned stack says where its first deployment goes', () => {
    const summary = composeHomeSummary({ pinned: false })
    expect(summary.title).toBe('Not deployed yet')
    expect(summary.detail).toContain('Target nodes')
    expect(summary.detail).toContain('Target SSH server')
    expect(summary.detail).toContain('control plane or any worker')
  })

  test('a pending move away from an unavailable node does not claim it runs there', () => {
    const summary = composeHomeSummary({
      pinned: true,
      home_node_name: 'worker-b',
      moving_from_node_id: 3,
      moving_from_node_name: 'worker-a',
      moving_from_node_status: 'offline',
    })
    expect(summary.title).toBe('Moving from worker-a (offline) to worker-b')
    expect(summary.detail).toContain('running state is unknown')
    expect(summary.detail).toContain('volumes are on worker-a')
    expect(summary.detail).not.toContain('keeps running')
  })

  test('a pending move names its active source and its destination', () => {
    const summary = composeHomeSummary({
      pinned: true,
      home_node_name: 'worker-b',
      moving_from_node_id: 3,
      moving_from_node_name: 'worker-a',
      moving_from_node_status: 'active',
    })
    expect(summary.title).toBe('Moving from worker-a to worker-b')
    expect(summary.detail).toContain('next deployment starts it on worker-b')
    expect(summary.detail).toContain('data on worker-a stays there')
  })

  test('a pinned stack names its home and why it stays', () => {
    const summary = composeHomeSummary({
      pinned: true,
      home_node_name: 'worker-a',
    })
    expect(summary.title).toBe('Runs on worker-a')
    expect(summary.detail).toContain('volumes live there')
    expect(summary.detail).toContain('Move stack')
  })

  test('a pinned agentless SSH stack renders SSH home and healthy online status', () => {
    const placement = {
      pinned: true,
      home_kind: 'ssh_server',
      home_node_id: null,
      home_ssh_server_id: 7,
      home_node_name: 'edge-eu-01',
      home_node_status: 'online',
    }
    const summary = composeHomeSummary(placement)
    expect(summary.title).toBe('Runs on edge-eu-01 (agentless SSH)')
    expect(composeHomeOffline(placement)).toBe(false)
    expect(composeHostStatusHealthy('ssh_server', 'online')).toBe(true)
    expect(composeHostStatusHealthy('ssh_server', 'unknown')).toBe(true)
    expect(composeHostStatusHealthy('ssh_server', 'host_key_mismatch')).toBe(
      false
    )
    expect(composeHostStatusHealthy('ssh_server', 'offline')).toBe(false)
  })

  test('a pending move off an SSH server is detected and reports SSH source status', () => {
    const placement = {
      pinned: true,
      home_kind: 'ssh_server',
      home_ssh_server_id: 8,
      home_node_name: 'edge-us-02',
      home_node_status: 'online',
      moving_from_kind: 'ssh_server',
      moving_from_ssh_server_id: 7,
      moving_from_node_name: 'edge-eu-01',
      moving_from_node_status: 'online',
    }
    expect(composePlacementHasPendingMove(placement)).toBe(true)
    expect(composeHomeSummary(placement).title).toBe(
      'Moving from edge-eu-01 to edge-us-02'
    )
  })
})

describe('moving a Compose stack', () => {
  const nodes = [{ id: 0 }, { id: 3 }, { id: 4 }]
  const sshServers = [{ id: 7 }, { id: 8 }]

  test('an unpinned stack has no data, so no move loses any', () => {
    const placement = { pinned: false }
    expect(composeRunningNodeId(placement)).toBeNull()
    expect(composeRunningTarget(placement)).toBeNull()
    expect(composeMoveLosesData(placement, 3)).toBe(false)
    expect(composeMoveTargetLosesData(placement, { kind: 'ssh', id: 7 })).toBe(
      false
    )
    expect(composeMoveCandidates(placement, nodes)).toEqual(nodes)
    expect(composeMoveSshCandidates(placement, sshServers)).toEqual(sshServers)
  })

  test('moving a stack off its home loses its data there', () => {
    const placement = { pinned: true, home_node_id: 0 }
    expect(composeRunningNodeId(placement)).toBe(0)
    expect(composeMoveLosesData(placement, 3)).toBe(true)
    expect(composeMoveTargetLosesData(placement, { kind: 'ssh', id: 7 })).toBe(
      true
    )
    expect(composeMoveCandidates(placement, nodes).map((n) => n.id)).toEqual([
      3, 4,
    ])
    expect(
      composeMoveSshCandidates(placement, sshServers).map((s) => s.id)
    ).toEqual([7, 8])
  })

  test('moving back to the host a pending move is leaving cancels it without losing data', () => {
    const placement = { pinned: true, home_node_id: 3, moving_from_node_id: 0 }
    expect(composeRunningNodeId(placement)).toBe(0)
    expect(composeMoveLosesData(placement, 0)).toBe(false)
    expect(composeMoveLosesData(placement, 4)).toBe(true)
    expect(composeMoveCandidates(placement, nodes).map((n) => n.id)).toEqual([
      0, 4,
    ])
  })

  test('moving an SSH-pinned stack offers all cluster nodes and other SSH servers, and cancels move cleanly', () => {
    const placement = {
      pinned: true,
      home_kind: 'ssh_server',
      home_ssh_server_id: 8,
      moving_from_kind: 'ssh_server',
      moving_from_ssh_server_id: 7,
    }
    expect(composeRunningTarget(placement)).toEqual({ kind: 'ssh', id: 7 })
    expect(composeRunningNodeId(placement)).toBeNull()
    expect(composeMoveTargetLosesData(placement, { kind: 'ssh', id: 7 })).toBe(
      false
    )
    expect(composeMoveTargetLosesData(placement, { kind: 'node', id: 0 })).toBe(
      true
    )
    expect(composeMoveCandidates(placement, nodes).map((n) => n.id)).toEqual([
      0, 3, 4,
    ])
    expect(
      composeMoveSshCandidates(placement, sshServers).map((s) => s.id)
    ).toEqual([7])
  })

  test('a build-only node is never offered as a target', () => {
    const placement = { pinned: true, home_node_id: 0 }
    const withBuilder = [
      { id: 0, labels: {} },
      { id: 3, labels: { 'temps.sh/role': 'builder' } },
      { id: 4, labels: { 'temps.sh/role': 'dedicated' } },
      { id: 5, labels: null },
    ]
    expect(
      composeMoveCandidates(placement, withBuilder).map((n) => n.id)
    ).toEqual([4, 5])
  })
})
