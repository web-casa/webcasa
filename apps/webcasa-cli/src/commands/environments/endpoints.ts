// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * `temps environments` commands that map one to one onto an API operation, declared
 * as typed tables (see `src/lib/endpoint.ts`).
 */

import type { Command } from 'commander'
import {
  createIngressLoginGrant,
  getProjectRuntimeHealth,
  getRuntimeHealth,
  sleepEnvironment,
  updateEnvironmentSettings,
  updateRuntimeHealth,
  wakeEnvironment,
} from '../../api/sdk.gen.js'
import { endpoint, topGroup } from '../../lib/endpoint.js'

export function registerEnvironmentsEndpoints(program: Command): void {
  const group = topGroup(program, 'environments', "environments")

  endpoint(group, createIngressLoginGrant, {
    name: "create-ingress-login-grant",
    description: "Create ingress login grant",
    body: {
      host: { kind: 'string!', help: "The hostname, without a port" },
      next: { kind: 'string', help: "Path on the host to return to" },
      owner_id: 'int!',
      owner_kind: { kind: 'string!', help: "'environment' or 'sandbox' (a sandbox preview host)" },
      port: { kind: 'int', help: "The port the visitor reached the host on, when the proxy's request carries one (it leaves out the scheme's..." },
      scheme: { kind: 'string!', help: "'http' or 'https': how the visitor reached the host" },
      sig: 'string!',
      ts: { kind: 'int!', help: "Unix seconds the proxy signed the request at" },
    },
  })

  endpoint(group, sleepEnvironment, {
    name: "sleep",
    description: "Sleep an on-demand environment",
    path: { project_id: 'project', env_id: 'int' },
  })

  endpoint(group, wakeEnvironment, {
    name: "wake",
    description: "Wake a sleeping on-demand environment",
    path: { project_id: 'project', env_id: 'int' },
  })

  endpoint(group, getRuntimeHealth, {
    name: "health get-runtime",
    description: "Get runtime health",
    path: { project_id: 'project', environment_id: 'int' },
  })

  endpoint(group, updateEnvironmentSettings, {
    name: "settings",
    description: "Change any setting of one environment (by its numeric ID); flags left out keep their value. `resources`, `timeouts` and `force-https` cover the common ones by name",
    path: { project_id: 'project', env_id: 'int' },
    body: {
      branch: { kind: 'string', help: "Branch this environment deploys" },
      automatic_deploy: { kind: 'bool', help: "Deploy automatically on push" },
      protected: { kind: 'bool', help: "Never deploy this environment automatically from a push" },
      replicas: { kind: 'int', help: "Container replicas" },
      cpu_limit: { kind: 'int', help: "CPU limit per container, in microcores" },
      cpu_request: { kind: 'int', help: "CPU reserved per container, in microcores" },
      memory_limit: { kind: 'int', help: "Memory limit per container, in MB" },
      memory_request: { kind: 'int', help: "Memory reserved per container, in MB" },
      exposed_port: { kind: 'int', help: "Port the container listens on (overrides the project's)" },
      anti_affinity: { kind: 'bool', help: "Spread replicas across different nodes" },
      target_nodes: { kind: 'ints', help: "Only deploy to this node ID (repeatable)" },
      target_labels: { kind: 'json', help: 'Only deploy to nodes with these labels, as JSON, e.g. {"region":"eu"}' },
      target_ssh_server_id: { kind: 'int', help: "Only deploy to this verified agentless SSH server ID (overrides the project's)" },
      build_location: { kind: 'string', help: "Where a source deployment's image is built", values: ["control_plane","node","ci"] },
      cross_architecture_builds: { kind: 'bool', help: "Build one image per architecture the eligible nodes run" },
      on_demand: { kind: 'bool', help: "Start containers on the first request and stop them when idle" },
      idle_timeout_seconds: { kind: 'int', help: "Idle seconds (60-86400) before an on-demand environment stops" },
      wake_timeout_seconds: { kind: 'int', help: "Seconds (5-120) to wait for an on-demand environment to wake" },
      health: { kind: 'json', help: 'Health check settings as JSON, e.g. {"path":"/healthz"}' },
      health_check_timeout_seconds: { kind: 'int', help: "Seconds (30-3600) a new deployment's containers get to become ready" },
      stop_timeout_seconds: { kind: 'int', help: "Seconds (1-3600) the previous deployment gets to finish in-flight requests" },
      load_balancing: { kind: 'json', help: "Load balancing settings as JSON" },
      max_concurrent_connections: { kind: 'int', help: "Cap on concurrent requests to this environment's upstream (0 = unlimited)" },
      request_timeout_seconds: { kind: 'int', help: "HTTP request timeout, in seconds" },
      sse_idle_timeout_seconds: { kind: 'int', help: "Idle timeout of SSE streams, in seconds" },
      websocket_idle_timeout_seconds: { kind: 'int', help: "Idle timeout of WebSocket connections, in seconds" },
      force_https: { kind: 'bool', help: "Redirect HTTP to HTTPS" },
      password: { kind: 'secret', help: "Password visitors must enter to open the environment" },
      security: { kind: 'json', help: "Security settings (headers, rate limits) as JSON" },
      attack_mode: { kind: 'bool', help: "Ask visitors to solve a CAPTCHA" },
      shield_mode: { kind: 'string', help: "How Shield acts on its verdicts", values: ["off","log","selective","attack"] },
      shield_exempt_paths: { kind: 'strings', help: "Path Shield never challenges, e.g. /api/* (repeatable; replaces the list)" },
      performance_metrics_enabled: { kind: 'bool', help: "Collect web performance metrics" },
      session_recording_enabled: { kind: 'bool', help: "Record visitor sessions" },
    },
  })

  endpoint(group, updateRuntimeHealth, {
    name: "health update-runtime",
    description: "Update runtime health",
    path: { project_id: 'project', environment_id: 'int' },
    body: {
      enabled: 'bool!',
      paused: 'bool!',
      required_healthy: 'int',
    },
  })

  endpoint(group, getProjectRuntimeHealth, {
    name: "health get-project-runtime-health",
    description: "Get project runtime health",
    path: { project_id: 'project' },
  })
}
