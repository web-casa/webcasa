// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enApiKeysAuditUsers = {
  // API Keys: shared scope & fields
  'apiKeysModal.scope.accountWide': 'Account-wide',
  'apiKeysModal.scope.projectAllEnvs':
    'Project #{{projectId}} · All environments',
  'apiKeysModal.scope.projectEnv':
    'Project #{{projectId}} · Environment #{{environmentId}}',
  'apiKeysModal.fields.nameLabel': 'Name',
  'apiKeysModal.fields.expirationLabel': 'Expiration Date (optional)',

  // API Keys: create modal
  'apiKeysModal.create.validation.nameRequired': 'Name is required',
  'apiKeysModal.create.validation.expiresAfterToday':
    'Expiration date must be greater than today',
  'apiKeysModal.create.createdTitle': 'API key created',
  'apiKeysModal.create.createdDescription':
    "Copy your API key now. You won't be able to see it again!",
  'apiKeysModal.create.createdWarning':
    "Make sure to copy your API key now. For security reasons, we won't show it again.",
  'apiKeysModal.create.yourApiKey': 'Your API key',
  'apiKeysModal.create.copyAria': 'Copy API key',
  'apiKeysModal.create.title': 'Create API key',
  'apiKeysModal.create.description':
    'Create a new API key with specific roles and permissions.',
  'apiKeysModal.create.namePlaceholder': 'Production API key',
  'apiKeysModal.create.deploymentScopeLabel': 'Deployment scope',
  'apiKeysModal.create.projectScopeAria': 'API key project scope',
  'apiKeysModal.create.accountWideAccess': 'Account-wide access',
  'apiKeysModal.create.deploymentScopeHelp':
    'Choose a project to confine this key to its deployment and environment APIs. Instance settings and credential management are refused. Scope cannot be changed after creation.',
  'apiKeysModal.create.environmentScopeLabel': 'Environment scope',
  'apiKeysModal.create.allEnvironmentsPlaceholder': 'All environments',
  'apiKeysModal.create.allEnvironmentsInProject':
    'All environments in this project',
  'apiKeysModal.create.environmentsLoadError': 'Could not load environments.',
  'apiKeysModal.create.environmentScopeHelp':
    'An environment key can trigger this environment and use its explicit environment endpoints. It cannot list sibling environments or call deployment-by-ID endpoints.',
  'apiKeysModal.create.tabPredefinedRole': 'Predefined role',
  'apiKeysModal.create.tabCustomPermissions': 'Custom permissions',
  'apiKeysModal.create.selectRoleLabel': 'Select Role',
  'apiKeysModal.create.loadingRoles': 'Loading roles...',
  'apiKeysModal.create.selectRolePlaceholder': 'Select a role',
  'apiKeysModal.create.permissionsIncluded': 'Permissions included:',
  'apiKeysModal.create.selectPermissionsLabel': 'Select Permissions',
  'apiKeysModal.create.loadingPermissions': 'Loading permissions...',
  'apiKeysModal.create.permissionsSelected.one':
    '{{count}} permission selected',
  'apiKeysModal.create.permissionsSelected.other':
    '{{count}} permissions selected',
  'apiKeysModal.create.creating': 'Creating...',

  // API Keys: edit modal
  'apiKeysModal.edit.title': 'Edit API key',
  'apiKeysModal.edit.description':
    'Update the details of your API key. Note that permissions cannot be changed after creation.',
  'apiKeysModal.edit.activeLabel': 'Active',
  'apiKeysModal.edit.scopeNote':
    'Scope: {{scope}}. To change scope, revoke this key and create another.',
  'apiKeysModal.edit.keyInfoLabel': 'Key Information',
  'apiKeysModal.edit.prefixLabel': 'Prefix:',
  'apiKeysModal.edit.roleLabel': 'Role:',
  'apiKeysModal.edit.createdLabel': 'Created:',
  'apiKeysModal.edit.lastUsedLabel': 'Last used:',
  'apiKeysModal.edit.permissionsLabel': 'Permissions',
  'apiKeysModal.edit.permissionsAssigned.one': '{{count}} permission assigned',
  'apiKeysModal.edit.permissionsAssigned.other':
    '{{count}} permissions assigned',
  'apiKeysModal.edit.saving': 'Saving...',

  // API Keys: table
  'apiKeysModal.table.resource': 'API keys',
  'apiKeysModal.table.customRole': 'Custom',
  'apiKeysModal.table.customPermissionsHeading': 'Custom Permissions:',
  'apiKeysModal.table.rolePermissionsHeading': '{{role}} Role Permissions:',
  'apiKeysModal.table.showFewerPermissions': 'Show fewer permissions',
  'apiKeysModal.table.showAllPermissions': 'Show all permissions',
  'apiKeysModal.table.morePermissions': '...and {{count}} more',
  'apiKeysModal.table.emptyTitle': 'No API keys yet',
  'apiKeysModal.table.emptyDescription':
    'Create your first API key to enable programmatic access to your resources',
  'apiKeysModal.table.emptyCta': 'Create your first API key',
  'apiKeysModal.table.col.name': 'Name',
  'apiKeysModal.table.col.keyPrefix': 'Key Prefix',
  'apiKeysModal.table.col.accessLevel': 'Access Level',
  'apiKeysModal.table.col.scope': 'Scope',
  'apiKeysModal.table.col.status': 'Status',
  'apiKeysModal.table.col.created': 'Created',
  'apiKeysModal.table.col.lastUsed': 'Last Used',
  'apiKeysModal.table.col.expires': 'Expires',
  'apiKeysModal.table.col.actions': 'Actions',
  'apiKeysModal.table.statusActive': 'Active',
  'apiKeysModal.table.statusInactive': 'Inactive',
  'apiKeysModal.table.neverUsed': 'Never',
  'apiKeysModal.table.neverExpires': 'Never',
  'apiKeysModal.table.openMenuAria': 'Open menu',
  'apiKeysModal.table.actionViewDetails': 'View Details',
  'apiKeysModal.table.actionDeactivate': 'Deactivate',
  'apiKeysModal.table.actionActivate': 'Activate',

  // Audit Log Item: categories
  'auditItem.category.plugin': 'Plugin',
  'auditItem.category.auth': 'Auth',
  'auditItem.category.user': 'User',
  'auditItem.category.mfa': 'MFA',
  'auditItem.category.group': 'Project',
  'auditItem.category.project': 'Service',
  'auditItem.category.service': 'External service',
  'auditItem.category.backup': 'Backup',
  'auditItem.category.pipeline': 'Pipeline',
  'auditItem.category.skill': 'Skill',
  'auditItem.category.mcp': 'MCP',
  'auditItem.category.vault': 'Vault',
  'auditItem.category.secret': 'Secret',
  'auditItem.category.deployment': 'Deploy',
  'auditItem.category.container': 'Container',
  'auditItem.category.workspace': 'Workspace',
  'auditItem.category.agent': 'Agent',
  'auditItem.category.domain': 'Domain',
  'auditItem.category.email': 'Email',
  'auditItem.category.webhook': 'Webhook',
  'auditItem.category.notification': 'Notification',
  'auditItem.category.storage': 'Storage',
  'auditItem.category.analytics': 'Analytics',
  'auditItem.category.platform': 'Platform',
  'auditItem.category.other': 'Other',

  // Audit Log Item: row controls & actors
  'auditItem.toggleDetails': 'Toggle details',
  'auditItem.actor.pluginTitle': 'Plugin actor {{id}}',
  'auditItem.actor.pluginActingFor': 'Plugin acting for {{name}}',
  'auditItem.actor.plugin': 'Plugin',
  'auditItem.actor.pluginMobile': 'Plugin: {{name}}',
  'auditItem.actor.deploymentToken': 'Deployment token',
  'auditItem.actor.deploymentTokenNamed': 'Deployment token · {{name}}',
  'auditItem.actor.deploymentTokenIdTitle': 'Deployment token #{{id}}',
  'auditItem.actor.tokenId': 'Token #{{id}}',
  'auditItem.actor.noUserAccount': 'No user account',
  'auditItem.actor.system': 'system',

  // Audit Log Item: vault operations
  'auditItem.vault.SANDBOX_SERVICE_ACCESS_REQUESTED':
    'Sandbox service requested',
  'auditItem.vault.SANDBOX_SERVICE_ACCESS_APPROVED': 'Sandbox service approved',
  'auditItem.vault.SANDBOX_SERVICE_ACCESS_REVOKED': 'Sandbox service revoked',
  'auditItem.vault.CREATE_ACCESS_VAULT': 'Vault created',
  'auditItem.vault.UPDATE_ACCESS_VAULT': 'Vault updated',
  'auditItem.vault.CREATE_ACCESS_BUNDLE': 'Access bundle created',
  'auditItem.vault.UPDATE_ACCESS_BUNDLE': 'Access bundle updated',
  'auditItem.vault.CREATE_ACCESS_SESSION': 'Vault session issued',
  'auditItem.vault.REVOKE_ACCESS_SESSION': 'Vault session revoked',
  'auditItem.vault.SANDBOX_ACCESS_SERVICE_CREATED': 'Vault service created',
  'auditItem.vault.SANDBOX_ACCESS_SERVICE_UPDATED': 'Vault service updated',
  'auditItem.vault.SANDBOX_SERVICE_GRANT_REQUESTED': 'Service access requested',
  'auditItem.vault.SANDBOX_SERVICE_GRANT_APPROVED': 'Service access approved',
  'auditItem.vault.SANDBOX_SERVICE_GRANT_REVOKED': 'Service access revoked',
  'auditItem.vault.CREATE_SANDBOX_ACCESS_AUTHORITY':
    'Worker access authority registered',
  'auditItem.vault.CLOSE_SANDBOX_ACCESS_AUTHORITY':
    'Worker access authority closed',
  'auditItem.vault.RETIRE_SANDBOX_ACCESS_AUTHORIZATION':
    'Sandbox access authorization retired',

  // Audit Log Item: project group & template instantiation events
  'auditItem.group.aProject': 'a project',
  'auditItem.group.projectNamed': 'project {{slug}}',
  'auditItem.group.projectPrefix': 'project ',
  'auditItem.group.serviceWithId': 'service (ID: {{id}})',
  'auditItem.group.aService': 'a service',
  'auditItem.group.serviceCount.one': '{{count}} service',
  'auditItem.group.serviceCount.other': '{{count}} services',
  'auditItem.group.templateNamed': 'template {{name}}',
  'auditItem.group.aTemplate': 'a template',
  'auditItem.group.templateRun': '{{template}} (run #{{run}})',
  'auditItem.group.templateStartedIn': 'Started creating {{run}} in {{group}}',
  'auditItem.group.templateStarted': 'Started creating {{run}}',
  'auditItem.group.templateRetriedIn': 'Retried {{run}} in {{group}}',
  'auditItem.group.templateRetried': 'Retried {{run}}',
  'auditItem.group.createdWithServices': 'Created {{group}} with {{services}}',
  'auditItem.group.created': 'Created {{group}}',
  'auditItem.group.updated': 'Updated {{group}}',
  'auditItem.group.deletedUngrouped':
    'Deleted {{group}}; its {{services}} are now ungrouped',
  'auditItem.group.deleted': 'Deleted {{group}}',
  'auditItem.group.serviceAddedMoved':
    'Added {{service}} to {{group}} (moved from project ID {{previous}})',
  'auditItem.group.serviceAdded': 'Added {{service}} to {{group}}',
  'auditItem.group.serviceRemoved': 'Removed {{service}} from {{group}}',
  'auditItem.group.envVarCreatedNamed':
    'Created shared variable {{variable}} in {{group}}',
  'auditItem.group.envVarCreated': 'Created shared variable in {{group}}',
  'auditItem.group.envVarUpdatedNamed':
    'Updated shared variable {{variable}} in {{group}}',
  'auditItem.group.envVarUpdated': 'Updated shared variable in {{group}}',
  'auditItem.group.envVarDeletedNamed':
    'Deleted shared variable {{variable}} from {{group}}',
  'auditItem.group.envVarDeleted': 'Deleted shared variable from {{group}}',
  'auditItem.group.repoSetWithRepoAndServices':
    'Set the repository of {{group}} to {{repository}} and pointed {{services}} at it',
  'auditItem.group.repoSetWithRepo':
    'Set the repository of {{group}} to {{repository}}',
  'auditItem.group.repoSetWithServices':
    'Set the repository of {{group}} and pointed {{services}} at it',
  'auditItem.group.repoSet': 'Set the repository of {{group}}',
  'auditItem.group.repoCleared': 'Disconnected the repository of {{group}}',
  'auditItem.group.followsRepo':
    'Made {{service}} follow the repository of {{group}}',
  'auditItem.group.unfollowsRepo':
    'Stopped {{service}} following the repository of {{group}}',
  'auditItem.group.routeAddedNamed': 'Added route {{route}} to {{group}}',
  'auditItem.group.routeAdded': 'Added route to {{group}}',
  'auditItem.group.routeRemovedNamed': 'Removed route {{route}} from {{group}}',
  'auditItem.group.routeRemoved': 'Removed route from {{group}}',

  // Audit Log Item: preview retirement
  'auditItem.preview.branchSubject': 'the preview of branch "{{branch}}"',
  'auditItem.preview.genericSubject': 'a preview',
  'auditItem.preview.reason.branch_deleted': 'its branch was deleted',
  'auditItem.preview.reason.pull_request_closed': 'its pull request was closed',
  'auditItem.preview.reason.pull_request_merged': 'its pull request was merged',
  'auditItem.preview.retiredWithReason':
    'Retired {{subject}} because {{reason}}',
  'auditItem.preview.retired': 'Retired {{subject}}',

  // Audit Log Item: permission denial
  'auditItem.permissionDenied.aRequest': 'a request',
  'auditItem.permissionDenied.base': 'Denied {{target}}',
  'auditItem.permissionDenied.withSource': 'Denied {{target}} for {{source}}',
  'auditItem.permissionDenied.withAttempts':
    'Denied {{target}} ({{count}} attempts)',
  'auditItem.permissionDenied.withSourceAndAttempts':
    'Denied {{target}} for {{source}} ({{count}} attempts)',

  // Audit Log Item: visitor enrichment
  'auditItem.visitor.subjectWithId': 'visitor {{id}}',
  'auditItem.visitor.subjectGeneric': 'a visitor',
  'auditItem.visitor.keyCount.one': '{{count}} key',
  'auditItem.visitor.keyCount.other': '{{count}} keys',
  'auditItem.visitor.moreKeys': '+{{count}} more',
  'auditItem.visitor.enrichedSetAndRemoved':
    'Enriched {{subject}} ({{set}}; removed: {{removed}})',
  'auditItem.visitor.enrichedSet': 'Enriched {{subject}} ({{set}})',
  'auditItem.visitor.removedData':
    'Removed data from {{subject}} ({{removed}})',
  'auditItem.visitor.enriched': 'Enriched {{subject}}',

  // Audit Log Item: operations
  'auditItem.op.pluginHostOperationFallback': 'host operation',
  'auditItem.op.pluginHostAllowed': 'Allowed plugin {{operation}}',
  'auditItem.op.pluginHostDenied': 'Denied plugin {{operation}}',
  'auditItem.op.pluginHostCompleted': 'Completed plugin {{operation}}',
  'auditItem.op.pluginHostFailed': 'Failed plugin {{operation}}',
  'auditItem.op.pluginGrantsChanged': 'Changed plugin permissions',
  'auditItem.op.pluginGrantsChangeRequested':
    'Requested a plugin permission change',
  'auditItem.op.pluginInstallGrantsApproved':
    'Approved plugin installation permissions',
  'auditItem.op.loginSuccess': 'Logged in successfully',
  'auditItem.op.loginFailure': 'Failed login attempt',
  'auditItem.op.loginFailureFor': 'Failed login attempt for {{email}}',
  'auditItem.op.loginFailureReason': 'Failed login attempt ({{reason}})',
  'auditItem.op.loginFailureForReason':
    'Failed login attempt for {{email}} ({{reason}})',
  'auditItem.op.userLogout': 'Logged out',
  'auditItem.op.authInitiated': 'Started an authentication flow',
  'auditItem.op.authCallbackSuccess': 'Completed authentication callback',
  'auditItem.op.authCallbackFailure': 'Authentication callback failed',
  'auditItem.op.passwordReset': 'Reset password',
  'auditItem.op.emailVerified': 'Verified email address',
  'auditItem.op.userCreatedNamed': 'Created user account for {{username}}',
  'auditItem.op.userCreated': 'Created user account',
  'auditItem.op.userUpdatedNamed': 'Updated user account for {{username}}',
  'auditItem.op.userUpdated': 'Updated user account',
  'auditItem.op.userDeletedNamed': 'Deleted user account for {{username}}',
  'auditItem.op.userDeleted': 'Deleted user account',
  'auditItem.op.userRestoredNamed': 'Restored user account for {{username}}',
  'auditItem.op.userRestored': 'Restored user account',
  'auditItem.op.roleAssignedNamed': 'Assigned role {{role}} to {{username}}',
  'auditItem.op.roleAssigned': 'Assigned role {{role}}',
  'auditItem.op.roleRemovedNamed': 'Removed role {{role}} from {{username}}',
  'auditItem.op.roleRemoved': 'Removed role {{role}}',
  'auditItem.op.adminPasswordReset': 'Reset the password of {{username}}',
  'auditItem.op.aUser': 'a user',
  'auditItem.op.unknownValue': 'unknown',
  'auditItem.op.defaultUser': 'User',
  'auditItem.op.mfaSetupStarted':
    '{{name}} started multi-factor authentication setup',
  'auditItem.op.mfaEnabled': '{{name}} enabled multi-factor authentication',
  'auditItem.op.mfaDisabled': '{{name}} disabled multi-factor authentication',
  'auditItem.op.mfaVerified': '{{name}} verified multi-factor authentication',
  'auditItem.op.mfaVerificationFailed': 'Rejected an MFA verification attempt',
  'auditItem.op.extServiceCreatedNamed': 'Created external service "{{name}}"',
  'auditItem.op.extServiceCreated': 'Created external service',
  'auditItem.op.extServiceUpdatedNamed': 'Updated external service "{{name}}"',
  'auditItem.op.extServiceUpdated': 'Updated external service',
  'auditItem.op.extServiceDeletedNamed': 'Deleted external service "{{name}}"',
  'auditItem.op.extServiceDeleted': 'Deleted external service',
  'auditItem.op.extServiceStatusChangedNamed':
    'Changed status of external service "{{name}}" to {{status}}',
  'auditItem.op.extServiceStatusChanged':
    'Changed status of external service to {{status}}',
  'auditItem.op.extServiceLinked': 'Linked external service to {{project}}',
  'auditItem.op.extServiceLinkedGeneric':
    'Linked external service to a service',
  'auditItem.op.extServiceUnlinked':
    'Unlinked external service from {{project}}',
  'auditItem.op.extServiceUnlinkedGeneric':
    'Unlinked external service from a service',
  'auditItem.op.projectCreated': 'Created service {{project}}',
  'auditItem.op.projectCreatedGeneric': 'Created a new service',
  'auditItem.op.projectUpdated': 'Updated service {{project}}',
  'auditItem.op.projectUpdatedGeneric': 'Updated a service',
  'auditItem.op.projectDeleted': 'Deleted service {{slug}}',
  'auditItem.op.projectGithubUpdated':
    'Updated GitHub settings for {{project}}',
  'auditItem.op.projectGithubUpdatedGeneric': 'Updated service GitHub settings',
  'auditItem.op.projectSettingsUpdated': 'Updated settings for {{project}}',
  'auditItem.op.projectSettingsUpdatedGeneric': 'Updated service settings',
  'auditItem.op.envSettingsUpdated':
    'Updated environment settings for {{project}}',
  'auditItem.op.envSettingsUpdatedGeneric': 'Updated environment settings',
  'auditItem.op.deploymentConfigUpdated':
    'Updated deployment config for {{project}}',
  'auditItem.op.deploymentConfigUpdatedGeneric': 'Updated deployment config',
  'auditItem.op.environmentDeleted': 'Deleted an environment',
  'auditItem.op.environmentSleepStateChangedWithStatus':
    'Changed environment sleep state to {{status}}',
  'auditItem.op.environmentSleepStateChanged':
    'Changed environment sleep state',
  'auditItem.op.s3SourceCreatedNamed': 'Created S3 source "{{name}}"',
  'auditItem.op.s3SourceCreated': 'Created S3 source',
  'auditItem.op.s3SourceUpdatedNamed': 'Updated S3 source "{{name}}"',
  'auditItem.op.s3SourceUpdated': 'Updated S3 source',
  'auditItem.op.s3SourceDeletedNamed': 'Deleted S3 source "{{name}}"',
  'auditItem.op.s3SourceDeleted': 'Deleted S3 source',
  'auditItem.op.backupScheduleStatusChanged':
    'Changed backup schedule status to {{status}}',
  'auditItem.op.backupRunWithId': 'Ran backup (ID: {{id}})',
  'auditItem.op.backupRun': 'Ran backup',
  'auditItem.op.pipelineTriggered': 'Triggered pipeline for {{project}}',
  'auditItem.op.pipelineTriggeredGeneric': 'Triggered a pipeline',
  'auditItem.op.scopeService': 'service',
  'auditItem.op.scopeGlobal': 'global',
  'auditItem.op.skillCreatedNamed': 'Created {{scope}} skill "{{slug}}"',
  'auditItem.op.skillCreated': 'Created {{scope}} skill',
  'auditItem.op.skillUpdatedNamed': 'Updated {{scope}} skill "{{slug}}"',
  'auditItem.op.skillUpdated': 'Updated {{scope}} skill',
  'auditItem.op.skillDeletedNamed': 'Deleted {{scope}} skill "{{slug}}"',
  'auditItem.op.skillDeleted': 'Deleted {{scope}} skill',
  'auditItem.op.skillUploadedNamed':
    'Uploaded archive for {{scope}} skill "{{slug}}"',
  'auditItem.op.skillUploaded': 'Uploaded archive for {{scope}} skill',
  'auditItem.op.mcpCreatedNamed': 'Created {{scope}} MCP server "{{slug}}"',
  'auditItem.op.mcpCreated': 'Created {{scope}} MCP server',
  'auditItem.op.mcpUpdatedNamed': 'Updated {{scope}} MCP server "{{slug}}"',
  'auditItem.op.mcpUpdated': 'Updated {{scope}} MCP server',
  'auditItem.op.mcpDeletedNamed': 'Deleted {{scope}} MCP server "{{slug}}"',
  'auditItem.op.mcpDeleted': 'Deleted {{scope}} MCP server',
  'auditItem.op.secretUpsertedNamed': 'Saved agent secret "{{name}}"',
  'auditItem.op.secretUpserted': 'Saved agent secret',
  'auditItem.op.secretDeletedNamed': 'Deleted agent secret "{{name}}"',
  'auditItem.op.secretDeleted': 'Deleted agent secret',
  'auditItem.op.deploymentRollback': 'Rolled back deployment',
  'auditItem.op.deploymentPaused': 'Paused deployment',
  'auditItem.op.deploymentResumed': 'Resumed deployment',
  'auditItem.op.deploymentCancelled': 'Cancelled deployment',
  'auditItem.op.deploymentTeardown': 'Tore down deployment',
  'auditItem.op.deploymentPromoted': 'Promoted deployment to environment',
  'auditItem.op.environmentTeardown': 'Tore down environment',
  'auditItem.op.deploymentOperationWithAction':
    'Executed deployment operation ({{action}})',
  'auditItem.op.deploymentOperation': 'Executed deployment operation',
  'auditItem.op.deployFromImageNamed': 'Deployed from image "{{image}}"',
  'auditItem.op.deployFromImage': 'Deployed from image',
  'auditItem.op.deployFromStatic': 'Deployed from static bundle',
  'auditItem.op.deployFromImageUpload': 'Deployed from uploaded image',
  'auditItem.op.staticBundleUploaded': 'Uploaded static bundle',
  'auditItem.op.staticBundleDeleted': 'Deleted static bundle',
  'auditItem.op.externalImageRegisteredNamed':
    'Registered external image "{{image}}"',
  'auditItem.op.externalImageRegistered': 'Registered external image',
  'auditItem.op.externalImagePushedNamed': 'Pushed external image "{{image}}"',
  'auditItem.op.externalImagePushed': 'Pushed external image',
  'auditItem.op.externalImageDeleted': 'Deleted external image',
  'auditItem.op.containerActionFallback': 'action',
  'auditItem.op.containerActionOnContainer':
    'Performed {{verb}} on container {{container}}',
  'auditItem.op.containerAction': 'Performed {{verb}}',
  'auditItem.op.workspaceAttachedWithSession':
    'Attached to workspace terminal (session {{session}})',
  'auditItem.op.workspaceAttached': 'Attached to workspace terminal',
  'auditItem.op.workspaceDetachedWithSession':
    'Detached from workspace terminal (session {{session}})',
  'auditItem.op.workspaceDetached': 'Detached from workspace terminal',
  'auditItem.op.agentCreatedNamed': 'Created agent "{{name}}"',
  'auditItem.op.agentCreated': 'Created agent',
  'auditItem.op.agentUpdatedNamed': 'Updated agent "{{name}}"',
  'auditItem.op.agentUpdated': 'Updated agent',
  'auditItem.op.agentDeletedNamed': 'Deleted agent "{{name}}"',
  'auditItem.op.agentDeleted': 'Deleted agent',
  'auditItem.op.agentRunTriggeredNamed': 'Triggered agent run for "{{name}}"',
  'auditItem.op.agentRunTriggered': 'Triggered agent run',
  'auditItem.op.autofixerAnalysisStarted': 'Started autofixer analysis',
  'auditItem.op.autofixerFixStarted': 'Started autofixer fix',
  'auditItem.op.autofixerPrCreated': 'Autofixer opened a pull request',
  'auditItem.op.domainCreatedNamed': 'Created domain "{{domain}}"',
  'auditItem.op.domainCreated': 'Created domain',
  'auditItem.op.domainDeletedNamed': 'Deleted domain "{{domain}}"',
  'auditItem.op.domainDeleted': 'Deleted domain',
  'auditItem.op.domainProvisionedNamed': 'Provisioned domain "{{domain}}"',
  'auditItem.op.domainProvisioned': 'Provisioned domain',
  'auditItem.op.domainRenewedNamed': 'Renewed domain "{{domain}}"',
  'auditItem.op.domainRenewed': 'Renewed domain',
  'auditItem.op.domainOrderCreatedNamed':
    'Created domain order for "{{domain}}"',
  'auditItem.op.domainOrderCreated': 'Created domain order',
  'auditItem.op.domainOrderFinalizedNamed':
    'Finalized domain order for "{{domain}}"',
  'auditItem.op.domainOrderFinalized': 'Finalized domain order',
  'auditItem.op.domainOrderCancelledNamed':
    'Cancelled domain order for "{{domain}}"',
  'auditItem.op.domainOrderCancelled': 'Cancelled domain order',
  'auditItem.op.dnsChallengeSetupNamed':
    'Set up DNS challenge for "{{domain}}"',
  'auditItem.op.dnsChallengeSetup': 'Set up DNS challenge',
  'auditItem.op.emailDomainCreatedNamed': 'Added email domain "{{domain}}"',
  'auditItem.op.emailDomainCreated': 'Added email domain',
  'auditItem.op.emailDomainVerifiedNamed': 'Verified email domain "{{domain}}"',
  'auditItem.op.emailDomainVerified': 'Verified email domain',
  'auditItem.op.emailDomainDeletedNamed': 'Removed email domain "{{domain}}"',
  'auditItem.op.emailDomainDeleted': 'Removed email domain',
  'auditItem.op.emailProviderCreatedNamed': 'Added email provider "{{name}}"',
  'auditItem.op.emailProviderCreated': 'Added email provider',
  'auditItem.op.emailProviderTestedNamed': 'Tested email provider "{{name}}"',
  'auditItem.op.emailProviderTested': 'Tested email provider',
  'auditItem.op.emailProviderDeletedNamed': 'Removed email provider "{{name}}"',
  'auditItem.op.emailProviderDeleted': 'Removed email provider',
  'auditItem.op.emailSent': 'Sent an email',
  'auditItem.op.webhookCreatedNamed': 'Created webhook "{{name}}"',
  'auditItem.op.webhookCreated': 'Created webhook',
  'auditItem.op.webhookUpdatedNamed': 'Updated webhook "{{name}}"',
  'auditItem.op.webhookUpdated': 'Updated webhook',
  'auditItem.op.webhookDeletedNamed': 'Deleted webhook "{{name}}"',
  'auditItem.op.webhookDeleted': 'Deleted webhook',
  'auditItem.op.webhookDeliveryRetried': 'Retried webhook delivery',
  'auditItem.op.notifProviderCreatedNamed':
    'Added notification provider "{{name}}"',
  'auditItem.op.notifProviderCreated': 'Added notification provider',
  'auditItem.op.notifProviderUpdatedNamed':
    'Updated notification provider "{{name}}"',
  'auditItem.op.notifProviderUpdated': 'Updated notification provider',
  'auditItem.op.notifProviderTestedNamed':
    'Tested notification provider "{{name}}"',
  'auditItem.op.notifProviderTested': 'Tested notification provider',
  'auditItem.op.notifProviderDeletedNamed':
    'Removed notification provider "{{name}}"',
  'auditItem.op.notifProviderDeleted': 'Removed notification provider',
  'auditItem.op.notifPrefsUpdated': 'Updated notification preferences',
  'auditItem.op.notifPrefsDeleted': 'Deleted notification preferences',
  'auditItem.op.weeklyDigestTriggered': 'Triggered weekly digest',
  'auditItem.op.blobEnabled': 'Enabled blob storage',
  'auditItem.op.blobUpdated': 'Updated blob storage settings',
  'auditItem.op.blobDisabled': 'Disabled blob storage',
  'auditItem.op.kvEnabled': 'Enabled KV storage',
  'auditItem.op.kvUpdated': 'Updated KV storage settings',
  'auditItem.op.kvDisabled': 'Disabled KV storage',
  'auditItem.op.settingsUpdated': 'Updated platform settings',
  'auditItem.op.joinTokenGenerated': 'Generated join token',
  'auditItem.op.joinTokenRevoked': 'Revoked join token',
  'auditItem.op.logsPurged': 'Purged logs',
  'auditItem.op.fallbackOperation': 'Performed an operation',

  // Team & Users: role permission details
  'teamUsers.roleDetails.scope.user.title': 'All-service access',
  'teamUsers.roleDetails.scope.user.description':
    'Can access every existing service and every service created later. Service access is not limited to selected services.',
  'teamUsers.roleDetails.scope.admin.title': 'Full platform control',
  'teamUsers.roleDetails.scope.admin.description':
    'Can manage all services, users, roles, settings, and system resources, including destructive operations.',
  'teamUsers.roleDetails.exactPermissions': 'Exact permissions',
  'teamUsers.roleDetails.effectiveUnion.one':
    'Effective union of the {{roles}} role.',
  'teamUsers.roleDetails.effectiveUnion.other':
    'Effective union of the {{roles}} roles.',
  'teamUsers.roleDetails.noPlatformRole':
    'No platform role is currently assigned.',
  'teamUsers.roleDetails.permissionCount.one': '{{count}} permission',
  'teamUsers.roleDetails.permissionCount.other': '{{count}} permissions',
  'teamUsers.roleDetails.unavailableTitle': 'Permissions unavailable',
  'teamUsers.roleDetails.unavailableDescription':
    'The exact permission list could not be loaded. No user has been created yet.',

  // Team & Users: team field hint
  'teamUsers.teamHint.error':
    'Teams could not be loaded. You can still create the user and add them from the Teams page later.',
  'teamUsers.teamHint.emptyBeforeLink':
    'No teams exist yet, so the user will not belong to one. Optional: you can ',
  'teamUsers.teamHint.createTeamLink': 'create a team',
  'teamUsers.teamHint.emptyAfterLink': ' and add this user to it afterwards.',
  'teamUsers.teamHint.available':
    'Optional. Adds the user to the selected team after creating their account.',

  // Team & Users: user edit dialog
  'teamUsers.editDialog.validation.nameMin':
    'Name must be at least 2 characters',
  'teamUsers.editDialog.validation.invalidEmail': 'Invalid email address',
  'teamUsers.editDialog.toast.updateFailed': 'Failed to update user',
  'teamUsers.editDialog.toast.updated': 'User updated successfully',
  'teamUsers.editDialog.title': 'Edit user',
  'teamUsers.editDialog.description':
    'Update user information. The user will receive an email if their email address is changed.',
  'teamUsers.editDialog.nameLabel': 'Name',
  'teamUsers.editDialog.emailLabel': 'Email',
  'audit.filter.allTypes': 'All types',
  'audit.resourceLabel': 'Resource: {{id}}',
  'audit.showAllResources': 'Show all resources',
  'audit.timezoneHint':
    'Times use your browser’s time zone. Results are shown {{count}} at a time.',
  'audit.usersFailed.title': 'User filter unavailable',
  'audit.usersFailed.body': 'Audit records are still available.',
  'audit.usersFailed.retry': 'Retry users',
  'audit.refreshFailed.title': 'Could not refresh audit logs',
  'audit.refreshFailed.body': 'Showing the last loaded records.',
  'audit.loadFailed.title': 'Could not load audit logs',
  'audit.loadFailed.description':
    'The request failed. Retry with your current filters.',

  // ApiKeyCreate - role, category, and permission descriptions
  'apiKeyCreate.role.admin.label': 'Administrator',
  'apiKeyCreate.role.admin.desc': 'Full administrative access to all resources',
  'apiKeyCreate.role.platform_admin.label': 'Platform admin',
  'apiKeyCreate.role.platform_admin.desc':
    'Platform administration (users, settings, system) without deploy access to projects or deployments',
  'apiKeyCreate.role.user.label': 'User',
  'apiKeyCreate.role.user.desc':
    'Manage every existing and future project without user or system administration',
  'apiKeyCreate.role.reader.label': 'Reader',
  'apiKeyCreate.role.reader.desc': 'Read-only access to resources',
  'apiKeyCreate.role.api_reader.label': 'API reader',
  'apiKeyCreate.role.api_reader.desc': 'Read-only API access',
  'apiKeyCreate.role.custom.label': 'Custom',
  'apiKeyCreate.role.custom.desc': 'Custom role with specific permissions',
  'apiKeyCreate.role.metrics_ingest.label': 'Metrics ingest',
  'apiKeyCreate.role.metrics_ingest.desc':
    'Token for infrastructure metrics ingest (si_ prefix)',

  'apiKeyCreate.category.projects': 'Projects',
  'apiKeyCreate.category.deployments': 'Deployments',
  'apiKeyCreate.category.domains': 'Domains',
  'apiKeyCreate.category.environments': 'Environments',
  'apiKeyCreate.category.analytics': 'Analytics',
  'apiKeyCreate.category.users': 'Users',
  'apiKeyCreate.category.system': 'System',
  'apiKeyCreate.category.secrets': 'Secrets',
  'apiKeyCreate.category.api_keys': 'API Keys',
  'apiKeyCreate.category.audit': 'Audit',
  'apiKeyCreate.category.backups': 'Backups',
  'apiKeyCreate.category.cluster': 'Cluster',
  'apiKeyCreate.category.services': 'Services',
  'apiKeyCreate.category.external_services': 'External Services',
  'apiKeyCreate.category.notifications': 'Notifications',
  'apiKeyCreate.category.webhooks': 'Webhooks',
  'apiKeyCreate.category.monitoring': 'Monitoring',
  'apiKeyCreate.category.logs': 'Logs',
  'apiKeyCreate.category.nodes': 'Nodes',
  'apiKeyCreate.category.dns': 'DNS',
  'apiKeyCreate.category.teams': 'Teams',
  'apiKeyCreate.category.general': 'General',

  'apiKeyCreate.perm.projects:read': 'View projects and their details',
  'apiKeyCreate.perm.projects:write': 'Modify existing projects',
  'apiKeyCreate.perm.projects:delete': 'Delete projects',
  'apiKeyCreate.perm.projects:create': 'Create new projects',
  'apiKeyCreate.perm.deployments:read': 'View deployments and their status',
  'apiKeyCreate.perm.deployments:write': 'Modify deployment configurations',
  'apiKeyCreate.perm.deployments:delete': 'Delete deployments',
  'apiKeyCreate.perm.deployments:create': 'Create new deployments',
  'apiKeyCreate.perm.domains:read': 'View domain configurations',
  'apiKeyCreate.perm.domains:write': 'Modify domain settings',
  'apiKeyCreate.perm.domains:delete': 'Delete domains',
  'apiKeyCreate.perm.domains:create': 'Add new domains',
  'apiKeyCreate.perm.environments:read':
    'View environment variables and settings',
  'apiKeyCreate.perm.environments:write': 'Modify environment configurations',
  'apiKeyCreate.perm.environments:delete': 'Delete environments',
  'apiKeyCreate.perm.environments:create': 'Create new environments',
  'apiKeyCreate.perm.analytics:read': 'View analytics and metrics',
  'apiKeyCreate.perm.analytics:write': 'Modify analytics settings',
  'apiKeyCreate.perm.users:read': 'View user information',
  'apiKeyCreate.perm.users:write': 'Modify user settings',
  'apiKeyCreate.perm.users:delete': 'Delete users',
  'apiKeyCreate.perm.users:create': 'Create new users',
  'apiKeyCreate.perm.system:admin': 'Full system administration access',
  'apiKeyCreate.perm.system:read': 'View system configuration',
  'apiKeyCreate.perm.secrets:read':
    'Reveal plaintext credentials and environment values',
  'apiKeyCreate.perm.api_keys:read': 'View API keys',
  'apiKeyCreate.perm.api_keys:write': 'Modify API keys',
  'apiKeyCreate.perm.api_keys:delete': 'Delete API keys',
  'apiKeyCreate.perm.api_keys:create': 'Create new API keys',
  'apiKeyCreate.perm.audit:read': 'View audit logs',
  'apiKeyCreate.perm.backups:read': 'View backup configurations',
  'apiKeyCreate.perm.backups:write': 'Modify backup settings',
  'apiKeyCreate.perm.backups:delete': 'Delete backups',
  'apiKeyCreate.perm.backups:create': 'Create new backups',
  'apiKeyCreate.perm.cluster:ca_rotate':
    'Rotate the cluster certificate authority and revoke outstanding worker enrollments (interactive Admin session with MFA required; machine credentials are rejected)',

  // CreateUser page
  'createUser.title': 'Create user',
  'createUser.breadcrumbUsers': 'Users',
  'createUser.backToUsers': 'Back to users',
  'createUser.description':
    'Create login credentials, choose the platform role, and review every permission before granting access.',
  'createUser.accountDetailsTitle': 'Account details',
  'createUser.nameLabel': 'Name',
  'createUser.namePlaceholder': 'Alex Morgan',
  'createUser.emailLabel': 'Email',
  'createUser.emailPlaceholder': 'alex@example.com',
  'createUser.tempPasswordLabel': 'Temporary password',
  'createUser.tempPasswordPlaceholder': 'Enter a temporary password',
  'createUser.generatePasswordAria': 'Generate a secure temporary password',
  'createUser.generatePasswordTooltip': 'Generate secure password',
  'createUser.hidePassword': 'Hide password',
  'createUser.showPassword': 'Show password',
  'createUser.passwordRequirementsHint':
    'The password must meet every requirement below.',
  'createUser.requirePasswordChangeLabel':
    'Require a new password at first sign-in',
  'createUser.requirePasswordChangeDesc':
    'The temporary password only starts a protected password-change session. The user cannot access the platform until they choose a new password.',
  'createUser.roleCardTitle': 'Role',
  'createUser.role.user.label': 'User',
  'createUser.role.user.desc':
    'Can deploy and operate every existing and future service, but cannot manage users or system settings.',
  'createUser.role.admin.label': 'Administrator',
  'createUser.role.admin.desc':
    'Full control of services, users, roles, settings, and system resources.',
  'createUser.teamCardTitle': 'Team membership',
  'createUser.teamLabel': 'Team',
  'createUser.loadingTeams': 'Loading teams…',
  'createUser.noTeam': 'No team',
  'createUser.teamRoleLabel': 'Team role',
  'createUser.teamRole.viewer.label': 'Viewer',
  'createUser.teamRole.viewer.desc': 'Can view team services.',
  'createUser.teamRole.deployer.label': 'Deployer',
  'createUser.teamRole.deployer.desc': 'Can view and deploy team services.',
  'createUser.teamRole.admin.label': 'Team admin',
  'createUser.teamRole.admin.desc':
    'Can operate services and manage team members.',
  'createUser.teamRole.owner.label': 'Team owner',
  'createUser.teamRole.owner.desc':
    'Full control of the team and its service access.',
  'createUser.teamRoleNotice':
    'Team membership and the platform role are separate. A User still has all-service access from their platform role; joining a team does not narrow those permissions.',
  'createUser.pendingTeamAlertTitle':
    'Account created; team assignment pending',
  'createUser.pendingTeamAlertBody':
    'The account is ready, but it has not been added to the selected team. Retry safely without creating a duplicate account.',
  'createUser.retryTeamAssignment': 'Retry team assignment',
  'createUser.finishWithoutTeam': 'Finish without team',
  'createUser.creating': 'Creating user…',
  'createUser.accessCardTitle': '{{role}} access',
  'createUser.toast.teamAssignFailed':
    'Team assignment failed. The account exists, so retrying is safe',
  'createUser.toast.createFailed': 'Failed to create user',
  'createUser.toast.createdAndAdded': 'User created and added to the team',
  'createUser.toast.created': 'User created successfully',
  'createUser.toast.addedToTeam': 'User added to the team',
} as const
