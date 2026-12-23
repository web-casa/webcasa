// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesCreate = {
  // ErrorAlert
  'serviceShared.errorAlert.defaultTitle': 'Error',
  'serviceShared.errorAlert.retrying': 'Retrying…',
  'serviceShared.errorAlert.tryAgain': 'Try again',
  'serviceShared.errorAlert.needHelp': 'Need help with Web.Casa?',

  // service-link-copy
  'serviceShared.linkCopy.database.lead':
    'With the default per-environment strategy, each environment gets a database named',
  'serviceShared.linkCopy.database.trail':
    'on its first deployment. Per-project and custom database strategies can share a database. No extra services are spun up.',
  'serviceShared.linkCopy.redis.lead':
    'Each linked environment gets its own Redis logical database (index 1-15) on this instance, assigned on its first deployment. One instance holds up to 15 project environments.',
  'serviceShared.linkCopy.bucket.lead':
    'Each linked environment gets its own bucket, named',
  'serviceShared.linkCopy.bucket.trail':
    'created on its first deployment. No extra services are spun up.',
  'serviceShared.linkCopy.other.lead':
    "Linked projects receive this service's connection variables on their next deployment.",
  'serviceShared.linkCopy.noExtraServices': 'No extra services are spun up.',
  'serviceShared.advancedHint.database':
    '(default database and admin credentials. Links use a per-environment database strategy by default)',
  'serviceShared.advancedHint.redis':
    '(instance password. Each linked project environment gets its own logical database automatically)',
  'serviceShared.advancedHint.bucket':
    '(root access keys. Each linked project environment gets its own bucket automatically)',
  'serviceShared.advancedHint.other': '(credentials and connection defaults)',
  'serviceShared.createAndLink.database':
    'Web.Casa will create the service, link it to this project, and update its application sandbox network as one operation. On its next deployment, the project gets databases according to its configured naming strategy (per environment by default) and the matching runtime variables.',
  'serviceShared.createAndLink.redis':
    "Web.Casa will create the service, link it to this project, and update its application sandbox network as one operation. On its next deployment, the project gets a Redis logical database for each of this project's environments and the matching runtime variables.",
  'serviceShared.createAndLink.bucket':
    "Web.Casa will create the service, link it to this project, and update its application sandbox network as one operation. On its next deployment, the project gets a bucket for each of this project's environments and the matching runtime variables.",
  'serviceShared.createAndLink.other':
    'Web.Casa will create the service, link it to this project, and update its application sandbox network as one operation. On its next deployment, the project receives the runtime variables for this service.',

  // service-kinds
  'serviceShared.kind.deployed': 'App',
  'serviceShared.kind.static': 'Static site',
  'serviceShared.kind.monitored': 'Monitored',

  // restoreRequestFailure fallback copy
  'serviceShared.restoreFailure.start':
    'Check the restore history for this database before starting another restore.',
  'serviceShared.restoreFailure.plan':
    'Check the destination server logs for the restore-plan error, then retry the preview.',
  'serviceShared.restoreFailure.orphanSuffix':
    'Verify that the destination server can read the selected backup from the S3 source.',

  // Service creation shared & buttons
  'serviceCreate.title': 'Create database',
  'serviceCreate.databasesBreadcrumb': 'Databases',
  'serviceCreate.backToDatabases': 'Back to databases',
  'serviceCreate.chooseTypeToStart': 'Choose a service type to get started.',
  'serviceCreate.createServiceTitle': 'Create {{name}} service',
  'serviceCreate.dialogTitle': 'Create {{serviceType}} Service',
  'serviceCreate.createDatabase': 'Create database',
  'serviceCreate.createNamed': 'Create {{name}}',
  'serviceCreate.createAndRestore': 'Create and restore',
  'serviceCreate.restoreTheBackup': 'Restore the backup',
  'serviceCreate.creating': 'Creating...',
  'serviceCreate.cancel': 'Cancel',
  'serviceCreate.retry': 'Retry',
  'serviceCreate.refresh': 'Refresh',
  'serviceCreate.providerLogoAlt': '{{name}} logo',
  'serviceCreate.couldNotLoadTypesRetry':
    'Could not load database types. Retry',
  'serviceCreate.noDatabaseTypesAvailable': 'No database types are available.',
  'serviceCreate.loadingDatabaseTypes': 'Loading database types',
  'serviceCreate.databaseTypesLoadError': 'Database types could not be loaded',
  'serviceCreate.createdSuccessfully': 'Service created successfully',
  'serviceCreate.clusterCreationStarted':
    'Cluster creation started — tracking progress...',
  'serviceCreate.failedToCreate': 'Failed to create service',
  'serviceCreate.error.chooseUniqueName': 'Choose a unique service name.',
  'serviceCreate.error.selectSupportedType': 'Select a supported service type',
  'serviceCreate.error.chooseBackupToRestore': 'Choose the backup to restore',
  'serviceCreate.error.chosenMachineUnavailableNode':
    'The machine you chose is no longer available. Choose another deployment node.',
  'serviceCreate.error.chooseMachineService':
    'Choose the machine that will run this service.',
  'serviceCreate.error.chosenMachineUnavailable':
    'The machine you chose is no longer available. Choose another one.',
  'serviceCreate.error.chooseMachineDatabase':
    'Choose the machine that will run this database.',
  'serviceCreate.createAndLinkTitle': 'Create and link to {{name}}',
  'serviceCreate.serviceFallback': 'service {{id}}',
  'serviceCreate.serviceNameLabel': 'Service name',
  'serviceCreate.nameLabel': 'Name',
  'serviceCreate.advancedConfiguration': 'Advanced configuration',
  'serviceCreate.advancedSettings': 'Advanced settings',

  // CreateServiceForm validation & warnings
  'serviceCreate.form.invalidFormat': 'Invalid format for {{field}}',
  'serviceCreate.form.fieldRequired': '{{field}} is required',
  'serviceCreate.form.serviceNameRequired': 'Service name is required',
  'serviceCreate.form.serviceNameInvalid':
    'Name must contain only lowercase letters, numbers, and hyphens',
  'serviceCreate.form.selectValue': 'Select value',
  'serviceCreate.backupWarning.title': 'Atomic backups only',
  'serviceCreate.backupWarning.prefix':
    'This image does not include WAL-G. Each backup must stage a complete copy of the data (a dump or snapshot) on local disk before uploading to S3. For large datasets this can exhaust disk space and interrupt backup jobs. Use the default image or a',
  'serviceCreate.backupWarning.suffix':
    'image for streaming backups with constant disk usage.',

  // Start from / restore into new service
  'serviceCreate.startFrom.label': 'Start from',
  'serviceCreate.startFrom.empty.label': 'Empty database',
  'serviceCreate.startFrom.empty.detail': 'A new, empty service',
  'serviceCreate.startFrom.backup.label': 'From a backup',
  'serviceCreate.startFrom.backup.detail':
    'Restore a backup from your storage, including one another server made',
  'serviceCreate.restore.startedToast':
    'Restoring the backup into the new service',
  'serviceCreate.restore.startFailedTitle':
    'The service was created, but the restore did not start',
  'serviceCreate.restore.pendingTitle':
    '{{name}} was created; its restore has not started',
  'serviceCreate.restore.pendingPrefix':
    'Confirm your identity to restore the backup into it, or',
  'serviceCreate.restore.pendingLink': 'open its restore page',
  'serviceCreate.restore.pendingSuffix': '.',

  // Topology & cluster members
  'serviceCreate.topology.label': 'Topology',
  'serviceCreate.topology.standalone.label': 'Standalone',
  'serviceCreate.topology.standalone.detail':
    'Single container. Simple, fast. No failover.',
  'serviceCreate.topology.cluster.label': 'Cluster (HA)',
  'serviceCreate.topology.cluster.detail':
    'Multi-node with pg_auto_failover. Requires 3+ nodes.',
  'serviceCreate.cluster.membersLabel': 'Cluster members',
  'serviceCreate.cluster.membersHint':
    'Assign each member to a different node for true HA',
  'serviceCreate.cluster.addMember': 'Add member',
  'serviceCreate.cluster.noMembers':
    'No members configured. Add a monitor and at least two replicas (pg_auto_failover elects one as primary at runtime).',
  'serviceCreate.cluster.roleLabel': 'Role',
  'serviceCreate.cluster.role.monitor': 'Monitor',
  'serviceCreate.cluster.role.replica': 'Replica',
  'serviceCreate.cluster.roleDesc.monitor':
    'pg_auto_failover monitor — coordinates failover',
  'serviceCreate.cluster.roleDesc.replica':
    'Data node — pg_auto_failover elects one as primary at runtime',
  'serviceCreate.cluster.nodeLabel': 'Node',
  'serviceCreate.cluster.selectNode': 'Select node...',
  'serviceCreate.cluster.removeMember': 'Remove member',
  'serviceCreate.cluster.requirementsPrefix':
    'A PostgreSQL cluster requires at least:',
  'serviceCreate.cluster.requirementMonitor': '1 monitor',
  'serviceCreate.cluster.requirementReplicas': '2 replicas',
  'serviceCreate.cluster.requirementsSuffix':
    '(pg_auto_failover elects one as primary at runtime).',
  'serviceCreate.cluster.sameMachineWarning':
    'For true high availability, assign each member to a different node. Members on the control plane share the same machine.',
  'serviceCreate.cluster.configValid':
    'Cluster configuration looks good. Members will communicate via their private addresses.',

  // Placement & Cluster DNS
  'serviceCreate.placement.runsOn': 'Runs on',
  'serviceCreate.placement.deploymentNode': 'Deployment node',
  'serviceCreate.placement.selectMachine': 'Select a machine...',
  'serviceCreate.placement.controlPlane': 'Control plane',
  'serviceCreate.placement.loadErrorTitle': 'Could not load the worker nodes',
  'serviceCreate.placement.loadErrorBody':
    'This control plane runs no services itself, so the database needs a worker node.',
  'serviceCreate.placement.noTargetDatabaseTitle':
    'No machine can run this database',
  'serviceCreate.placement.noTargetServiceTitle':
    'No machine can run this service',
  'serviceCreate.placement.noTargetPrefix':
    'This control plane runs no services itself, and no worker node is active.',
  'serviceCreate.placement.joinWorkerLink': 'Join a worker node',
  'serviceCreate.placement.noTargetSuffix': 'to create one.',
  'serviceCreate.placement.chosenUnavailableInline':
    'The machine you chose is no longer available. Choose another one; the database is not moved to another machine without your choice.',
  'serviceCreate.placement.chosenUnavailableTitle':
    'The machine you chose is no longer available',
  'serviceCreate.placement.chosenUnavailableDescription':
    'It went offline, started draining or can no longer run services. Choose another deployment node under Advanced settings; the service is not moved to another machine without your choice.',
  'serviceCreate.placement.workerOnlyHint':
    'This control plane runs no services itself, so the database runs on a worker node.',
  'serviceCreate.clusterDns.openSettings': 'Open Cluster DNS settings',
  'serviceCreate.clusterDns.unreachableTitle':
    "Apps on other nodes won't reach it",
  'serviceCreate.clusterDns.clusterBody':
    'Members on different machines are reached through *.temps.local names, which resolve only with Cluster DNS on.',
  'serviceCreate.clusterDns.standaloneBody':
    'Apps on other nodes reach a service on a worker through its *.temps.local name, which resolves only with Cluster DNS on. Apps on the same node are unaffected.',

  // Preview card
  'serviceCreate.preview.unnamed': '<unnamed>',
  'serviceCreate.preview.customNotSet': 'Custom (not set)',
  'serviceCreate.preview.dataLabel': 'Data',
  'serviceCreate.preview.backupValue': 'Backup of {{name}}, {{date}}',
  'serviceCreate.preview.chooseBackup': 'Choose a backup',
  'serviceCreate.preview.imageLabel': 'Image',
  'serviceCreate.preview.portLabel': 'Port',
  'serviceCreate.preview.autoAssigned': 'Auto-assigned',
  'serviceCreate.preview.passwordLabel': 'Password',
  'serviceCreate.preview.autoGenerated': 'Auto-generated if empty',
  'serviceCreate.preview.willCreatePrefix': 'Will create',
  'serviceCreate.preview.changeHint':
    'Change any of these under Advanced settings.',
  'serviceCreate.preview.labelColon': '{{label}}:',

  // CreationBackupSetup
  'serviceCreate.backupSetup.label': 'Backups',
  'serviceCreate.backupSetup.unavailableTitle':
    'Backup destinations unavailable',
  'serviceCreate.backupSetup.unavailablePrefix': 'Check your permissions or',
  'serviceCreate.backupSetup.unavailableRetry': 'retry',
  'serviceCreate.backupSetup.unavailableSuffix':
    '. You can set up backups after creation.',
  'serviceCreate.backupSetup.emptyTitle': 'No backup destination configured',
  'serviceCreate.backupSetup.emptyPrefix':
    'Add an S3-compatible destination for nightly backups.',
  'serviceCreate.backupSetup.createDestination': 'Create destination',
  'serviceCreate.backupSetup.refreshDestinations': 'Refresh destinations',
  'serviceCreate.backupSetup.description':
    'Choose a destination to configure a schedule after creation. No additional schedule is enabled until you save it. Existing instance schedules may already cover this service.',
  'serviceCreate.backupSetup.later': 'Set up backups later',

  // CreationBackupSource
  'serviceCreate.backupSource.loadErrorTitle':
    'Storage sources could not be loaded',
  'serviceCreate.backupSource.loadErrorBody':
    'Backups are listed from a storage source.',
  'serviceCreate.backupSource.emptyTitle': 'No storage source is configured',
  'serviceCreate.backupSource.emptyBody':
    'Add the S3-compatible bucket that holds your backups to start from one of them.',
  'serviceCreate.backupSource.addSource': 'Add a storage source',
  'serviceCreate.backupSource.refreshErrorTitle':
    'Storage sources could not be refreshed',
  'serviceCreate.backupSource.showingLastLoaded':
    'Showing the last list loaded.',
  'serviceCreate.backupSource.label': 'Storage source',
  'serviceCreate.backupSource.placeholder': 'Select a storage source',
  'serviceCreate.backupSource.backupsRefreshErrorTitle':
    'Backups could not be refreshed',
  'serviceCreate.backupSource.backupsListErrorTitle':
    'Backups could not be listed',
  'serviceCreate.backupSource.backupsListErrorBody':
    'Check that this server can read the bucket.',
  'serviceCreate.backupSource.noEngineBackupsTitle':
    'No {{engineName}} backups in this source',
  'serviceCreate.backupSource.noEngineBackupsBody':
    'Choose another storage source, or start from an empty database.',
  'serviceCreate.backupSource.backupToRestoreAria': 'Backup to restore',
  'serviceCreate.backupSource.foundInS3': 'Found in S3',
  'serviceCreate.backupSource.backupsAria': 'Backups',
  'serviceCreate.backupSource.scanErrorsTitle':
    'Part of the bucket could not be read',

  // ContainerNameField & container-name.ts
  'serviceCreate.containerName.maxLength': 'Use at most {{max}} characters.',
  'serviceCreate.containerName.mustStartWith':
    'The name must start with “{{prefix}}” followed by at least one character.',
  'serviceCreate.containerName.allowedChars':
    'Use only letters, digits, “-” and “_”.',
  'serviceCreate.containerName.fieldLabel': 'Container name',
  'serviceCreate.containerName.descPrefix': 'Must start with',
  'serviceCreate.containerName.descMiddle':
    '. Give each Web.Casa instance that shares this Docker host its own name. Leave empty for the default',
  'serviceCreate.containerName.descSuffix': '.',
  'serviceCreate.containerName.saving': 'Saving...',
  'serviceCreate.containerName.save': 'Save name',
  'serviceCreate.containerName.dockerContainer': 'Docker container',
  'serviceCreate.containerName.readError':
    'The container name for {{serviceName}} could not be read.',
  'serviceCreate.containerName.changeName': 'Change name',
  'serviceCreate.containerName.customName': 'Custom name for this instance.',
  'serviceCreate.containerName.defaultName': 'Default name for this instance.',
  'serviceCreate.containerName.inUseHint':
    'It cannot change while the service exists; delete the service first to pick another name.',
  'serviceCreate.containerName.conflictHint':
    'If another Web.Casa instance on this Docker host already uses it, enabling {{serviceName}} fails with a conflict. Pick a unique name first.',

  // PlatformServices
  'serviceCreate.platform.title': 'Managed database engines',
  'serviceCreate.platform.description':
    'Create dedicated database instances from the Databases tab and link them directly to your projects.',
  'serviceCreate.platform.openDatabases': 'Open Databases',
  'serviceCreate.platform.supported': 'Supported',
  'serviceCreate.platform.engine.postgres':
    'Relational database with automated backups and extensions.',
  'serviceCreate.platform.engine.mariadb':
    'MySQL-compatible relational database for web applications.',
  'serviceCreate.platform.engine.mongodb':
    'Document database for flexible schemas and JSON workloads.',
  'serviceCreate.platform.engine.redis':
    'In-memory key-value store for caching, queues, and sessions.',

  // ImportService & ImportServiceButton
  'serviceImport.title': 'Import database',
  'serviceImport.button': 'Import database',
  'serviceImport.backToStorageAria': 'Back to storage',
  'serviceImport.selectContainerDescription':
    'Select a running container to import as a service',
  'serviceImport.configureDescription': 'Configure {{name}}',
  'serviceImport.failedToLoadContainers':
    'Failed to load available containers. Please try again.',
  'serviceImport.noContainers':
    'No containers available to import. Make sure you have running containers in your environment.',
  'serviceImport.select': 'Select',
  'serviceImport.serviceTypeLabel': 'Service type',
  'serviceImport.serviceTypePlaceholder': 'Select service type',
  'serviceImport.serviceTypeHint':
    'Select the type of service this container is running',
  'serviceImport.loadingParameters': 'Loading service parameters...',
  'serviceImport.back': 'Back',
  'serviceImport.importing': 'Importing...',
  'serviceImport.failedToImport': 'Failed to import service',
  'serviceImport.importedSuccessfully': 'Service imported successfully',

  // DatabaseProvisioningDialog
  'serviceProvision.title': 'Choose database isolation',
  'serviceProvision.descriptionPrefix':
    'Decide which logical database deployments use when',
  'serviceProvision.descriptionMiddle': 'is linked to',
  'serviceProvision.descriptionSuffix': '.',
  'serviceProvision.mode.projectEnvironment.title': 'Database per environment',
  'serviceProvision.mode.projectEnvironment.description':
    'Production and previews stay isolated. This is the existing Web.Casa behavior.',
  'serviceProvision.mode.project.title': 'Database per service',
  'serviceProvision.mode.project.description':
    'Every environment in this service connects to the same database.',
  'serviceProvision.mode.custom.title': 'Custom database',
  'serviceProvision.mode.custom.description':
    'Use an exact database name, including one shared by multiple services.',
  'serviceProvision.defaultBadge': 'Default',
  'serviceProvision.databaseNameLabel': 'Database name',
  'serviceProvision.customNameError':
    'Use lowercase letters, numbers, and underscores; start with a letter or underscore (63 characters max).',
  'serviceProvision.customNameHint':
    'Web.Casa reuses this database if it exists, or creates it on the first deployment.',
  'serviceProvision.productionDatabase': 'Production database',
  'serviceProvision.linkDatabase': 'Link database',

  // JsonSchemaForm
  'jsonSchemaForm.submit': 'Submit',
  'jsonSchemaForm.cancel': 'Cancel',
  'jsonSchemaForm.submitting': 'Submitting...',
  'jsonSchemaForm.advancedConfiguration': 'Advanced configuration',
  'jsonSchemaForm.group.basic': 'Basic',
  'jsonSchemaForm.group.connection': 'Connection',
  'jsonSchemaForm.group.credentials': 'Credentials',
  'jsonSchemaForm.group.advanced': 'Other',
  'jsonSchemaForm.fieldRequired': '{{field}} is required',
  'jsonSchemaForm.unableToCreateService': 'Unable to create service',
  'jsonSchemaForm.internalFormError.one':
    "Internal form error: {{fields}} failed validation but isn't shown on this form. Please report this as a bug.",
  'jsonSchemaForm.internalFormError.other':
    "Internal form error: {{fields}} failed validation but aren't shown on this form. Please report this as a bug.",
  'jsonSchemaForm.checkHighlightedFields':
    'Check the highlighted fields before creating this service',
  'jsonSchemaForm.generate': 'Generate',
  'jsonSchemaForm.leaveEmptyToAutoGenerate': 'Leave empty to auto-generate',
  'jsonSchemaForm.hideValue': 'Hide value',
  'jsonSchemaForm.showValue': 'Show value',
  'jsonSchemaForm.defaultValue': 'Default: {{value}}',
  'jsonSchemaForm.selectField': 'Select {{field}}',
  'jsonSchemaForm.fieldCount.one': '{{count}} field',
  'jsonSchemaForm.fieldCount.other': '{{count}} fields',

  // ServiceTypePresets
  'servicePresets.customImage': 'Custom image',
  'servicePresets.managedWalg': 'Managed + WAL-G',
  'servicePresets.managedImage': 'Managed image',
  'servicePresets.pitrReady': 'PITR ready',
  'servicePresets.noPitr': 'No PITR',
  'servicePresets.mariadb.label': 'MariaDB version',
  'servicePresets.mariadb.description':
    'Create a shared MariaDB server. Linked services get separate databases inside it; use the size profile below to tune the container for the host.',
  'servicePresets.mariadb.customSubtitle': 'MariaDB-compatible',
  'servicePresets.mariadb.customPlaceholder': 'e.g. mariadb:11',
  'servicePresets.postgres.label': 'PostgreSQL version',
  'servicePresets.postgres.description':
    'The managed image bundles WAL-G for point-in-time recovery. Custom images only support basic snapshot backups.',
  'servicePresets.postgres.customPlaceholder': 'e.g. postgres:17-alpine',
  'servicePresets.redis.label': 'Redis version',
  'servicePresets.redis.description':
    'Backups are RDB snapshots uploaded to your S3 backup destination. The managed image streams each snapshot straight to S3; custom images first write a full snapshot copy to local disk, then upload it.',
  'servicePresets.redis.managedHint': 'RDB snapshots streamed to S3',
  'servicePresets.redis.customSubtitle': 'Snapshots staged on disk',
  'servicePresets.redis.customPlaceholder': 'e.g. redis:7.2-alpine',
  'servicePresets.mongodb.label': 'MongoDB version',
  'servicePresets.mongodb.description':
    'Backups are mongodump archives uploaded to your S3 backup destination. The managed image streams each dump straight to S3; custom images first write the full dump to local disk, then upload it.',
  'servicePresets.mongodb.managedHint': 'Dumps streamed to S3',
  'servicePresets.mongodb.customSubtitle': 'Dumps staged on disk',
  'servicePresets.mongodb.customPlaceholder': 'e.g. mongo:7.0',
  'servicePresets.s3.label': 'Storage engine',
  'servicePresets.s3.description':
    'Pick the S3-compatible engine. It cannot be changed later; data can be migrated to a new service.',
  'servicePresets.s3.rustfsSubtitle': 'Full-featured, web console',
  'servicePresets.s3.rustfsHint': 'Default',
  'servicePresets.s3.garageSubtitle': 'Lightweight, S3 API only',
  'servicePresets.s3.garageHint': 'Small footprint',
  'servicePresets.s3.customSubtitle': 'RustFS-compatible',
  'servicePresets.s3.customPlaceholder': 'e.g. rustfs/rustfs:1.0.0',
  'servicePresets.pitrWarning.title': 'Point-in-time recovery not available',
  'servicePresets.pitrWarning.body':
    "This image does not include WAL-G. Backups will be basic snapshots — you won't be able to restore to a specific timestamp.",
  'servicePresets.pitrWarning.usePrefix': 'For full PITR support, use',
  'servicePresets.pitrWarning.useSuffix': '.',
  'servicePresets.buckets.label': 'Buckets',
  'servicePresets.buckets.descriptionPrefix':
    'Comma-separated names, for example',
  'servicePresets.buckets.descriptionSuffix':
    '. Each linked environment gets its own copy of every bucket and its own access key. Leave empty for one bucket per environment.',
  'servicePresets.buckets.envVarTooltip': 'Injected into the app as {{envVar}}',
  'servicePresets.buckets.errorMaxCount':
    'A service can declare at most {{max}} buckets (got {{count}}).',
  'servicePresets.buckets.errorLength':
    'Bucket "{{name}}" must be {{min}}-{{max}} characters long.',
  'servicePresets.buckets.errorChars':
    'Bucket "{{name}}" may only contain lower-case letters, digits and hyphens.',
  'servicePresets.buckets.errorBoundary':
    'Bucket "{{name}}" must start and end with a letter or digit.',

  // CreateServiceForm WAL-G backup warning body
  'serviceCreate.backupWarning.body':
    'This custom third-party image does not include WAL-G. Each backup must stage a complete copy of the data (a dump or snapshot) on local disk before uploading to object storage. For large datasets this can exhaust disk space and interrupt backup jobs. Use the official built-in default image for streaming backups with constant disk usage.',

  // Managed service schema field labels (display only; form keys/values stay canonical)
  'serviceSchema.field.host': 'Host',
  'serviceSchema.field.port': 'Port',
  'serviceSchema.field.database': 'Database',
  'serviceSchema.field.username': 'Username',
  'serviceSchema.field.password': 'Password',
  'serviceSchema.field.root_password': 'Root password',
  'serviceSchema.field.auth_token': 'Auth token',
  'serviceSchema.field.docker_image': 'Docker image',
  'serviceSchema.field.max_connections': 'Max Connections',
  'serviceSchema.field.ssl_mode': 'SSL mode',
  'serviceSchema.field.size_profile': 'Size profile',
  'serviceSchema.field.binlog_archive_interval': 'Binlog archive interval',
  'serviceSchema.field.replica_set': 'Replica set',
  'serviceSchema.field.env': 'Container environment overrides',
  'serviceSchema.field.resources': 'Resource limits',
  'serviceSchema.field.endpoint': 'Endpoint',
  'serviceSchema.field.region': 'Region',
  'serviceSchema.field.bucket': 'Bucket',
  'serviceSchema.field.access_key_id': 'Access key ID',
  'serviceSchema.field.secret_access_key': 'Secret access key',
  'serviceSchema.field.access_key': 'Access key',
  'serviceSchema.field.secret_key': 'Secret key',
  'serviceSchema.field.force_path_style': 'Force path style',
  'serviceSchema.field.max_memory': 'Max memory',
  'serviceSchema.field.max_memory_policy': 'Max memory policy',
  'serviceSchema.field.auth_source': 'Auth source',
  'serviceSchema.field.enable_rest': 'Enable REST SQL API',
  'serviceSchema.field.enable_mcp': 'Enable read-only MCP',
  'serviceSchema.field.rest_port': 'REST / MCP loopback port',
  'serviceSchema.field.rest_api_key': 'REST API key',
  'serviceSchema.field.mcp_api_key': 'Read-only MCP API key',

  // Managed service schema field descriptions (generic fallbacks)
  'serviceSchema.desc.generic.host': 'Service host address',
  'serviceSchema.desc.generic.port':
    'Service port (auto-assigned if not provided)',
  'serviceSchema.desc.generic.database': 'Default database name',
  'serviceSchema.desc.generic.username': 'Application username',
  'serviceSchema.desc.generic.password':
    'Password (auto-generated if not provided or empty)',
  'serviceSchema.desc.generic.root_password':
    'Root password (auto-generated if not provided)',
  'serviceSchema.desc.generic.auth_token':
    'Bearer JWT auth token for clients (auto-generated EdDSA JWT if not provided)',
  'serviceSchema.desc.generic.docker_image': 'Full Docker image reference',
  'serviceSchema.desc.generic.max_connections':
    'Maximum number of concurrent connections',
  'serviceSchema.desc.generic.ssl_mode':
    'SSL mode (disable, allow, prefer, require)',
  'serviceSchema.desc.generic.size_profile':
    'Managed service size and tuning profile',
  'serviceSchema.desc.generic.binlog_archive_interval':
    'Point-in-time recovery granularity: how often binary logs are shipped to S3. Smaller intervals reduce data loss on restore with more frequent uploads.',
  'serviceSchema.desc.generic.replica_set':
    'Optional single-node replica set name for transactions, change streams, and oplog-based CDC. Cannot be changed after creation.',
  'serviceSchema.desc.generic.env':
    'Extra container environment variables passed as KEY=VALUE pairs. Platform-managed variables are refused; applied by recreating the container with data preserved.',
  'serviceSchema.desc.generic.resources':
    'Optional CPU and memory limits applied to the container',

  // Managed service schema field descriptions (per-engine overrides)
  'serviceSchema.desc.postgres.host': 'PostgreSQL host address',
  'serviceSchema.desc.postgres.port':
    'PostgreSQL port (auto-assigned if not provided)',
  'serviceSchema.desc.postgres.database': 'PostgreSQL database name',
  'serviceSchema.desc.postgres.username': 'PostgreSQL username',
  'serviceSchema.desc.postgres.password':
    'PostgreSQL password (auto-generated if not provided or empty)',
  'serviceSchema.desc.postgres.docker_image':
    'Docker image to use (defaults to official PostgreSQL + WAL-G image; supports TimescaleDB and pgvector)',
  'serviceSchema.desc.postgres.env':
    'Extra container environment variables, e.g. TZ=UTC. Platform-managed variables (POSTGRES_*, PG*, AWS_*, WALG_*) are refused. Applied by recreating the container with data kept.',

  'serviceSchema.desc.mariadb.host': 'MariaDB host address',
  'serviceSchema.desc.mariadb.port':
    'MariaDB host port (auto-assigned if not provided)',
  'serviceSchema.desc.mariadb.database': 'Initial application database',
  'serviceSchema.desc.mariadb.username': 'Initial application user',
  'serviceSchema.desc.mariadb.password':
    'Application user password (minimum 8 characters, auto-generated if not provided)',
  'serviceSchema.desc.mariadb.root_password':
    'Root password used for administrative provisioning (minimum 8 characters, auto-generated if not provided)',
  'serviceSchema.desc.mariadb.docker_image':
    'Full MariaDB Docker image reference',
  'serviceSchema.desc.mariadb.env':
    'Extra container environment variables, e.g. MALLOC_ARENA_MAX=2. Platform-managed variables (MARIADB_*, MYSQL_*, TZ, AWS_*, WALG_*) are refused.',

  'serviceSchema.desc.mysql.host': 'MySQL host address',
  'serviceSchema.desc.mysql.port':
    'MySQL port (auto-assigned if not provided)',
  'serviceSchema.desc.mysql.database': 'Default MySQL database name',
  'serviceSchema.desc.mysql.username': 'Application MySQL username',
  'serviceSchema.desc.mysql.password':
    'Application user password (auto-generated if not provided)',
  'serviceSchema.desc.mysql.root_password':
    'MySQL root password (auto-generated if not provided)',
  'serviceSchema.desc.mysql.docker_image':
    'Full Docker image reference (e.g., mysql:8.4, mysql:9.7)',
  'serviceSchema.desc.mysql.env':
    'Extra environment variables passed to the container. Platform-managed variables (MYSQL_*) are refused.',

  'serviceSchema.desc.mongodb.host': 'MongoDB host address',
  'serviceSchema.desc.mongodb.port':
    'MongoDB port (auto-assigned if not provided)',
  'serviceSchema.desc.mongodb.database': 'MongoDB database name',
  'serviceSchema.desc.mongodb.username': 'MongoDB username',
  'serviceSchema.desc.mongodb.password':
    'MongoDB password (auto-generated if not provided or empty)',
  'serviceSchema.desc.mongodb.docker_image':
    'Docker image to use for MongoDB (defaults to official MongoDB + WAL-G image)',
  'serviceSchema.desc.mongodb.env':
    'Extra container environment variables, e.g. TZ=UTC. Platform-managed variables (MONGO_*, AWS_*, WALG_*) are refused.',

  'serviceSchema.desc.redis.host': 'Redis host address',
  'serviceSchema.desc.redis.port':
    'Redis port (auto-assigned if not provided)',
  'serviceSchema.desc.redis.password':
    'Redis password (minimum 8 characters, auto-generated if not provided)',
  'serviceSchema.desc.redis.docker_image':
    'Full Redis Docker image reference (defaults to official Redis + WAL-G image)',
  'serviceSchema.desc.redis.env':
    'Extra container environment variables, e.g. TZ=UTC. Platform-managed variables (REDIS*, AWS_*, WALG_*) are refused.',

  'serviceSchema.desc.valkey.host': 'Valkey host address',
  'serviceSchema.desc.valkey.port':
    'Valkey port (auto-assigned if not provided)',
  'serviceSchema.desc.valkey.password':
    'Valkey password (minimum 8 characters, auto-generated if not provided)',
  'serviceSchema.desc.valkey.docker_image':
    'Full Docker image reference (e.g., valkey/valkey:8.1)',
  'serviceSchema.desc.valkey.env':
    'Extra environment variables passed to the container. Platform-managed variables (VALKEY_*, REDIS_*) are refused.',

  'serviceSchema.desc.wodenbase.host': 'WodenBase host address',
  'serviceSchema.desc.wodenbase.port':
    'WodenBase MySQL-protocol port (defaults to 8738; auto-assigned if not provided)',
  'serviceSchema.desc.wodenbase.database': 'Default WodenBase database name',
  'serviceSchema.desc.wodenbase.username':
    'Application read/write WodenBase username',
  'serviceSchema.desc.wodenbase.password':
    'Application user password (auto-generated if not provided)',
  'serviceSchema.desc.wodenbase.root_password':
    'WodenBase root password (auto-generated if not provided)',
  'serviceSchema.desc.wodenbase.enable_rest':
    'Disabled by default. Enable on demand to expose HTTPS REST SQL (/api/v1/sql) bound only to loopback/internal port 8739 (requires managed Server TLS). Linked apps receive WODENBASE_REST_URL and WODENBASE_REST_API_KEY.',
  'serviceSchema.desc.wodenbase.enable_mcp':
    'Disabled by default. Enable on demand to expose HTTPS MCP (/mcp) bound only to loopback/internal port 8739 (requires managed Server TLS). Strictly isolated to the SELECT-only wc_ro account and never injected into linked app environments.',
  'serviceSchema.desc.wodenbase.docker_image':
    'Full Docker image reference (default: ghcr.io/web-casa/wodenbase:1.1.4)',
  'serviceSchema.desc.wodenbase.env':
    'Extra environment variables passed to the server container. Platform-managed variables (WB_ROOT_PASSWORD, WB_REST_ENCRYPT_KEY, WB_DATA_DIR, WB_PORT, WB_HOST, WB_SSL_*, WB_REQUIRE_SECURE_TRANSPORT, WB_REST_*, WB_MCP_*) are refused.',

  // Managed service schema enum display labels (submitted values remain raw)
  'serviceSchema.enum.size_profile.small':
    'Small (512 MB RAM, 0.75 vCPU, 50 max connections)',
  'serviceSchema.enum.size_profile.standard':
    'Standard (1 GB RAM, 1.5 vCPU, 100 max connections)',
  'serviceSchema.enum.size_profile.dedicated':
    'Dedicated (unbounded host RAM/CPU, 200 max connections)',
  'serviceSchema.enum.binlog_archive_interval.1m':
    'Every 1 minute (lowest RPO, most frequent uploads)',
  'serviceSchema.enum.binlog_archive_interval.5m':
    'Every 5 minutes (default)',
  'serviceSchema.enum.binlog_archive_interval.15m': 'Every 15 minutes',
  'serviceSchema.enum.binlog_archive_interval.60m':
    'Every 60 minutes (lowest churn, highest RPO)',
  'serviceSchema.enum.ssl_mode.disable': 'Disable (no SSL)',
  'serviceSchema.enum.ssl_mode.allow': 'Allow (try non-SSL first)',
  'serviceSchema.enum.ssl_mode.prefer': 'Prefer (try SSL first, default)',
  'serviceSchema.enum.ssl_mode.require': 'Require (always encrypt)',
  'serviceSchema.enum.ssl_mode.verify-ca': 'Verify CA certificate',
  'serviceSchema.enum.ssl_mode.verify-full': 'Verify CA and hostname',

  // ProviderMetadata descriptions
  'serviceProvider.description.postgres':
    'Relational database management system',
  'serviceProvider.description.mariadb':
    'Shared MariaDB server with per-project databases',
  'serviceProvider.description.mysql':
    'Popular open-source relational SQL database',
  'serviceProvider.description.mongodb': 'NoSQL document database',
  'serviceProvider.description.redis': 'In-memory data structure store',
  'serviceProvider.description.valkey':
    'High-performance open-source Redis-compatible key-value store',
  'serviceProvider.description.wodenbase':
    'MySQL-compatible relational and vector database with optional HTTPS REST SQL and read-only MCP',
  'serviceProvider.description.s3': 'S3-compatible object storage (RustFS)',
  'serviceProvider.description.minio':
    'S3-compatible object storage (deprecated, use S3/RustFS instead)',
  'serviceProvider.description.rustfs':
    'High-performance S3-compatible object storage',
  'serviceProvider.description.kv':
    'Managed key-value storage backed by Redis',
  'serviceProvider.description.blob':
    'Managed S3-compatible object storage backed by RustFS',
} as const
