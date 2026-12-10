// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodeCreateAlertRuleRequest } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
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
import { useI18n } from '@/i18n'
import {
  NODE_ALERT_COMPARATORS,
  NODE_ALERT_SEVERITIES,
  createNodeAlertRuleSchema,
  defaultRuleName,
  getNodeAlertMetricLabel,
  getNodeAlertSeverityLabel,
  toCreateRequest,
  type AlertableNodeMetric,
  type NodeAlertRuleFormValues,
} from '@/lib/node-alert-rules'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Metrics with no rule yet; the server allows one rule per metric. */
  availableMetrics: AlertableNodeMetric[]
  /** Who the rule is for, in the dialog copy: "the control plane" / "this worker". */
  subject: string
  isPending: boolean
  onSubmit: (body: NodeCreateAlertRuleRequest) => void
}

function formDefaults(metric: AlertableNodeMetric): NodeAlertRuleFormValues {
  return {
    name: defaultRuleName(metric),
    metric_name: metric,
    comparator: '>',
    threshold: metric === 'node.disk_percent' ? 85 : 90,
    severity: 'warning',
    for_minutes: 5,
  }
}

export function AddNodeAlertRuleDialog({
  open,
  onOpenChange,
  availableMetrics,
  subject,
  isPending,
  onSubmit,
}: Props) {
  const { t, locale } = useI18n()
  const firstMetric = availableMetrics[0] ?? 'node.cpu_percent'
  const resolver = useMemo(() => zodResolver(createNodeAlertRuleSchema(t)), [t])
  const form = useForm<NodeAlertRuleFormValues>({
    resolver,
    defaultValues: formDefaults(firstMetric),
  })

  // Start each opening from a fresh rule for a metric that is still free. A
  // refetch of the rules while the dialog is open changes `firstMetric`; that
  // must not wipe what the user is typing, so only `open` triggers the reset.
  const resetForm = useEffectEvent(() => {
    form.reset(formDefaults(firstMetric))
  })
  useEffect(() => {
    if (open) resetForm()
  }, [open])

  // Re-translate active client-side validation errors on live locale switch
  // while open, without resetting user edits or touching server/manual errors.
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    if (!open) return
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof NodeAlertRuleFormValues, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([key]) => key)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, open, form])

  const noMetricLeft = availableMetrics.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('nodeAlertRules.addDialog.title')}</DialogTitle>
          <DialogDescription>
            {t('nodeAlertRules.addDialog.description', { subject })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              onSubmit(toCreateRequest(values))
            )}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="metric_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('nodeAlertRules.addDialog.metricLabel')}
                  </FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      // Keep an untouched suggested name in step with the metric.
                      const current = form.getValues('name')
                      const untouched = availableMetrics.some(
                        (m) => defaultRuleName(m) === current
                      )
                      if (untouched) {
                        form.setValue(
                          'name',
                          defaultRuleName(value as AlertableNodeMetric)
                        )
                      }
                    }}
                    disabled={noMetricLeft}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableMetrics.map((metric) => (
                        <SelectItem key={metric} value={metric}>
                          {getNodeAlertMetricLabel(metric, t) ?? metric}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {noMetricLeft && (
                    <FormDescription>
                      {t('nodeAlertRules.addDialog.noMetricLeft')}
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('nodeAlertRules.addDialog.nameLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="comparator"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('nodeAlertRules.addDialog.comparatorLabel')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {NODE_ALERT_COMPARATORS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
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
                name="threshold"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('nodeAlertRules.addDialog.thresholdLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100}
                        step="any"
                        value={Number.isNaN(field.value) ? '' : field.value}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value === ''
                              ? Number.NaN
                              : Number(e.target.value)
                          )
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="for_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('nodeAlertRules.addDialog.forMinutesLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={1440}
                        step={1}
                        value={Number.isNaN(field.value) ? '' : field.value}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value === ''
                              ? Number.NaN
                              : Number(e.target.value)
                          )
                        }
                      />
                    </FormControl>
                    <FormDescription>
                      {t('nodeAlertRules.addDialog.forMinutesDescription')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="severity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('nodeAlertRules.addDialog.severityLabel')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {NODE_ALERT_SEVERITIES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {getNodeAlertSeverityLabel(s, t)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending || noMetricLeft}>
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                {t('nodeAlertRules.addDialog.submit')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
