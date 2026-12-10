// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { RouteUserWithRoles } from '@/api/client'
import { updateUserMutation } from '@/api/client/@tanstack/react-query.gen'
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
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

function createFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(2, t('teamUsers.editDialog.validation.nameMin')),
    email: z.string().email(t('teamUsers.editDialog.validation.invalidEmail')),
  })
}

type FormValues = z.infer<ReturnType<typeof createFormSchema>>

interface UserEditDialogProps {
  user: {
    id: number
    name: string
    email: string
  }
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (user: RouteUserWithRoles) => void
}

export function UserEditDialog({
  user,
  open,
  onOpenChange,
  onEdit,
}: UserEditDialogProps) {
  const { t, locale } = useI18n()
  const resolver = useMemo(() => zodResolver(createFormSchema(t)), [t])

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      name: user.name,
      email: user.email,
    },
  })

  // Re-translate active client-side validation errors on live locale switch
  // without resetting user edits or touching server/manual errors.
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    if (!open) return
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof FormValues, { type?: string } | undefined]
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

  const { mutate: updateUser, isPending } = useMutation({
    ...updateUserMutation(),
    meta: {
      errorTitle: t('teamUsers.editDialog.toast.updateFailed'),
    },
    onSuccess: (data) => {
      toast.success(t('teamUsers.editDialog.toast.updated'))
      onEdit(data)
      onOpenChange(false)
    },
  })

  function onSubmit(data: FormValues) {
    updateUser({
      path: {
        user_id: user.id,
      },
      // The API names the field `username`, as on create.
      body: { email: data.email, username: data.name },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('teamUsers.editDialog.title')}</DialogTitle>
          <DialogDescription>
            {t('teamUsers.editDialog.description')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('teamUsers.editDialog.nameLabel')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('teamUsers.editDialog.emailLabel')}</FormLabel>
                  <FormControl>
                    <Input {...field} type="email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                onClick={() => onOpenChange(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
