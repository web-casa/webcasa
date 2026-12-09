// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Button, Callout, Status, useUrlState } from '@temps-sdk/ds'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@temps-sdk/ui'
import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ProjectSelect } from '@/components/project/ProjectSelect'
import { SandboxSelect } from '@/components/sandboxes/SandboxSelect'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  DNS_PARAMS,
  DNS_TEST_RECORD_TYPES,
  createTestResolutionSchema,
  nodeDnsHealth,
  outcomeLabel,
  outcomeMeaning,
  outcomeTone,
  testDnsResolution,
  testValuesFromUrl,
  type DnsParam,
  type DnsResolveResponse,
  type DnsResolverEntry,
  type TestResolutionValues,
} from '@/lib/dns-observability'

function ResolveResult({
  result,
  sandboxId,
}: {
  result: DnsResolveResponse
  sandboxId: string | null
}) {
  const { t } = useI18n()
  return (
    <section
      aria-label={t('settingsDns.test.resultAria')}
      aria-live="polite"
      className="space-y-3 rounded-md border p-4"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Status
          tone={outcomeTone(result.outcome)}
          label={outcomeMeaning(result.outcome, result.record_type, t)}
        />
        <span className="font-mono text-xs text-muted-foreground">
          {result.rcode || outcomeLabel(result.outcome)}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {result.latency_ms.toFixed(1)} ms
          {result.authoritative
            ? t('settingsDns.test.answeredInternalZone')
            : ''}
          {result.asked_as
            ? t('settingsDns.test.askedAs', { caller: result.asked_as })
            : ''}
        </span>
      </div>
      {result.answers.length > 0 ? (
        <div className="@container rounded-md border">
          <Table aria-label={t('settingsDns.test.answersAria')}>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settingsDns.test.colName')}</TableHead>
                <TableHead className="w-0">
                  {t('settingsDns.test.colType')}
                </TableHead>
                <TableHead>{t('settingsDns.test.colAnswer')}</TableHead>
                <TableHead className="hidden w-0 @md:table-cell">
                  {t('settingsDns.test.colTtl')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.answers.map((answer, index) => (
                <TableRow key={`${answer.name}-${answer.record_type}-${index}`}>
                  <TableCell className="font-mono text-xs [overflow-wrap:anywhere]">
                    {answer.name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {answer.record_type}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold [overflow-wrap:anywhere]">
                    {answer.data}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground tabular-nums @md:table-cell">
                    {answer.ttl}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {t('settingsDns.test.noRecords', {
            recordType: result.record_type,
            name: result.name,
          })}
        </p>
      )}
      {result.note ? <Callout tone="info">{result.note}</Callout> : null}
      <InternalAccessResult result={result} sandboxId={sandboxId} />
    </section>
  )
}

/**
 * A name that resolves is half a working call: another project's internal
 * address answers 403 unless that project allows the caller (ADR 101), and
 * a sandbox's call unless the project allows that sandbox (ADR 105).
 */
function InternalAccessResult({
  result,
  sandboxId,
}: {
  result: DnsResolveResponse
  sandboxId: string | null
}) {
  const { t } = useI18n()
  const access = result.internal_access
  if (!access) return null

  const owner = `${access.target_project_name} (${access.target_environment_name})`
  let diagnostic: {
    tone: 'success' | 'warning' | 'error'
    title: string
    detail: string
    setupPath: string | null
  } | null = null

  if (sandboxId) {
    diagnostic =
      access.reach === 'granted'
        ? {
            tone: 'success',
            title: t('settingsDns.test.accessAllowedTitle'),
            detail: t('settingsDns.test.accessAllowedSandboxDetail', {
              owner,
              sandboxId,
            }),
            setupPath: null,
          }
        : {
            tone: 'error',
            title: t('settingsDns.test.accessRefusedTitle'),
            detail: t('settingsDns.test.accessRefusedSandboxDetail', {
              sandboxId,
              targetProject: access.target_project_name,
            }),
            setupPath: access.setup_path,
          }
  } else {
    const caller = t('settingsDns.test.selectedProject')
    if (access.reach === 'granted') {
      diagnostic = {
        tone: 'success',
        title: t('settingsDns.test.accessAllowedTitle'),
        detail: t('settingsDns.test.accessAllowedProjectDetail', {
          owner,
          caller,
        }),
        setupPath: null,
      }
    } else if (access.reach === 'some_environments') {
      diagnostic = {
        tone: 'warning',
        title: t('settingsDns.test.accessSomeEnvsTitle'),
        detail: t('settingsDns.test.accessSomeEnvsDetail', { owner, caller }),
        setupPath: access.setup_path,
      }
    } else if (access.reach !== 'same_project') {
      diagnostic = {
        tone: 'error',
        title: t('settingsDns.test.accessRefusedTitle'),
        detail: t('settingsDns.test.accessRefusedProjectDetail', {
          owner,
          caller,
          targetProject: access.target_project_name,
        }),
        setupPath: access.setup_path,
      }
    }
  }

  if (!diagnostic) return null
  return (
    <Callout tone={diagnostic.tone} title={diagnostic.title}>
      <p>{diagnostic.detail}</p>
      {diagnostic.setupPath ? (
        <Link
          to={diagnostic.setupPath}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {t('settingsDns.test.openInternalAccess', {
            project: access.target_project_name,
          })}
        </Link>
      ) : null}
    </Callout>
  )
}

/** The option label for a node, saying when it cannot answer. */
function nodeOptionLabel(resolver: DnsResolverEntry, t: TranslateFn): string {
  const health = nodeDnsHealth(resolver, true, t)
  if (health.note)
    return t('settingsDns.test.nodeOptionWithStatus', {
      node: resolver.node_name,
      status: health.label.toLowerCase(),
    })
  if (health.lookups.tone === 'error')
    return t('settingsDns.test.nodeOptionLookupsDown', {
      node: resolver.node_name,
    })
  return resolver.node_name
}

/**
 * Every field is a flex column: a select's hidden native `<select>` would
 * take a `space-y` margin, and a block label sits on a taller line box,
 * either of which puts one label out of line with its neighbours.
 */
const FIELD_ITEM = 'flex flex-col gap-2 space-y-0'

/**
 * Ask one node's resolver a name, optionally as a project's container
 * would. The fields come from the URL, so a record's Test link opens this
 * prefilled, and a lookup that ran is a link that runs it again.
 */
export function DnsTestResolution({
  resolvers,
}: {
  resolvers: DnsResolverEntry[]
}) {
  const { t, locale } = useI18n()
  const resolver = useMemo(
    () => zodResolver(createTestResolutionSchema(t)),
    [t]
  )
  const { get, patch } = useUrlState<DnsParam>()
  const fromUrl = testValuesFromUrl(get, resolvers)
  const urlKey = JSON.stringify(fromUrl)
  const form = useForm<TestResolutionValues>({
    resolver,
    defaultValues: fromUrl,
  })
  // Back/forward, or another tab's Test link, changes the URL under us.
  const prevUrlKeyRef = useRef(urlKey)
  useEffect(() => {
    if (prevUrlKeyRef.current !== urlKey) {
      prevUrlKeyRef.current = urlKey
      form.reset(JSON.parse(urlKey) as TestResolutionValues)
    }
  }, [urlKey, form])
  // Re-translate active client-side validation messages on live locale switch
  // without clearing inputs or calling form.reset().
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const fieldsToRevalidate = (
      Object.entries(form.formState.errors) as Array<
        [keyof TestResolutionValues, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([name]) => name)
    if (fieldsToRevalidate.length > 0) {
      void form.trigger(fieldsToRevalidate)
    }
  }, [locale, form])
  const resolve = useMutation({
    mutationFn: (values: TestResolutionValues) =>
      testDnsResolution({
        node_id: values.node_id,
        name: values.name,
        record_type: values.record_type,
        project_id: values.project_id ?? undefined,
        sandbox_id: values.sandbox_id ?? undefined,
      }),
  })
  const onSubmit = (values: TestResolutionValues) => {
    patch({
      [DNS_PARAMS.testName]: values.name.trim(),
      [DNS_PARAMS.testType]:
        values.record_type === 'A' ? undefined : values.record_type,
      [DNS_PARAMS.testNode]: values.node_id,
      [DNS_PARAMS.testProject]: values.project_id ?? undefined,
      [DNS_PARAMS.testSandbox]: values.sandbox_id ?? undefined,
    })
    resolve.mutate(values)
  }

  return (
    <div className="space-y-4">
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className={FIELD_ITEM}>
                <FormLabel>{t('settingsDns.test.fieldName')}</FormLabel>
                <FormControl>
                  <Input
                    placeholder="production.shop.temps.local"
                    autoComplete="off"
                    spellCheck={false}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="record_type"
            render={({ field }) => (
              <FormItem className={FIELD_ITEM}>
                <FormLabel>{t('settingsDns.test.fieldType')}</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DNS_TEST_RECORD_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="node_id"
            render={({ field }) => (
              <FormItem className={FIELD_ITEM}>
                <FormLabel>{t('settingsDns.test.fieldFromNode')}</FormLabel>
                <Select
                  value={String(field.value)}
                  onValueChange={(value) => field.onChange(Number(value))}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {resolvers.map((resolverEntry) => (
                      <SelectItem
                        key={resolverEntry.node_id}
                        value={String(resolverEntry.node_id)}
                      >
                        {nodeOptionLabel(resolverEntry, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="project_id"
            render={({ field }) => (
              <FormItem className={FIELD_ITEM}>
                <FormLabel>{t('settingsDns.test.fieldAsProject')}</FormLabel>
                <ProjectSelect
                  ariaLabel={t('settingsDns.test.fieldAsProject')}
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next)
                    // A test is asked as a project or a sandbox, not both.
                    if (next !== null) form.setValue('sandbox_id', null)
                  }}
                  allowAll
                  allLabel={t('settingsDns.test.projectAny')}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="sandbox_id"
            render={({ field }) => (
              <FormItem className={FIELD_ITEM}>
                <FormLabel>{t('settingsDns.test.fieldAsSandbox')}</FormLabel>
                <SandboxSelect
                  ariaLabel={t('settingsDns.test.fieldAsSandbox')}
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next)
                    if (next !== null) form.setValue('project_id', null)
                  }}
                  noneLabel={t('settingsDns.test.sandboxNone')}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            busy={resolve.isPending}
            busyLabel={t('settingsDns.test.resolving')}
          >
            <Search className="size-4" aria-hidden />
            {t('settingsDns.test.resolve')}
          </Button>
        </form>
      </Form>
      {resolve.isError ? (
        <Callout tone="error" title={t('settingsDns.test.errorTitle')}>
          {problemDetail(resolve.error, t('settingsDns.test.errorFallback'))}
        </Callout>
      ) : null}
      {resolve.data ? (
        <ResolveResult
          result={resolve.data}
          sandboxId={resolve.variables?.sandbox_id ?? null}
        />
      ) : null}
    </div>
  )
}
