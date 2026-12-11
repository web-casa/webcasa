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
} as const
