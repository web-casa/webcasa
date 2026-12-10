// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Link } from 'react-router'
import { Database } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ServiceLogo } from '@/components/ui/service-logo'
import { useI18n, type TranslationKey } from '@/i18n'

const MANAGED_ENGINES: ReadonlyArray<{
  type: 'postgres' | 'mariadb' | 'mongodb' | 'redis'
  name: string
  descriptionKey: TranslationKey
}> = [
  {
    type: 'postgres',
    name: 'PostgreSQL',
    descriptionKey: 'serviceCreate.platform.engine.postgres',
  },
  {
    type: 'mariadb',
    name: 'MariaDB',
    descriptionKey: 'serviceCreate.platform.engine.mariadb',
  },
  {
    type: 'mongodb',
    name: 'MongoDB',
    descriptionKey: 'serviceCreate.platform.engine.mongodb',
  },
  {
    type: 'redis',
    name: 'Redis',
    descriptionKey: 'serviceCreate.platform.engine.redis',
  },
]

export function PlatformServices() {
  const { t } = useI18n()

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Database className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">
                  {t('serviceCreate.platform.title')}
                </CardTitle>
                <CardDescription>
                  {t('serviceCreate.platform.description')}
                </CardDescription>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/storage?tab=external">
                {t('serviceCreate.platform.openDatabases')}
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MANAGED_ENGINES.map((engine) => (
              <div
                key={engine.type}
                className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-md border bg-background">
                      <ServiceLogo service={engine.type} className="size-4" />
                    </div>
                    <span className="font-medium text-sm">{engine.name}</span>
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {t('serviceCreate.platform.supported')}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(engine.descriptionKey)}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
