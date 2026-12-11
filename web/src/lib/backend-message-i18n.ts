// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Structured zh-CN localization for well-known backend diagnostic & alarm
 * prose messages. Preserves original English text when locale is not zh-CN,
 * and falls back untouched for any custom or unrecognized server message.
 */

export function localizeBackendMessage(
  message: string | null | undefined,
  locale: string
): string {
  if (!message) return ''
  if (locale !== 'zh-CN') return message

  // 1. Control-plane reachability reason (with container context)
  const reachFromMatch = message.match(
    /^Containers (?:are given TEMPS_API_URL=|use Web\.Casa API endpoint )([^\s,]+), and a connection to it from inside (.+?) did not open \((.+)\)\. Calls to the Web\.Casa API/
  )
  if (reachFromMatch) {
    const [, url, container, err] = reachFromMatch
    return `容器当前使用的 Web.Casa API 地址为 ${url}，但在 ${container} 内部无法建立连接（${err}）。已部署应用向 Web.Casa API 发起的回调将无法送达。`
  }

  // 2. Control-plane reachability reason (without container context)
  const reachDirectMatch = message.match(
    /^Containers (?:are given TEMPS_API_URL=|use Web\.Casa API endpoint )([^\s,]+), which cannot be connected to \((.+)\)\./
  )
  if (reachDirectMatch) {
    const [, url, err] = reachDirectMatch
    return `容器当前使用的 Web.Casa API 地址为 ${url}，但无法建立连接（${err}）。已部署应用向 Web.Casa API 发起的回调将无法送达。`
  }

  // 3. Control-plane reachability fix
  const reachFixMatch = message.match(
    /^Check that (.+?) resolves to this machine from inside the Docker network/
  )
  if (reachFixMatch) {
    const [, endpoint] = reachFixMatch
    return `请检查 ${endpoint} 在 Docker 网络内部能否解析到本机，并确认宿主机防火墙放行了容器网桥对该端口的访问；若仅通过外部地址访问，请在「设置」中将外部 URL 配置为容器可访问的地址后重新部署应用。`
  }

  if (
    message.startsWith(
      'Set the external URL under Settings to an address containers can reach'
    )
  ) {
    return '请在「设置」中将外部 URL 配置为容器可访问的地址（例如本机域名或局域网 IP，不要使用 localhost），然后重新部署需要回调的应用。'
  }

  // 4. Replica / deployment runtime probe alarm
  if (
    message.includes(
      'The assigned replica failed its authorized runtime probe for the configured failure threshold'
    )
  ) {
    return '已分配的运行副本连续未通过健康检查，达到预设的失败阈值。'
  }

  // 5. Linux setcap container capability failure
  if (
    message.includes(
      'removes every Linux capability from project containers by default'
    )
  ) {
    return '该镜像的入口程序带有 setcap 权限标记，而 Web.Casa 默认移除了项目容器的所有 Linux Capabilities，因此内核拒绝启动。如确需监听 1024 以下端口，请在项目「容器安全」设置中放行 NET_BIND_SERVICE 后重新部署，或改用 1024 以上端口。'
  }

  // 6. Healthcheck unsupported engine message
  if (
    message.includes(
      'this engine does not expose a configurable Docker healthcheck'
    )
  ) {
    return '该引擎不提供可自定义的 Docker 健康检查配置，Web.Casa 会通过内置健康探针持续监测其运行状态。'
  }

  return message
}
