// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectBuild } from '../en/projectBuild'

export const zhCNProjectBuild = {
  // Pre-registered shared keys
  'projectBuild.location.controlPlane': '控制平面',
  'projectBuild.location.node': '工作节点',
  'projectBuild.location.ci': 'CI（GitHub Actions）',
  'projectDeploy.stopTimeout.rangeError':
    '请输入 {{min}} 到 {{max}} 之间的整数秒数',

  // ProjectSettings & CombinedProjectSettings shell
  'projectSettings.protection.title': '防护',
  'projectSettings.protection.description':
    '此服务的 Shield、安全响应头、限流和 IP 访问控制。留空字段将继承实例级设置。',
  'projectSettings.page.general.title': '常规',
  'projectSettings.page.general.description':
    '此服务的名称、遥测上报与删除设置。',
  'projectSettings.page.delivery.title': '构建与部署',
  'projectSettings.page.delivery.description': '代码来源、镜像构建与发布方式。',
  'projectSettings.page.variables.title': '密钥',
  'projectSettings.page.deploymentTokens.title': '部署令牌',
  'projectSettings.page.automation.title': '自动化',
  'projectSettings.page.automation.description':
    '由 AI 自动执行的任务。每次运行都是一个可打开并继续的对话。',
  'projectSettings.page.integrations.title': '集成',
  'projectSettings.page.integrations.description':
    '此服务的 Webhook、密钥库与扩展集成。',
  'projectSettings.section.project.title': '服务设置',
  'projectSettings.section.source.title': '来源',
  'projectSettings.section.source.description':
    '是否由 Web.Casa 运行此应用，以及它的部署来源。',
  'projectSettings.section.repository.title': '代码仓库',
  'projectSettings.section.repository.description':
    'Web.Casa 构建所用的 Git 仓库和分支。',
  'projectSettings.section.build.title': '构建',
  'projectSettings.section.build.description': '如何将代码构建为镜像。',
  'projectSettings.section.deployment.title': '部署',
  'projectSettings.section.deployment.description':
    '每个环境的默认配置：端口、健康检查与资源配额。',
  'projectSettings.section.previews.title': '预览环境',
  'projectSettings.section.previews.description':
    '为分支和拉取请求创建的临时环境。',
  'projectSettings.section.hostAccess.title': '高级：宿主机 Docker 访问权限',
  'projectSettings.section.hostAccess.description':
    '为运行此服务的宿主机授予 Docker Socket 访问权限。',
  'projectSettings.section.deploymentTokens.title': '部署令牌',
  'projectSettings.section.webhooks.title': 'Webhooks',
  'projectSettings.section.webhooks.description': '将部署事件推送到其他系统。',

  // ProjectPageNotFound
  'projectSettings.notFound.title': '页面未找到',
  'projectSettings.notFound.description':
    '此项目在此地址下没有对应页面，页面可能已移动或链接已过期。请使用导航栏，或按 ⌘K 搜索 {{name}}。',
  'projectSettings.notFound.goToOverview': '返回项目概览',

  // DeploymentTokensSettings
  'projectSettings.deploymentTokens.title': '部署令牌',
  'projectSettings.deploymentTokens.description':
    '{{name}} 的作用域运行时令牌。',
  'projectSettings.deploymentTokens.disabledTitle': '部署令牌未启用',
  'projectSettings.deploymentTokens.disabledDescription':
    '当前 Web.Casa 版本未包含项目级部署令牌。请使用 API 密钥或环境变量进行服务集成认证。',

  // GeneralSettings
  'projectSettings.general.validation.nameRequired': '请输入服务名称',
  'projectSettings.general.validation.nameMax': '服务名称不能超过 100 个字符',
  'projectSettings.general.validation.slugRequired': '请输入服务标识（Slug）',
  'projectSettings.general.validation.slugMax':
    '服务标识（Slug）不能超过 63 个字符',
  'projectSettings.general.validation.slugPattern':
    '仅支持小写字母、数字和单个连字符（不能以连字符开头或结尾）',
  'projectSettings.general.toast.updateFailed': '更新服务设置失败',
  'projectSettings.general.toast.updating': '正在更新服务…',
  'projectSettings.general.toast.updated': '服务更新成功',
  'projectSettings.general.toast.traceSharingUpdating':
    '正在更新跨服务链路共享设置…',
  'projectSettings.general.toast.traceSharingUpdated': '跨服务链路共享已更新',
  'projectSettings.general.toast.sourceContextUpdating':
    '正在更新源码上下文设置…',
  'projectSettings.general.toast.sourceContextUpdated':
    '错误追踪源码上下文已更新',
  'projectSettings.general.toast.tempsApiUpdating': '正在更新 Web.Casa API 路由…',
  'projectSettings.general.toast.tempsApiEnabled':
    'Web.Casa API 路径现已路由到此服务',
  'projectSettings.general.toast.tempsApiDisabled':
    'Web.Casa API 路径现已路由到此 Web.Casa 实例',
  'projectSettings.general.toast.deleteFailed': '删除服务失败',
  'projectSettings.general.toast.deleting': '正在删除服务…',
  'projectSettings.general.toast.deleted': '服务已删除',
  'projectSettings.general.identity.title': '身份标识',
  'projectSettings.general.identity.description':
    '此服务在控制台、URL、告警与链路追踪中的名称。',
  'projectSettings.general.nameLabel': '服务名称',
  'projectSettings.general.nameDescription':
    '同时作为后续部署的 OpenTelemetry 服务名称，重命名后会在链路追踪和指标中开启新的序列。',
  'projectSettings.general.slugLabel': '服务标识（Slug）',
  'projectSettings.general.slugDescription': '用于此服务的访问 URL。',
  'projectSettings.general.telemetry.title': '遥测',
  'projectSettings.general.telemetry.description':
    '此服务上报的数据以及谁可以查看。',
  'projectSettings.general.traceSharingLabel': '跨服务链路共享',
  'projectSettings.general.traceSharingDescription':
    '在其他服务的统一链路追踪中显示此服务的 Span；关闭后仅在此服务内可见。',
  'projectSettings.general.sourceContextLabel': '堆栈追踪中显示源码',
  'projectSettings.general.sourceContextDescription':
    '按发布版本上传源码（通过 CLI 或 API），报错时可展示堆栈帧周围的代码。仅在开启时接收源码上传。',
  'projectSettings.general.servesOwnTempsApiLabel': '应用自行处理 Web.Casa API',
  'projectSettings.general.servesOwnTempsApiDescStart': '将此服务域名上的',
  'projectSettings.general.servesOwnTempsApiDescMid': '和',
  'projectSettings.general.servesOwnTempsApiDescEnd':
    '路径转发到应用本身而非 Web.Casa。仅适用于本身就是 Web.Casa 控制台的应用；开启后，Web.Casa 的分析与数据摄取将不再接收其流量。',
  'projectSettings.general.dangerZone.title': '危险操作',
  'projectSettings.general.dangerZone.description':
    '永久删除此服务及其中的所有内容。此操作无法撤销。',
  'projectSettings.general.deleteButton': '删除服务',
  'projectSettings.general.deleteAdminAction': '删除服务',
  'projectSettings.general.resourceTypeService': '服务',

  // HostDockerAccessAlert & docker-socket.ts
  'projectHostDocker.label': '宿主机 Docker 访问权限',
  'projectHostDocker.shortLabel': '宿主机 Root',
  'projectHostDocker.explanation':
    '将 /var/run/docker.sock 挂载到此服务的容器中，使其可管理所在宿主机上的容器——仅适用于运维自有基础设施。获得此授权的服务在每个授权宿主机上均等同于 root 权限。',
  'projectHostDocker.detailUnknown': '当前响应未包含宿主机 Docker 访问信息。',
  'projectHostDocker.detailGrantedOn': '已在 {{nodes}} 上授予。',
  'projectHostDocker.detailGrantedOnInstallation': '已在当前实例上授予。',
  'projectHostDocker.detailNotGrantedFallback':
    '没有任何宿主机向此服务授予 Docker Socket 访问权限。',
  'projectHostDocker.nodeListSep': '、',
  'projectHostDocker.nodeListJoin': '{{first}} 和 {{last}}',
  'projectHostDocker.viewHosts': '查看宿主机',
  'projectHostDocker.notGranted': '未授予',

  // HostingCard
  'projectDeploy.hosting.title': '运行位置',
  'projectDeploy.hosting.description':
    '此应用是由 Web.Casa 托管运行，还是仅用于观测。',
  'projectDeploy.hosting.hostedLabel': '由 Web.Casa 运行',
  'projectDeploy.hosting.hostedDescription':
    'Web.Casa 根据下方来源构建并部署该应用。',
  'projectDeploy.hosting.externalLabel': '在其他平台运行',
  'projectDeploy.hosting.externalDescription':
    '应用托管在 Web.Casa 之外（如 Vercel、Netlify、VPS）。Web.Casa 仅接收其分析、错误与链路数据，不会执行部署，并将其标记为外部服务。',
  'projectDeploy.hosting.toastExternal': '{{name}} 已标记为在 Web.Casa 外部运行',
  'projectDeploy.hosting.toastHosted': 'Web.Casa 现已恢复对 {{name}} 的部署',
  'projectDeploy.hosting.toastError': '无法更改运行位置',
  'projectDeploy.hosting.externalHintBefore':
    '运行中的部署会继续运行，Web.Casa 将拒绝新的部署。你可以前往',
  'projectDeploy.hosting.analyticsLink': '分析',
  'projectDeploy.hosting.externalHintAfter': '获取摄取密钥以发送其分析数据。',
  'projectDeploy.hosting.hostedHint': '保存后 Web.Casa 即可重新部署此应用。',

  // DeploymentSourceCard
  'projectDeploy.source.title': '部署来源',
  'projectDeploy.source.description': '此服务的构建与部署方式。',
  'projectDeploy.source.label.git': '其 Git 仓库',
  'projectDeploy.source.label.dockerImage': 'Docker 镜像',
  'projectDeploy.source.label.staticFiles': '上传的静态文件包',
  'projectDeploy.source.label.uploadedSource': '上传的源码压缩包',
  'projectDeploy.source.label.manual': '其已配置的来源',
  'projectDeploy.source.option.git.label': 'Git 仓库',
  'projectDeploy.source.option.git.description':
    '每次推送时从已连接的 Git 仓库构建并部署。',
  'projectDeploy.source.option.dockerImage.label': 'Docker 镜像',
  'projectDeploy.source.option.dockerImage.description':
    '直接从镜像仓库拉取预构建镜像并部署（无构建步骤）。',
  'projectDeploy.source.option.staticFiles.label': '静态文件',
  'projectDeploy.source.option.staticFiles.description':
    '部署上传的静态文件压缩包（.zip / .tar.gz）。',
  'projectDeploy.source.toast.alternatesFailed': '更新其他部署来源失败',
  'projectDeploy.source.toast.alternatesEnabled':
    '此服务现已允许同时从上传的本地目录部署',
  'projectDeploy.source.toast.alternatesDisabled':
    '此服务现仅从已配置的来源部署',
  'projectDeploy.source.toast.changeFailed': '更改部署来源失败',
  'projectDeploy.source.toast.changeFailedShort': '更改来源失败',
  'projectDeploy.source.toast.changed': '部署来源已更改为 {{label}}',
  'projectDeploy.source.footerPending': '保存前将继续从{{source}}部署。',
  'projectDeploy.source.footerUnpickable':
    '当前从{{source}}部署。请选择要切换的目标来源。',
  'projectDeploy.source.setupRepository': '配置仓库',
  'projectDeploy.source.otherSources.title': '其他来源',
  'projectDeploy.source.otherSources.description':
    '默认继续从{{source}}部署，同时允许直接推送本地目录到此服务。',
  'projectDeploy.source.otherSources.switchAria': '允许从其他来源部署此服务',
  'projectDeploy.source.otherSources.implicitHint':
    '此服务已通过上传源码部署，因此始终支持上传源码包。',
  'projectDeploy.source.otherSources.defaultHint':
    '上传目录会重新检测构建目录和预设，因此默认关闭。Docker 镜像与静态文件包始终允许部署。',

  // BuildConfigurationCard & project-directory.ts
  'projectBuild.config.title': '构建配置',
  'projectBuild.config.description': 'Web.Casa 构建所使用的框架以及代码所在路径。',
  'projectBuild.config.frameworkLabel': '框架',
  'projectBuild.config.noneSelected': '未选择',
  'projectBuild.config.changeButton': '更改',
  'projectBuild.config.rootDirLabel': '根目录',
  'projectBuild.config.rootDirUploadedHelp': '相对于上传源码的根目录。',
  'projectBuild.config.rootDirBranchHelp':
    '必须存在于分支 {{branch}} 的仓库中；保存时将进行校验。',
  'projectBuild.config.rootDirRepoHelp': '必须存在于仓库中；保存时将进行校验。',
  'projectBuild.config.pullOnlyLabel': '仅拉取根目录',
  'projectBuild.config.pullOnlyDescription':
    '仅克隆此子目录，而非整个代码仓库。',
  'projectBuild.config.dockerfilePathLabel': 'Dockerfile 路径',
  'projectBuild.config.dockerfilePathDescription':
    '相对于构建上下文的路径；除非下方单独指定，否则构建上下文默认为根目录。',
  'projectBuild.config.buildContextLabel': '构建上下文',
  'projectBuild.config.buildContextDescription':
    '发送给 Docker 的目录（相对于仓库根目录）。留空则使用根目录；当 Dockerfile 需要引用根目录外的文件时请设置此项。',
  'projectBuild.config.composeFileLabel': 'Compose 文件',
  'projectBuild.config.composeFileDescription': '相对于根目录。',
  'projectBuild.config.footerHint': '更改将在下次部署时生效。',
  'projectBuild.config.saveFallbackError': '无法保存构建配置。',
  'projectBuild.config.toastSaved': '构建配置已保存，请重新部署以生效。',
  'projectBuild.config.chooseFrameworkTitle': '选择框架',
  'projectBuild.config.chooseFrameworkDescription':
    '在保存构建配置前不会产生任何更改。',

  // FrameworkSelector
  'projectFramework.label': '框架预设',
  'projectFramework.browseAll': '浏览所有预设',
  'projectFramework.backToDetected': '返回检测结果',
  'projectFramework.detectOperation': '检测此服务的框架',
  'projectFramework.detectError':
    '无法自动检测预设，请从下方列表中手动选择一项。',
  'projectFramework.selectManual': '请从下方列表中为你的服务选择一个预设。',
  'projectFramework.detectedOne':
    '✓ 已在你的仓库中检测到以下预设。如果需要，也可以浏览所有预设。',
  'projectFramework.detectedMany':
    '✓ 已在你的仓库中检测到以下预设。如果需要，也可以浏览所有预设。',
  'projectFramework.fallbackTypeServer': '服务',
  'projectFramework.fallbackDescription': '自定义配置',
  'projectFramework.buildsWith': '构建文件：',

  // DockerfileRuntimeSettings & container-runtime-overrides.ts
  'projectBuild.startup.title': '容器启动项',
  'projectBuild.startup.description':
    '使用同一个 Dockerfile 镜像运行不同的进程（例如后台 Worker）。更改将在下次部署时生效。',
  'projectBuild.startup.commandLabel': '启动命令（CMD）',
  'projectBuild.startup.commandDescription':
    'JSON 字符串数组格式，例如 ["python", "-m", "worker"]。留空则继承镜像默认命令。',
  'projectBuild.startup.entrypointLabel': '入口点（ENTRYPOINT）',
  'projectBuild.startup.entrypointDescription':
    '留空则继承镜像默认入口点，输入 [] 可清除入口点。覆盖后会替换镜像启动程序；除非同时覆盖，否则将继承镜像 CMD。如需 Shell 语法，请将入口点设为 ["/bin/sh", "-c"]，并在启动命令中传入单条命令字符串。',
  'projectBuild.startup.saving': '保存中…',
  'projectBuild.startup.saveButton': '保存启动设置',
  'projectBuild.startup.toastSaved': '容器启动设置已保存，请重新部署以生效。',
  'projectBuild.startup.saveError':
    '无法保存容器启动设置。你的修改已保留，请重试。',
  'projectBuild.startup.errorLabelCommand': '启动命令',
  'projectBuild.startup.errorLabelEntrypoint': '入口点',
  'projectBuild.startup.errorLabelSave': '保存',
  'projectBuild.startup.errJsonArrayOfStrings':
    '请输入由字符串组成的 JSON 数组',
  'projectBuild.startup.errMaxArgs': '最多支持 64 个参数',
  'projectBuild.startup.errArgCountRange':
    '请输入 1–64 个参数，或留空以使用镜像默认值',
  'projectBuild.startup.errArgBytesOrNull':
    '每个参数不能超过 1024 字节，且不能包含空字符（NUL）',
  'projectBuild.startup.errFirstArgBlank': '第一个参数不能为空白',
  'projectBuild.startup.errJsonSyntax':
    '请输入 JSON 数组，例如 ["python", "-m", "worker"]',

  // ServiceTemplateRuntimeCard & template-runtime-defaults.ts
  'projectBuild.template.saveErrorTitle': '保存服务运行时失败',
  'projectBuild.template.upgradeErrorTitle': '更新服务模板失败',
  'projectBuild.template.fallbackName': '服务',
  'projectBuild.template.toastSaving': '正在保存服务运行时…',
  'projectBuild.template.toastSaved': '服务运行时已保存，将在下次部署时生效',
  'projectBuild.template.detailsUnavailableTitle': '服务模板详情不可用',
  'projectBuild.template.detailsUnavailableDesc':
    'Web.Casa 无法读取此服务已保存的模板版本。你仍可编辑当前运行时配置，但在问题解决前无法升级或重置为模板默认值。',
  'projectBuild.template.runtimeTitle': '{{name}} 运行时',
  'projectBuild.template.badge': '服务模板',
  'projectBuild.template.runtimeDesc':
    '此服务创建自 {{name}} 模板。以下修改将成为后续部署的权威配置。',
  'projectBuild.template.resetDefaults': '重置为模板默认值',
  'projectBuild.template.retrySavedTemplate': '重试读取模板',
  'projectBuild.template.definitionUnavailableNotice':
    '已保存的模板定义当前不可用。你仍可编辑并保存此服务已存储的运行时配置，仅无法重置为模板默认值。',
  'projectBuild.template.directPullNotice':
    'Web.Casa 会直接拉取此镜像，无需源码构建。新的镜像版本将在你下次部署时生效；在新部署就绪前，现有容器会保持运行。',
  'projectBuild.template.imageLabel': '容器镜像',
  'projectBuild.template.imageDesc': '请固定版本号或摘要，以确保部署可复现。',
  'projectBuild.template.commandLabel': '容器命令',
  'projectBuild.template.commandDesc':
    '每行一个参数。留空则使用镜像默认命令。参数将直接作为 argv 传入，不经过 Shell。',
  'projectBuild.template.cpuRequestLabel': 'CPU 请求',
  'projectBuild.template.cpuRequestDesc': '保障分配的 CPU 核心数',
  'projectBuild.template.cpuLimitLabel': 'CPU 上限',
  'projectBuild.template.cpuLimitDesc': '最大 CPU 核心数；0 表示不限制',
  'projectBuild.template.memoryRequestLabel': '内存请求',
  'projectBuild.template.memoryRequestDesc': '保障分配的内存（MiB）',
  'projectBuild.template.memoryLimitLabel': '内存上限',
  'projectBuild.template.memoryLimitDesc': '最大内存（MiB）；0 表示不限制',
  'projectBuild.template.portLabel': '容器端口',
  'projectBuild.template.portDesc': '接收公网流量的端口',
  'projectBuild.template.healthPathLabel': '健康检查路径',
  'projectBuild.template.healthPathDesc': '用于就绪检查的相对 HTTP 路径',
  'projectBuild.template.saveButton': '保存运行时',
  'projectBuild.template.upgradeLoading': '正在应用 {{slug}} {{version}}…',
  'projectBuild.template.upgradeSaved': '模板更新已保存，将在下次部署时生效',
  'projectBuild.template.upgradeTitle': '模板更新',
  'projectBuild.template.upgradeDescSuffix': '。请检查并保存，准备好后再部署。',
  'projectBuild.template.updateAvailableBadge': '有可用更新',
  'projectBuild.template.driftTitle': '无法应用此版本',
  'projectBuild.template.driftDesc':
    '模板目录在未递增版本号的情况下发生了变更。请发布新的模板版本以保证升级可复现。',
  'projectBuild.template.missingServicesTitle': '关联所需的托管服务',
  'projectBuild.template.missingServicesDesc':
    '在应用更新前，请先为此服务添加 {{services}}。已有的服务关联不会被自动移除。',
  'projectBuild.template.manageDatabases': '管理数据库',
  'projectBuild.template.whatChanges': '变更内容',
  'projectBuild.template.notSet': '未设置',
  'projectBuild.template.newRequiredConfigTitle': '新增必填配置',
  'projectBuild.template.newRequiredConfigDesc':
    '这些值将添加到生产环境。现有环境变量会被保留，不会在此被覆盖。',
  'projectBuild.template.preserveCustomNote':
    '当默认值变化时，自定义的运行时配置将被保留。',
  'projectBuild.template.applyUpgradeButton': '应用模板更新',
  'projectBuild.template.newerReleaseTitle': '新版本无法直接应用于此服务',
  'projectBuild.template.newerReleaseAvailable': '已有可用版本。',
  'projectBuild.template.savedRuntimeStillEditable':
    '你已保存的运行时仍可在下方正常编辑和部署。',
  'projectBuild.template.openCatalog': '在模板目录中打开',
  'projectBuild.template.updatesUnavailableTitle': '模板更新不可用',
  'projectBuild.template.errNumberMin': '{{label}}必须至少为 {{min}}',
  'projectBuild.template.errNumberZeroOrMin':
    '{{label}}必须为 0 或至少为 {{min}}',
  'projectBuild.template.errImageRequired': '请输入镜像引用',
  'projectBuild.template.errImageMaxBytes': '镜像引用不能超过 512 字节',
  'projectBuild.template.errImageDigest':
    '镜像引用必须使用不可变的 SHA-256 摘要（name@sha256:…）',
  'projectBuild.template.errImageChars': '镜像引用不能包含空白字符或控制字符',
  'projectBuild.template.errCommandMaxArgs': '容器命令最多支持 64 个参数',
  'projectBuild.template.errCommandArgInvalid':
    '每个命令参数不能超过 1024 字节，且不能包含控制字符',
  'projectBuild.template.errPortRange': '端口必须在 1 到 65535 之间',
  'projectBuild.template.errHealthPathRequired': '请输入健康检查路径',
  'projectBuild.template.errHealthPathMaxBytes':
    '健康检查路径不能超过 2048 字节',
  'projectBuild.template.errHealthPathRelative':
    "请使用以 '/' 开头的相对 HTTP 路径",
  'projectBuild.template.errCpuLimitBelowRequest':
    'CPU 上限必须大于或等于请求值',
  'projectBuild.template.errMemoryLimitBelowRequest':
    '内存上限必须大于或等于请求值',

  // IdenticalBuildsCard & identical-builds.ts
  'projectBuild.identical.title': '相同构建协调',
  'projectBuild.identical.description':
    '当其他服务在相同提交上构建同一仓库与路径时，仅构建一次，而非每个服务重复构建。',
  'projectBuild.identical.loadErrorTitle': '无法加载相同构建设置',
  'projectBuild.identical.saveErrorTitle': '无法保存相同构建设置',
  'projectBuild.identical.tryAgain': '请重试。',
  'projectBuild.identical.toastParallel': '每次部署现已恢复独立构建镜像',
  'projectBuild.identical.toastCoordinated':
    '相同构建设置已保存，将从下次构建起生效。',
  'projectBuild.identical.modeAriaLabel': '相同构建模式',
  'projectBuild.identical.example': '示例：{{example}}',
  'projectBuild.identical.whichWaitHeading': '哪些构建需要互相等待',
  'projectBuild.identical.whichWaitAriaLabel': '哪些构建互相等待',
  'projectBuild.identical.footerEditable':
    '从下次构建起生效。单次构建最多等待 {{minutes}} 分钟。',
  'projectBuild.identical.footerReadonly':
    '需要此服务的 projects:write 权限才能修改。',
  'projectBuild.identical.activity.reusedOne':
    '{{count}} 次部署复用了相同构建的镜像',
  'projectBuild.identical.activity.reusedOther':
    '{{count}} 次部署复用了相同构建的镜像',
  'projectBuild.identical.activity.builtOne': '执行了 {{count}} 次协调构建',
  'projectBuild.identical.activity.builtOther': '执行了 {{count}} 次协调构建',
  'projectBuild.identical.activity.waiting': '当前有 {{count}} 个正在等待',
  'projectBuild.identical.activity.sep': '，',
  'projectBuild.identical.activity.summary': '过去 30 天：{{summary}}。',
  'projectBuild.identical.mode.parallel.label': '每次部署均独立构建',
  'projectBuild.identical.mode.parallel.description':
    '每次部署都会独立构建镜像，可与其他构建并行执行。这是 Web.Casa 的默认构建方式。',
  'projectBuild.identical.mode.parallel.example':
    '3 个项目在相同提交上构建同一仓库与路径时，会同时运行 3 次构建。',
  'projectBuild.identical.mode.queue.label': '相同构建排队执行',
  'projectBuild.identical.mode.queue.description':
    '相同构建按提交先后顺序逐个执行，避免小型服务器同时运行过多构建。每次部署仍独立构建自己的镜像。',
  'projectBuild.identical.mode.queue.example':
    '3 个项目在相同提交上构建同一仓库与路径时，会依次串行运行 3 次构建。',
  'projectBuild.identical.mode.share.label': '构建一次并共享镜像',
  'projectBuild.identical.mode.share.description':
    '首个相同构建负责执行；其余构建等待完成后直接复用其镜像部署。仅在同样启用此模式、具备相同团队访问权限，且决定镜像的全部要素（仓库、提交、构建路径、Dockerfile、预设、平台及所有构建期变量值）完全一致时共享镜像。',
  'projectBuild.identical.mode.share.example':
    '3 个项目在相同提交上构建同一仓库与路径时仅构建 1 次，其余 2 个直接部署该镜像。',
  'projectBuild.identical.scope.fingerprint.label': '完全相同的构建',
  'projectBuild.identical.scope.fingerprint.description':
    '仅当仓库、提交、构建路径、Dockerfile、预设、平台和构建期变量完全一致时互相等待。',
  'projectBuild.identical.scope.source.label': '相同仓库与路径',
  'projectBuild.identical.scope.source.description':
    '无论提交或变量如何，同一仓库和构建路径的所有构建都会互相等待，确保同一时刻最多运行一个构建；镜像仍仅在完全相同的构建间共享。',

  // DeployDefaultsCard & health-probe.ts
  'projectDeploy.defaults.errorTitle': '更新部署配置失败',
  'projectDeploy.defaults.checkHighlighted': '请检查标出的部署设置项',
  'projectDeploy.defaults.savedResources': '资源配置已保存',
  'projectDeploy.defaults.savedHealth': '端口与健康检查已保存',
  'projectDeploy.defaults.savedBuild': '构建位置已保存',
  'projectDeploy.defaults.healthCheckTimeoutError':
    '请输入 30 到 3600 之间的整数秒数',
  'projectDeploy.probe.errRange': '请输入 1 到 {{max}} 之间的整数',
  'projectDeploy.probe.errHttpPath': '路径必须以 / 开头',
  'projectDeploy.probe.errExecCommand':
    '请输入 JSON 参数数组，例如 ["redis-cli", "ping"]',
  'projectDeploy.probe.example.auto':
    '当设置或镜像声明了端口时使用 HTTP；否则使用进程探测。',
  'projectDeploy.probe.example.http':
    '示例：Web API 可使用 GET /ready。需要声明端口。',
  'projectDeploy.probe.example.tcp':
    '示例：TCP 服务可连接 6379 端口。需要声明端口。',
  'projectDeploy.probe.example.process':
    '示例：Redis 订阅 Worker 连续运行 15 秒无重启即视为就绪。',
  'projectDeploy.probe.example.exec':
    '示例：["redis-cli", "ping"] 退出码为 0 时表示依赖已就绪。',
  'projectDeploy.defaults.resourcesTitle': '资源',
  'projectDeploy.defaults.resourcesDesc':
    '每个环境默认使用的 CPU、内存与副本数，各环境可单独覆盖。',
  'projectDeploy.defaults.cpuRequestLabel': 'CPU 请求（核）',
  'projectDeploy.defaults.cpuRequestPlaceholder': '例如：0.1',
  'projectDeploy.defaults.cpuRequestDesc': '为每个实例预留的 CPU 核心数。',
  'projectDeploy.defaults.cpuLimitLabel': 'CPU 上限（核）',
  'projectDeploy.defaults.cpuLimitPlaceholder': '例如：1',
  'projectDeploy.defaults.cpuLimitDesc': '单个实例可使用的最大 CPU 核心数。',
  'projectDeploy.defaults.memoryRequestLabel': '内存请求（MB）',
  'projectDeploy.defaults.memoryRequestPlaceholder': '例如：128',
  'projectDeploy.defaults.memoryRequestDesc': '为每个实例预留的内存。',
  'projectDeploy.defaults.memoryLimitLabel': '内存上限（MB）',
  'projectDeploy.defaults.memoryLimitPlaceholder': '例如：256',
  'projectDeploy.defaults.memoryLimitDescBefore':
    '最大内存配额。留空则使用默认值，或设为',
  'projectDeploy.defaults.memoryLimitDescAfter': '以取消上限。',
  'projectDeploy.defaults.replicasLabel': '副本数',
  'projectDeploy.defaults.replicasPlaceholder': '例如：1',
  'projectDeploy.defaults.replicasDesc': '每个环境运行的容器实例数。',
  'projectDeploy.defaults.resourcesHint': '留空字段将使用平台默认值。',
  'projectDeploy.defaults.portHealthTitle': '端口与健康检查',
  'projectDeploy.defaults.portHealthDesc':
    '应用监听的端口，以及 Web.Casa 在切入流量前判定新部署已就绪的方式。',
  'projectDeploy.defaults.portLabel': '端口',
  'projectDeploy.defaults.portPlaceholder': '例如：3000',
  'projectDeploy.defaults.portDesc':
    '留空则使用镜像声明的端口。未声明端口的镜像将作为后台 Worker 部署。',
  'projectDeploy.defaults.probeLabel': '健康探测方式',
  'projectDeploy.defaults.probeOption.auto': '自动',
  'projectDeploy.defaults.probeOption.http': 'HTTP',
  'projectDeploy.defaults.probeOption.tcp': 'TCP',
  'projectDeploy.defaults.probeOption.process': '进程（后台 Worker）',
  'projectDeploy.defaults.probeOption.exec': '执行命令（Exec）',
  'projectDeploy.defaults.httpPathLabel': 'HTTP 健康检查路径',
  'projectDeploy.defaults.stableForLabel': '进程稳定窗口（秒）',
  'projectDeploy.defaults.stableForDesc':
    'Worker 必须在此时间窗口内持续运行且不重启。启动超时仍会生效。',
  'projectDeploy.defaults.probeCommandLabel': '健康检查命令（JSON 参数）',
  'projectDeploy.defaults.probeCommandDesc':
    '在容器内直接执行，不经过隐式 Shell。退出码为 0 即视为通过。',
  'projectDeploy.defaults.probeTimeoutLabel': '探测超时（秒）',
  'projectDeploy.defaults.probeIntervalLabel': '探测间隔（秒）',
  'projectDeploy.defaults.startupTimeoutLabel': '启动超时（秒）',
  'projectDeploy.defaults.startupTimeoutDesc':
    '新部署启动并通过健康检查的最长等待时间，超时则判定失败。对于启动时需要执行数据库迁移或缓存预热的应用请调大此值。默认 300。',
  'projectDeploy.defaults.stopTimeoutLabel': '停止超时（秒）',
  'projectDeploy.defaults.stopTimeoutDesc':
    '旧部署收到 SIGTERM 后、被强制终止前用于完成处理中请求的时间。对于关闭时需排空队列或长请求的 Worker 请调大此值。默认 {{defaultSeconds}}。',
  'projectDeploy.defaults.healthHint':
    '仓库内的健康检查配置会覆盖此处的设置。Compose 将保留各服务自身的 healthcheck。',
  'projectDeploy.defaults.buildLocationTitle': '构建位置',
  'projectDeploy.defaults.buildLocationDesc':
    '镜像执行构建的位置，各环境可单独覆盖。',
  'projectDeploy.defaults.buildLocationHintBefore':
    '工作节点可将构建的 CPU 与内存负载与代理和在线应用隔离。若无空闲工作节点且启用了本地构建，构建将回退到控制平面并在日志中说明原因。CI 构建使用 GitHub Actions Runner：',
  'projectDeploy.defaults.configureCiBuilder': '配置 CI 构建器',
  'projectDeploy.defaults.buildLocationHintAfter': '。',

  // EnvironmentPortOverrideCard
  'projectDeploy.portOverride.errorTitle': '更新端口覆盖失败',
  'projectDeploy.portOverride.fallbackEnvName': '该环境',
  'projectDeploy.portOverride.toastSaved': '已保存 {{name}} 的端口',
  'projectDeploy.portOverride.title': '按环境覆盖端口',
  'projectDeploy.portOverride.description': '为指定环境监听不同的端口。',
  'projectDeploy.portOverride.environmentLabel': '环境',
  'projectDeploy.portOverride.loadingPlaceholder': '加载中…',
  'projectDeploy.portOverride.selectPlaceholder': '选择环境…',
  'projectDeploy.portOverride.portLabel': '端口',
  'projectDeploy.portOverride.portPlaceholder': '默认端口',
  'projectDeploy.portOverride.footerHint': '留空则使用默认端口。',

  // ImageRetentionCard
  'projectDeploy.retention.rangeError':
    '请输入 1 到 8760 之间的整数小时数，或留空',
  'projectDeploy.retention.errorTitle': '更新镜像保留时间失败',
  'projectDeploy.retention.toastSaved': '镜像保留时间已保存',
  'projectDeploy.retention.title': '镜像保留时间',
  'projectDeploy.retention.description':
    '夜间清理任务移除已构建镜像和仓库拉取镜像前的保留时长。回滚或提升部署需要对应镜像，因此对已构建镜像而言这就是可回滚窗口；已被移除的仓库镜像在回滚时会重新拉取。上传的镜像不会被自动清理。',
  'projectDeploy.retention.label': '保留时长（小时）',
  'projectDeploy.retention.placeholder': '使用系统默认值',
  'projectDeploy.retention.shortWindowWarning':
    '设为 {{hours}} 小时后，早于该时长的部署将无法回滚——其镜像已被删除。',
  'projectDeploy.retention.footerHint':
    '留空则使用系统默认值。范围 1 到 8760 小时（一年）。',

  // LogIngestionCard & LogIngestionBudgetCard
  'projectLogBudget.toastUpdating': '正在更新日志摄取配额…',
  'projectLogBudget.toastUpdated': '日志摄取配额已更新',
  'projectLogBudget.toastFailed': '更新日志摄取配额失败',
  'projectLogBudget.rangeError':
    '请输入 0 到 {{max}} 之间的整数，或留空以使用平台默认值',
  'projectLogBudget.title': '日志摄取',
  'projectLogBudget.descriptionProject':
    '每个容器每秒允许写入的日志行数和 KiB 上限，超出部分将被 Web.Casa 丢弃并记录一条 "temps: dropped N log lines" 提示。可为日志量确实较大的项目调高配额，或调低以防止单个高噪声项目占满日志存储。',
  'projectLogBudget.descriptionService':
    '每个容器每秒允许写入的日志行数和 KiB 上限，超出部分将被 Web.Casa 丢弃并记录一条 "temps: dropped N log lines" 提示。可为日志量确实较大的服务调高配额，或调低以防止单个高噪声服务占满日志存储。',
  'projectLogBudget.linesLabel': '每秒行数',
  'projectLogBudget.kibLabel': '每秒 KiB',
  'projectLogBudget.unitLines': '行/秒',
  'projectLogBudget.unitKib': 'KiB/秒',
  'projectLogBudget.platformDefault': '平台默认值',
  'projectLogBudget.platformDefaultUnlimited': '平台默认值：无限制',
  'projectLogBudget.platformDefaultValue': '平台默认值：{{value}} {{unit}}',
  'projectLogBudget.unlimited': '无限制',
  'projectLogBudget.ownBudget': '{{value}} {{unit}}（独立配额）',
  'projectLogBudget.footerBefore': '留空字段将使用',
  'projectLogBudget.platformBudgetLink': '平台配额',
  'projectLogBudget.footerAfter':
    '，或输入 0 表示不限制。运行中的容器将在一分钟内生效。',
  'projectLogBudget.saving': '保存中…',

  // PreviewEnvironmentsCard
  'projectDeploy.previews.idleTimeoutError': '必须在 60 到 86400 秒之间',
  'projectDeploy.previews.wakeTimeoutError': '必须在 5 到 120 秒之间',
  'projectDeploy.previews.errorTitle': '更新预览环境设置失败',
  'projectDeploy.previews.toastSaved': '预览环境设置已保存',
  'projectDeploy.previews.title': '预览环境',
  'projectDeploy.previews.description':
    '为未匹配其他环境的每个分支或拉取请求自动创建临时环境。',
  'projectDeploy.previews.enableLabel': '创建预览环境',
  'projectDeploy.previews.enableDesc':
    '将特性分支和拉取请求部署到各自的独立环境中。',
  'projectDeploy.previews.onDemandLabel': '空闲时休眠',
  'projectDeploy.previews.onDemandDesc':
    '达到空闲超时后停止预览环境的容器，在下次请求到达时重新唤醒。仅对开启后新创建的预览环境生效。',
  'projectDeploy.previews.idleTimeoutLabel': '空闲超时（秒）',
  'projectDeploy.previews.idleTimeoutDesc':
    '容器停止前的无活动时长。范围 60 到 86400，默认 300。',
  'projectDeploy.previews.wakeTimeoutLabel': '唤醒超时（秒）',
  'projectDeploy.previews.wakeTimeoutDesc':
    '唤醒时等待容器启动的最长时间。范围 5 到 120，默认 30。',
  'projectDeploy.previews.offHint':
    '关闭预览环境后，推送到其他分支将不会触发部署。',
} as const satisfies Record<keyof typeof enProjectBuild, string>
