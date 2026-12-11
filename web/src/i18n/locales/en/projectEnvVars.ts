// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectEnvVars = {
  'projectEnvSchema.keyRequired': 'Variable name is required',
  'projectEnvSchema.keyInvalid':
    'Use letters, numbers, and underscores; the name cannot start with a number',
  'projectEnvSchema.secretValueRequired': 'A secret needs a value',
  'projectEnvSchema.duplicateKey': '{{key}} is already defined',

  'importEnvDialog.defaultTitle': 'Import environment variables',
  'importEnvDialog.defaultDescription':
    'Upload a .env file or paste its contents to import multiple variables at once.',
  'importEnvDialog.toast.noValidInFile':
    'No valid environment variables found in the file',
  'importEnvDialog.toast.noValid': 'No valid environment variables found',
  'importEnvDialog.toast.pasteRequired':
    'Please paste or upload .env file content',
  'importEnvDialog.toast.foundOne': 'Found {{count}} environment variable',
  'importEnvDialog.toast.foundOther': 'Found {{count}} environment variables',
  'importEnvDialog.toast.selectOneVariable':
    'Please select at least one variable to import',
  'importEnvDialog.toast.selectOneEnvironment':
    'Please select at least one environment',
  'importEnvDialog.uploadLabel': 'Upload .env file',
  'importEnvDialog.orPaste': 'Or paste content',
  'importEnvDialog.contentLabel': '.env file content',
  'importEnvDialog.parseContent': 'Parse content',
  'importEnvDialog.selectHeading':
    'Select variables to import ({{selected}}/{{total}})',
  'importEnvDialog.deselectAll': 'Deselect All',
  'importEnvDialog.selectAll': 'Select All',
  'importEnvDialog.alreadyExists': 'Already exists',
  'importEnvDialog.targetEnvironments': 'Target environments',
  'importEnvDialog.cancel': 'Cancel',
  'importEnvDialog.importing': 'Importing...',
  'importEnvDialog.importOne': 'Import {{count}} Variable',
  'importEnvDialog.importOther': 'Import {{count}} Variables',

  // Redeploy prompt after variable/secret changes
  'projectEnvVars.redeploy.appliesNextDeploy': 'Applies on next deploy.',
  'projectEnvVars.redeploy.uploadSourceNow':
    'Applies on next deploy. Upload the source again to apply it now.',
  'projectEnvVars.redeploy.otherSourcesRequired':
    'Applies on next deploy. It runs an uploaded archive, which this service accepts only while Other sources is on in its settings. Turn it on (or ask an administrator to), then upload the source again to apply it now.',
  'projectEnvVars.redeploy.singleEnvNow':
    'Applies on next deploy. Redeploy {{name}} to apply it now.',
  'projectEnvVars.redeploy.multiEnvNow':
    'Applies on next deploy. Redeploy {{count}} environments ({{names}}) to apply it now.',
  'projectEnvVars.redeploy.action': 'Redeploy',
  'projectEnvVars.redeploy.failedToStart':
    'Failed to start the redeploy: {{reason}}',
  'projectEnvVars.redeploy.unknownError': 'unknown error',
  'projectEnvVars.redeploy.summaryFailed':
    '{{environment}} redeploy failed: {{reason}}',
  'projectEnvVars.redeploy.summaryRedeployingOne':
    'Redeploying {{environment}}',
  'projectEnvVars.redeploy.summaryRedeployingOther':
    'Redeploying {{count}} environments',
  'projectEnvVars.redeploy.summarySkipped':
    '{{environment}} not redeployed: {{reason}}',
  'projectEnvVars.redeploy.summaryNothing': 'Nothing to redeploy',
  'projectEnvVars.redeploy.summarySeparator': '. ',
  'projectEnvVars.redeploy.skipUnknownImage': 'its image reference is unknown',
  'projectEnvVars.redeploy.skipMissingStaticBundle':
    'its static bundle is no longer stored',
  'projectEnvVars.redeploy.skipUploadedArchive':
    'it was deployed from an uploaded archive; upload it again',
  'projectEnvVars.redeploy.skipNoReusableSource':
    'it has no reusable source to rebuild from',

  // Environment variable details & page
  'projectEnvVars.details.badgeSecret': 'Secret',
  'projectEnvVars.details.badgeRegular': 'Regular',
  'projectEnvVars.details.valueLabel': 'Value',
  'projectEnvVars.details.environmentsLabel': 'Environments',
  'projectEnvVars.details.environmentsNone': 'None',

  'projectEnvVars.page.backToList': 'Environment variables',
  'projectEnvVars.page.back': 'Back',
  'projectEnvVars.page.loading': 'Loading variable…',
  'projectEnvVars.page.loadError': 'Could not load this variable.',
  'projectEnvVars.page.retry': 'Retry',
  'projectEnvVars.page.notFoundTitle': 'Variable not found',
  'projectEnvVars.page.notFoundDescription':
    'This variable may have been deleted or is not part of this service.',
  'projectEnvVars.page.backButton': 'Back to environment variables',

  // Reveal & value modal
  'projectEnvVars.reveal.failedTitle': 'Failed to reveal {{name}}',
  'projectEnvVars.reveal.secretWriteOnly': 'Secret · write-only',
  'projectEnvVars.reveal.revealing': 'Revealing…',
  'projectEnvVars.reveal.hideAria': 'Hide {{name}}',
  'projectEnvVars.reveal.revealAria': 'Reveal {{name}}',
  'projectEnvVars.reveal.hideTitle': 'Hide value',
  'projectEnvVars.reveal.revealTitle': 'Reveal value (audited)',
  'projectEnvVars.reveal.revealedAudited': 'Revealed · audited',
  'projectEnvVars.reveal.revealToViewAudited': 'Reveal to view · audited',

  'projectEnvVars.value.empty': '(empty value)',
  'projectEnvVars.value.viewFullAria': 'View full {{name}} value',
  'projectEnvVars.value.dialogDescription':
    'Full revealed value. Line breaks are preserved.',
  'projectEnvVars.value.regionAria': 'Full value',
  'projectEnvVars.value.copyLabel': 'Copy {{name}} value',

  // Secret suggestion badge
  'projectEnvVars.secretSuggestion.convertError':
    'Failed to convert {{key}} to a secret',
  'projectEnvVars.secretSuggestion.dismissError':
    'Failed to dismiss the suggestion for {{key}}',
  'projectEnvVars.secretSuggestion.dismissedTitle':
    '{{key}} will no longer be flagged',
  'projectEnvVars.secretSuggestion.dismissedDescription':
    'It is flagged again if its value changes.',
  'projectEnvVars.secretSuggestion.compactAria':
    '{{key}} looks like a credential: store as secret?',
  'projectEnvVars.secretSuggestion.compactTitle':
    'Looks like a credential: store as secret?',
  'projectEnvVars.secretSuggestion.badgeAria':
    '{{key}} looks like a credential',
  'projectEnvVars.secretSuggestion.badgeLabel': 'Store as secret?',
  'projectEnvVars.secretSuggestion.popoverBody':
    "Its value can be revealed by anyone who can edit this project's variables. As a secret it becomes write-only and is never shown again.",
  'projectEnvVars.secretSuggestion.notSecretButton': "It's not a secret",
  'projectEnvVars.secretSuggestion.storeAsSecretButton': 'Store as secret',
  'projectEnvVars.secretSuggestion.confirmTitle':
    'Convert {{key}} to a secret?',
  'projectEnvVars.secretSuggestion.confirmBody1':
    'The current value is kept, but it becomes write-only: nobody can reveal, copy or export it again. To make it a regular variable again you must delete it and create it anew.',
  'projectEnvVars.secretSuggestion.confirmBody2':
    'If the value may already have been seen, rotate it where it was issued and then update the secret with the new value.',
  'projectEnvVars.secretSuggestion.cancel': 'Cancel',
  'projectEnvVars.secretSuggestion.converting': 'Converting…',
  'projectEnvVars.secretSuggestion.convertButton': 'Convert to secret',

  // Environment variables settings page
  'projectEnvVars.title': 'Environment variables',
  'projectEnvVars.description':
    'Values and automatic credential checks across environments.',
  'projectEnvVars.envChip.deletedTitle': '{{name}} (deleted)',
  'projectEnvVars.row.revealTitle':
    'Click to reveal (recorded in the audit log)',
  'projectEnvVars.row.secretWriteOnlyTitle':
    "Write-only: a secret's value is never shown",
  'projectEnvVars.row.selectAria': 'Select {{key}}',
  'projectEnvVars.row.viewDetailsAria': 'View {{key}} details',
  'projectEnvVars.row.secretBadgeTitle': 'Sensitive value — write-only',
  'projectEnvVars.row.overridesService': 'Overrides {{service}}',
  'projectEnvVars.row.actionsAria': 'Actions for {{key}}',
  'projectEnvVars.row.edit': 'Edit',
  'projectEnvVars.row.delete': 'Delete',

  'projectEnvVars.envBadges.moreCount': '+{{count}} more',
  'projectEnvVars.envBadges.deletedCount': '{{count}} deleted',
  'projectEnvVars.envBadges.preview': 'Preview',
  'projectEnvVars.envBadges.showAllAria':
    'Show all {{count}} environments of {{key}}',
  'projectEnvVars.envBadges.linkedOne':
    '{{key}} is linked to {{count}} environment',
  'projectEnvVars.envBadges.linkedOther':
    '{{key}} is linked to {{count}} environments',
  'projectEnvVars.envBadges.alsoPreview':
    'Also applied to every preview environment, current and future, through Include in Preview Environments.',
  'projectEnvVars.envBadges.groupDeleted': 'Deleted',
  'projectEnvVars.envBadges.deletedDescription':
    'These links are not used by any deployment. They are kept so the variable comes back if the environment is restored.',

  'projectEnvVars.envPicker.filterPlaceholder': 'Filter environments',
  'projectEnvVars.envPicker.groupStable': 'Environments',
  'projectEnvVars.envPicker.groupPreview': 'Preview environments',
  'projectEnvVars.envPicker.empty': 'This project has no environments yet.',
  'projectEnvVars.envPicker.selectedCount':
    '{{selected}} of {{total}} selected',
  'projectEnvVars.envPicker.selectShown': 'Select {{count}} shown',
  'projectEnvVars.envPicker.selectAll': 'Select all',
  'projectEnvVars.envPicker.clearShown': 'Clear shown',
  'projectEnvVars.envPicker.clear': 'Clear',
  'projectEnvVars.envPicker.noMatch': 'No environment matches “{{query}}”.',

  'projectEnvVars.deleteConsequences.activeOn':
    'It is active on {{environments}}. Running deployments keep the old value until they are redeployed.',
  'projectEnvVars.deleteConsequences.default':
    'Running deployments keep the old value until they are redeployed.',

  'projectEnvVars.toast.createError': 'Failed to create environment variable',
  'projectEnvVars.toast.created': '{{key}} created',
  'projectEnvVars.toast.updateError': 'Failed to update environment variable',
  'projectEnvVars.toast.updated': '{{key}} updated',
  'projectEnvVars.toast.deleteError': 'Failed to delete environment variable',
  'projectEnvVars.toast.deleted': '{{key}} deleted',
  'projectEnvVars.toast.convertedToSecret': '{{key}} is now a secret',
  'projectEnvVars.toast.secretSuggestionDesc':
    'It is flagged in the list: store it as a secret, or dismiss the flag if it is not one.',
  'projectEnvVars.toast.importedOne':
    'Successfully imported {{count}} variable',
  'projectEnvVars.toast.importedOther':
    'Successfully imported {{count}} variables',
  'projectEnvVars.toast.importFailedOne': 'Failed to import {{count}} variable',
  'projectEnvVars.toast.importFailedOther':
    'Failed to import {{count}} variables',
  'projectEnvVars.toast.deletedCountOne':
    'Successfully deleted {{count}} variable',
  'projectEnvVars.toast.deletedCountOther':
    'Successfully deleted {{count}} variables',
  'projectEnvVars.toast.deleteFailedCountOne':
    'Failed to delete {{count}} variable',
  'projectEnvVars.toast.deleteFailedCountOther':
    'Failed to delete {{count}} variables',

  'projectEnvVars.form.multilineLabel': 'Multiline (e.g. .npmrc)',
  'projectEnvVars.form.includeInPreviewLabel':
    'Include in preview environments',
  'projectEnvVars.form.cancel': 'Cancel',

  'projectEnvVars.edit.title': 'Edit Environment Variable: {{key}}',
  'projectEnvVars.edit.keepCurrentPlaceholder':
    'Leave blank to keep current value',
  'projectEnvVars.edit.secretHelp':
    'Stored secret values cannot be revealed. Enter a replacement value to rotate it, or leave this blank to keep it.',
  'projectEnvVars.edit.envChoicesUnavailable':
    'Environment choices are unavailable. Saving keeps the current assignments.',
  'projectEnvVars.edit.deletedLinksOne':
    'Also linked to a deleted environment ({{names}}). Those links are kept unchanged so the variable comes back if the environment is restored; no deployment uses them.',
  'projectEnvVars.edit.deletedLinksOther':
    'Also linked to {{count}} deleted environments ({{names}}). Those links are kept unchanged so the variable comes back if the environment is restored; no deployment uses them.',
  'projectEnvVars.edit.includeInPreviewDesc':
    'Automatically add this variable to preview environments',
  'projectEnvVars.edit.convertToSecretLabel': 'Convert to secret',
  'projectEnvVars.edit.convertToSecretActiveDesc':
    'On save, {{key}} becomes write-only. To make it a regular variable again you must delete it and create it anew.',
  'projectEnvVars.edit.convertToSecretDesc':
    'Make this value write-only. Converting back requires deleting and recreating the variable.',
  'projectEnvVars.edit.save': 'Save',

  'projectEnvVars.integration.fromPrefix': 'from',
  'projectEnvVars.integration.manageAria': 'Manage {{service}}',

  'projectEnvVars.add.fillAllFields': 'Please fill in all fields',
  'projectEnvVars.add.selectOneEnv': 'Please select at least one environment',
  'projectEnvVars.add.title': 'Add environment variable',
  'projectEnvVars.add.description':
    'Add a new environment variable to your service.',
  'projectEnvVars.add.nameLabel': 'Name',
  'projectEnvVars.add.multilinePlaceholder': 'Enter multiline value',
  'projectEnvVars.add.valuePlaceholder': 'Enter value',
  'projectEnvVars.add.optionalWithPreview':
    '(Optional when including in preview)',
  'projectEnvVars.add.includeInPreviewDesc':
    'Also apply this variable to current and future preview environments. Leave off to limit it to the selected environments.',
  'projectEnvVars.add.summaryNoEnvs': 'No existing environments selected.',
  'projectEnvVars.add.summarySelectedEnvs':
    'Selected existing environments: {{names}}.',
  'projectEnvVars.add.summaryPreviewIncluded':
    'Current and future preview environments are also included.',
  'projectEnvVars.add.summaryPreviewExcluded':
    'Other and future preview environments are excluded.',
  'projectEnvVars.add.secretDesc':
    'Stored secret values cannot be viewed after saving. This classification cannot be reverted; the value can still be rotated.',
  'projectEnvVars.add.submit': 'Save variable',
  'projectEnvVars.add.disabledReason':
    'Environment choices are unavailable. Retry environments before adding variables.',
  'projectEnvVars.import.disabledReason':
    'Environment choices are unavailable. Retry environments before importing variables.',

  'projectEnvVars.discovered.notConfigured': 'Not configured',
  'projectEnvVars.discovered.valueMissingLabel': 'Value missing',
  'projectEnvVars.discovered.valueMissingDetail':
    'Declared in your repository but not configured in Web.Casa.',
  'projectEnvVars.discovered.notAddedSrOnly': 'Not added',

  'projectEnvVars.loadError':
    'Could not load environment variables for {{project}}.',
  'projectEnvVars.retryVariables': 'Retry variables',
  'projectEnvVars.hideAllValues': 'Hide all values',
  'projectEnvVars.showAllValues': 'Show all values',
  'projectEnvVars.addButtonTitle': 'Add a variable (N)',
  'projectEnvVars.addButton': 'Add variable',
  'projectEnvVars.envMenuAria': 'Import or edit as .env',
  'projectEnvVars.importMenuTitle': 'Import .env',
  'projectEnvVars.importMenuDesc':
    'Add new variables from a file or pasted text. Existing ones are left alone.',
  'projectEnvVars.rawEditorMenuTitle': 'Edit as .env',
  'projectEnvVars.rawEditorMenuDesc':
    'View, copy or edit one environment as text. Removing a line removes the variable.',

  'projectEnvVars.filter.hideTitle': 'Hide filters',
  'projectEnvVars.filter.showTitle': 'Show filters',
  'projectEnvVars.filter.buttonSrOnly': 'Filters',
  'projectEnvVars.filter.environmentLabel': 'Environment',
  'projectEnvVars.filter.selectEnvironmentPlaceholder': 'Select environment',
  'projectEnvVars.filter.allEnvironments': 'All environments',
  'projectEnvVars.filter.selectedEnvironmentFallback': 'Selected environment',
  'projectEnvVars.filter.searchAria': 'Filter environment variables by name',
  'projectEnvVars.filter.searchPlaceholder': 'Filter by variable name…',
  'projectEnvVars.filter.checksLabel': 'Checks',
  'projectEnvVars.filter.allChecks': 'All checks',

  'projectEnvVars.checksLoadErrorBanner':
    'Check results could not be loaded, so variables cannot be filtered by check right now.',
  'projectEnvVars.environmentsLoadError':
    'Could not load environments for {{project}}. You can still view, edit values, and delete saved variables. Retry to add variables or change environments.',
  'projectEnvVars.environmentsExplicitOnlySuffix':
    'Showing explicit bindings only; preview inheritance is unavailable.',
  'projectEnvVars.retryEnvironments': 'Retry environments',
  'projectEnvVars.resolvedLoadError':
    'Could not load service variables for this environment.',
  'projectEnvVars.retryResolved': 'Retry service variables',
  'projectEnvVars.loadingServiceVariables': 'Loading service variables…',

  'projectEnvVars.emptyTitle': 'No environment variables',
  'projectEnvVars.emptyDescription':
    'Add environment variables to configure your service across different environments.',
  'projectEnvVars.importEnvFileButton': 'Import .env File',

  'projectEnvVars.bulk.selectedCount': '{{count}} selected',
  'projectEnvVars.bulk.deleteSelected': 'Delete {{count}} selected',
  'projectEnvVars.bulk.deleteConsequences':
    'Removed from every environment they apply to. Running deployments keep the old values until they are redeployed.',
  'projectEnvVars.bulk.noEnvironments': 'no environments',

  'projectEnvVars.table.deselectAllAria': 'Deselect all environment variables',
  'projectEnvVars.table.selectAllAria': 'Select all environment variables',
  'projectEnvVars.table.colVariable': 'Variable',
  'projectEnvVars.table.colActions': 'Actions',
  'projectEnvVars.table.noMatchFilters': 'No variables match these filters.',
  'projectEnvVars.table.noMatchEnvSearch':
    'No variables match this environment and search.',
  'projectEnvVars.table.clearFilters': 'Clear filters',

  'projectEnvVars.checks.unavailableLabel': 'Checks unavailable',
  'projectEnvVars.checks.unavailableDetail':
    'Could not load check results. Open variable details to retry.',
  'projectEnvVars.checks.loadingLabel': 'Loading checks',
  'projectEnvVars.checks.loadingDetail': 'Loading configured checks.',

  'projectEnvVars.compare.sectionAria': 'Compare environment variables',
  'projectEnvVars.compare.heading': 'Compare environments',
  'projectEnvVars.compare.description':
    'Keys present in one environment but missing from the other. Preview inheritance is included.',
  'projectEnvVars.compare.firstEnvAria': 'First comparison environment',
  'projectEnvVars.compare.secondEnvAria': 'Second comparison environment',
  'projectEnvVars.compare.missingCount': '{{count}} missing',
  'projectEnvVars.compare.noneMissing': 'No keys missing relative to {{other}}',

  // Raw .env editor
  'projectRawEnv.parse.expectedKeyValue': 'Expected KEY=value',
  'projectRawEnv.parse.invalidKey': '"{{key}}" is not a valid variable name',
  'projectRawEnv.parse.missingKey': 'Variable name is missing before "="',
  'projectRawEnv.parse.unclosedDoubleQuote':
    'Value of {{key}} opens a " that is never closed',
  'projectRawEnv.parse.trailingAfterDoubleQuote':
    'Unexpected text after the closing " of {{key}}',
  'projectRawEnv.parse.unclosedSingleQuote':
    "Value of {{key}} opens a ' that is never closed",
  'projectRawEnv.parse.trailingAfterSingleQuote':
    "Unexpected text after the closing ' of {{key}}",
  'projectRawEnv.parse.duplicateKey': '{{key}} is already set on line {{line}}',
  'projectRawEnv.plan.blockedEmptySecret':
    '{{key}} is a secret and cannot be set to an empty value. Remove the line to keep its current value.',
  'projectRawEnv.plan.everyPreviewEnvironment': 'every preview environment',
  'projectRawEnv.plan.previewEnvironments': 'preview environments',
  'projectRawEnv.plan.blockedNotLoaded':
    '{{key}} was not loaded into this editor, so it is left unchanged.',
  'projectRawEnv.plan.blockedInheritedPreview':
    '{{key}} is inherited by every preview environment. Turn off preview inheritance for it in the table to remove it.',
  'projectRawEnv.plan.blockedLastEnvWithPreview':
    '{{key}} is only set here and is also passed to preview environments. Turn off preview inheritance for it in the table to remove it.',
  'projectRawEnv.summarizeKeysMore': '{{keys}} and {{count}} more',
  'projectRawEnv.apply.notRemovedEarlierFailed':
    'Not removed because an earlier change failed',

  'projectRawEnv.changeLabel.create': 'Add',
  'projectRawEnv.changeLabel.update': 'Change',
  'projectRawEnv.changeLabel.delete': 'Delete',
  'projectRawEnv.changeLabel.unbind': 'Remove from {{environment}}',
  'projectRawEnv.changeLabel.blocked': 'Not applied',
  'projectRawEnv.changeNote.replacesSecret': 'Replaces the write-only secret.',
  'projectRawEnv.changeNote.alsoAffects': 'Also changes {{environments}}.',
  'projectRawEnv.changeNote.deleteOnlyHere':
    'Only bound to this environment, so it is deleted.',
  'projectRawEnv.error.requestFailed': 'Request failed',
  'projectRawEnv.error.requestFailedLower': 'request failed',
  'projectRawEnv.appliedOne': 'Applied {{count}} change to {{environment}}',
  'projectRawEnv.appliedOther': 'Applied {{count}} changes to {{environment}}',
  'projectRawEnv.failedOne': '{{count}} change could not be applied',
  'projectRawEnv.failedOther': '{{count}} changes could not be applied',
  'projectRawEnv.title': 'Edit as .env',
  'projectRawEnv.descriptionPrefix': 'Every variable of one environment as ',
  'projectRawEnv.descriptionSuffix':
    ' lines. Copy it, or edit and review the changes before they are saved. Opening it reveals each value, and every reveal is recorded in the audit log.',
  'projectRawEnv.environmentLabel': 'Environment',
  'projectRawEnv.thisEnvironment': 'this environment',
  'projectRawEnv.reviewSummaryOne':
    '{{count}} change to {{environment}}. Running deployments keep their current values until they are redeployed.',
  'projectRawEnv.reviewSummaryOther':
    '{{count}} changes to {{environment}}. Running deployments keep their current values until they are redeployed.',
  'projectRawEnv.forbiddenTitle':
    "Your role can't read the values of {{environment}}",
  'projectRawEnv.forbiddenPrefix':
    'You can see which variables exist, but showing them as text needs the ',
  'projectRawEnv.forbiddenOr': ' or ',
  'projectRawEnv.forbiddenSuffix':
    ' permission on this project. Ask a project or instance admin to change your role. Nothing was revealed or changed.',
  'projectRawEnv.loadError':
    'Could not load the values of {{environment}}: {{reason}}. Nothing was changed.',
  'projectRawEnv.retry': 'Retry',
  'projectRawEnv.loadingAria': 'Loading values',
  'projectRawEnv.textareaAria': 'Environment variables for {{environment}}',
  'projectRawEnv.errorLine': 'Line {{line}}: {{message}}',
  'projectRawEnv.moreProblems': '{{count}} more problems',
  'projectRawEnv.secretsNoticePrefixOne':
    '{{count}} write-only secret is not shown and stays unchanged: ',
  'projectRawEnv.secretsNoticePrefixOther':
    '{{count}} write-only secrets are not shown and stay unchanged: ',
  'projectRawEnv.secretsNoticeSuffix':
    ". Add a line with a secret's name to replace its value.",
  'projectRawEnv.footerNote':
    'Variables provided by linked services are not included. A new line is added to {{environment}} only; changing a value that is shared with other environments changes it there too, and the review step says where.',
  'projectRawEnv.copyAsEnv': 'Copy as .env',
  'projectRawEnv.backToEditor': 'Back to editor',
  'projectRawEnv.applyOne': 'Apply {{count}} change',
  'projectRawEnv.applyOther': 'Apply {{count}} changes',
  'projectRawEnv.close': 'Close',
  'projectRawEnv.cancel': 'Cancel',
  'projectRawEnv.noChanges': 'No changes',
  'projectRawEnv.reviewOne': 'Review {{count}} change',
  'projectRawEnv.reviewOther': 'Review {{count}} changes',
  'projectRawEnv.removalDeletedPrefix':
    'Deleted, as {{environment}} is their only environment: ',
  'projectRawEnv.removalUnboundPrefix':
    'Removed from {{environment}} only; other environments keep them: ',
  'projectRawEnv.removalPeriod': '.',
  'projectRawEnv.removalRunningNote':
    'Running deployments keep their values until they are redeployed.',

  // Credential details (checks + activity history)
  'projectCredDetails.status.healthy': 'Healthy',
  'projectCredDetails.status.warning': 'Warning',
  'projectCredDetails.status.error': 'Failed',
  'projectCredDetails.status.unknown': 'Unknown',
  'projectCredDetails.status.pending': 'Pending',
  'projectCredDetails.status.paused': 'Paused',
  'projectCredDetails.findingsCountOne': '{{count}} finding',
  'projectCredDetails.findingsCountOther': '{{count}} findings',
  'projectCredDetails.viewFindings': 'View findings ({{count}})',
  'projectCredDetails.configureChecks': 'Configure checks',
  'projectCredDetails.sectionAria': '{{noun}} details',
  'projectCredDetails.descriptionEnvVar':
    'Credential health and variable activity.',
  'projectCredDetails.descriptionSecret':
    'Credential health and secret activity.',
  'projectCredDetails.checkHealthLabel': 'Check health',
  'projectCredDetails.unavailable': 'Unavailable',
  'projectCredDetails.loading': 'Loading…',
  'projectCredDetails.needsAttentionOne': '{{count}} check needs attention',
  'projectCredDetails.needsAttentionOther': '{{count}} checks need attention',
  'projectCredDetails.healthySummary': '{{healthy}} of {{total}} healthy',
  'projectCredDetails.noChecksConfigured': 'No checks configured',
  'projectCredDetails.createdLabel': 'Created',
  'projectCredDetails.tabsAria': '{{noun}} views',
  'projectCredDetails.tabChecks': 'Checks',
  'projectCredDetails.tabHistory': 'History',
  'projectCredDetails.checksHeading': 'Verification checks',
  'projectCredDetails.checksDescription':
    'Checks needing attention appear first. Recognized credentials and certificates are checked daily.',
  'projectCredDetails.checksLoadError': 'Could not load checks.',
  'projectCredDetails.retry': 'Retry',
  'projectCredDetails.checksEmptyDescription':
    'Automatic detection runs after creation and rotation, and adds an expiry check for certificates. Custom or self-hosted credentials need an endpoint.',
  'projectCredDetails.checksTableAria': 'Verification checks',
  'projectCredDetails.colCheck': 'Check',
  'projectCredDetails.colStatus': 'Status',
  'projectCredDetails.colSchedule': 'Schedule',
  'projectCredDetails.colLastVerified': 'Last verified',
  'projectCredDetails.colNextRun': 'Next run',
  'projectCredDetails.scheduleDaily': 'Daily',
  'projectCredDetails.scheduleEveryHours': 'Every {{hours}} hours',
  'projectCredDetails.notRunYet': 'Not run yet',
  'projectCredDetails.checksPaginationAria': 'Checks pagination',
  'projectCredDetails.historyHeading': 'Activity history',
  'projectCredDetails.historyDescription':
    'Verification runs and changes, newest first. Secret values are never recorded.',
  'projectCredDetails.timesInZone': 'Times in {{timeZone}}',
  'projectCredDetails.loadingHistory': 'Loading history…',
  'projectCredDetails.historyLoadError': 'Could not load history.',
  'projectCredDetails.historyEmptyTitle': 'No activity on this page',
  'projectCredDetails.historyEmptyDescriptionEnvVar':
    'Verification runs and variable changes appear here as they happen.',
  'projectCredDetails.historyEmptyDescriptionSecret':
    'Verification runs and secret changes appear here as they happen.',
  'projectCredDetails.historyTableAria': '{{noun}} activity',
  'projectCredDetails.colTime': 'Time',
  'projectCredDetails.colEvent': 'Event',
  'projectCredDetails.colResult': 'Result',
  'projectCredDetails.notApplicable': 'Not applicable',
  'projectCredDetails.historyPaginationAria': 'History pagination',
  'projectCredDetails.eventsCountOne': '{{count}} event',
  'projectCredDetails.eventsCountOther': '{{count}} events',

  // Provided environment variables (platform + database)
  'projectProvidedEnv.source.errorTracking.label': 'Error tracking',
  'projectProvidedEnv.source.errorTracking.description':
    'Sentry-compatible project and release metadata',
  'projectProvidedEnv.source.openTelemetry.label': 'OpenTelemetry',
  'projectProvidedEnv.source.openTelemetry.description':
    'Trace export and service metadata',
  'projectProvidedEnv.source.temps.label': 'Web.Casa platform',
  'projectProvidedEnv.source.temps.description':
    'Deployment APIs and scheduled request authentication',
  'projectProvidedEnv.hideAria': 'Hide environment variables provided by Web.Casa',
  'projectProvidedEnv.showAria': 'Show environment variables provided by Web.Casa',
  'projectProvidedEnv.title': 'Provided by Web.Casa',
  'projectProvidedEnv.countOne': '{{count}} variable',
  'projectProvidedEnv.countOther': '{{count}} variables',
  'projectProvidedEnv.subtitle':
    'Platform and selected database variables are injected automatically. You only need to add app-owned configuration.',
  'projectProvidedEnv.platformLoadError':
    'Platform variable catalog could not be loaded.',
  'projectProvidedEnv.loadingPlatform': 'Loading platform variables',
  'projectProvidedEnv.databasesTitle': 'Selected databases',
  'projectProvidedEnv.databasesDescription':
    'Connection variable names update with your database selection.',
  'projectProvidedEnv.noDatabases':
    'Select a database to include its connection variables here.',
  'projectProvidedEnv.databaseLoadError': 'Variable names could not be loaded.',
  'projectProvidedEnv.loadingDatabase': 'Loading database variables',
  'projectProvidedEnv.secretValueAria': 'Secret value',
  'projectProvidedEnv.warning.overridable':
    'is provided by {{provider}}. Your value takes precedence.',
  'projectProvidedEnv.warning.nonOverridable':
    'is provided by {{provider}}. Web.Casa will override this value; remove it or use another key.',
} as const
