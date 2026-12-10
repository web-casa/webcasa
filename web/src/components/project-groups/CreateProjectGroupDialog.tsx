// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createProjectGroupMutation } from '@/api/client/@tanstack/react-query.gen'
import { useI18n, type TranslateFn } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { getTerms, groupHref } from '@/lib/terminology'
import { ServicePicker, type PickedService } from './ServicePicker'
import { useOpenSession } from './useOpenSession'
import { useInvalidateGroups } from './useProjectGroups'

interface CreateProjectGroupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Services to pre-select, e.g. when grouping from a service page. */
  initialServices?: PickedService[]
}

const NO_SERVICES: PickedService[] = []

/**
 * Creates a project (group) and places the chosen services in it, then
 * opens its overview so the user sees what grouping gave them.
 */
export function CreateProjectGroupDialog({
  open,
  onOpenChange,
  initialServices = NO_SERVICES,
}: CreateProjectGroupDialogProps) {
  // Each opening remounts the form, so it starts empty (or pre-selected).
  const session = useOpenSession(open)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <CreateProjectGroupForm
          key={session}
          open={open}
          onOpenChange={onOpenChange}
          initialServices={initialServices}
        />
      </DialogContent>
    </Dialog>
  )
}

function createGroupSchema(t: TranslateFn) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t('projectGroups.create.validation.nameRequired')),
    description: z.string(),
  })
}

type CreateGroupValues = z.infer<ReturnType<typeof createGroupSchema>>

function CreateProjectGroupForm({
  open,
  onOpenChange,
  initialServices,
}: CreateProjectGroupDialogProps & { initialServices: PickedService[] }) {
  const { locale, t, tPlural } = useI18n()
  const terms = getTerms(t)
  const navigate = useNavigate()
  const invalidate = useInvalidateGroups()
  // The service choice is a selection, not a text field: it stays outside
  // the form values.
  const [selected, setSelected] = useState<PickedService[]>(initialServices)

  const resolver = useMemo(() => zodResolver(createGroupSchema(t)), [t])

  const form = useForm<CreateGroupValues>({
    resolver,
    defaultValues: { name: '', description: '' },
  })

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof CreateGroupValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof CreateGroupValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  const [submitError, setSubmitError] = useState<unknown>(null)
  const create = useMutation({ ...createProjectGroupMutation() })

  const submit = async (values: CreateGroupValues) => {
    setSubmitError(null)
    try {
      const group = await create.mutateAsync({
        body: {
          name: values.name,
          description: values.description.trim() || null,
          project_ids: selected.map((s) => s.id),
        },
        // What the picker told the user: a service of another project
        // moves to the new one.
        query: selected.some((s) => s.moves) ? { move: true } : undefined,
      })
      await invalidate()
      toast.success(
        t('projectGroups.create.toastCreated', { name: group.name })
      )
      onOpenChange(false)
      navigate(groupHref(group.slug))
    } catch (err) {
      setSubmitError(err)
    }
  }

  const rootErrorMessage =
    submitError !== null
      ? getErrorMessage(submitError, t('projectGroups.create.errorFallback'), t)
      : form.formState.errors.root?.message

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
        className="space-y-4"
      >
        <DialogHeader>
          <DialogTitle>{t('projectGroups.create.title')}</DialogTitle>
          <DialogDescription>
            {t('projectGroups.create.description')}
          </DialogDescription>
        </DialogHeader>

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-name">
                {t('projectGroups.create.nameLabel')}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  id="group-name"
                  placeholder={t('projectGroups.create.namePlaceholder')}
                  autoFocus
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-description">
                {t('projectGroups.create.descriptionLabel')}{' '}
                <span className="text-muted-foreground">
                  ({t('common.optional')})
                </span>
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  id="group-description"
                  rows={2}
                  placeholder={t('projectGroups.create.descriptionPlaceholder')}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-2">
          <Label>{terms.service.plural}</Label>
          <ServicePicker
            enabled={open}
            selected={selected}
            onChange={setSelected}
            emptyMessage={t('projectGroups.create.emptyServices')}
          />
        </div>

        {rootErrorMessage && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {rootErrorMessage}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending
              ? t('projectGroups.create.creating')
              : selected.length > 0
                ? tPlural(
                    selected.length,
                    'projectGroups.create.submitWithServices.one',
                    'projectGroups.create.submitWithServices.other'
                  )
                : t('projectGroups.create.submit')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}
