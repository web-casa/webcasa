// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createDnsProvider as createProvider,
  type CreateDnsProviderRequest,
  type DnsProviderCredentials,
  type DnsProviderType as ApiDnsProviderType,
} from '@/api/client'
import { CloudflareTokenGuide } from '@/components/domains/CloudflareTokenGuide'
import { requireDeliveryData } from '@/components/domains/delivery-errors'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Search,
} from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type SVGProps,
} from 'react'
import { useForm, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useUrlSearchText } from '@temps-sdk/ds'
import { z } from 'zod'
import { useEnterSubmit } from '@/hooks/useEnterSubmit'
import {
  BunnyIcon,
  AwsRoute53Icon,
  AzureIcon,
  CloudflareIcon,
  DigitalOceanIcon,
  GoogleCloudIcon,
  NamecheapIcon,
  PowerDnsIcon,
} from '@/components/icons/DnsProviderIcons'

type DnsProviderType = Exclude<ApiDnsProviderType, 'manual' | 'pebble'>

// Provider definition (stable ID + translation key)
interface ProviderDefinition {
  type: DnsProviderType
  name: string
  descriptionKey: TranslationKey
  icon: ComponentType<SVGProps<SVGSVGElement> & { className?: string }>
  keywords: string[]
}

// Provider info for the selection step
interface ProviderInfo {
  type: DnsProviderType
  name: string
  description: string
  icon: ComponentType<SVGProps<SVGSVGElement> & { className?: string }>
  keywords: string[]
}

type AddProviderErrorState =
  | { kind: 'server'; message: string }
  | {
      kind: 'clientKey'
      key: 'deliveryErrors.requestFailed' | 'deliveryErrors.noResult'
    }

class AddProviderSubmitError extends Error {
  readonly state: AddProviderErrorState

  constructor(message: string, state: AddProviderErrorState) {
    super(message)
    this.state = state
  }
}

function hasServerErrorMessage(error: unknown): boolean {
  if (error instanceof Error) return true
  if (error && typeof error === 'object') {
    return (
      ('detail' in error && typeof error.detail === 'string') ||
      ('message' in error && typeof error.message === 'string') ||
      ('title' in error && typeof error.title === 'string')
    )
  }
  return false
}

function revalidateClientFormErrors<T extends FieldValues>(
  form: UseFormReturn<T>
) {
  const clientErrorFields = (
    Object.entries(form.formState.errors) as Array<
      [keyof T & string, { type?: string } | undefined]
    >
  )
    .filter(([, err]) => err && err.type !== 'server' && err.type !== 'manual')
    .map(([field]) => field)
  if (clientErrorFields.length > 0) {
    void form.trigger(clientErrorFields as Parameters<typeof form.trigger>[0])
  }
}

// Cloudflare form schema
function createCloudflareFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    api_token: z
      .string()
      .min(1, t('addDnsProvider.validation.apiTokenRequired')),
    account_id: z.string().optional(),
  })
}

type CloudflareFormData = z.infer<ReturnType<typeof createCloudflareFormSchema>>

function createBunnyFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().trim().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    api_key: z
      .string()
      .trim()
      .min(1, t('addDnsProvider.validation.apiKeyRequired')),
  })
}
type BunnyFormData = z.infer<ReturnType<typeof createBunnyFormSchema>>

// Namecheap form schema
function createNamecheapFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    api_user: z.string().min(1, t('addDnsProvider.validation.apiUserRequired')),
    api_key: z.string().min(1, t('addDnsProvider.validation.apiKeyRequired')),
    client_ip: z.string().optional(),
    sandbox: z.boolean(),
  })
}

type NamecheapFormData = z.infer<ReturnType<typeof createNamecheapFormSchema>>

// Route53 form schema
function createRoute53FormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    access_key_id: z
      .string()
      .min(1, t('addDnsProvider.validation.accessKeyIdRequired')),
    secret_access_key: z
      .string()
      .min(1, t('addDnsProvider.validation.secretAccessKeyRequired')),
    session_token: z.string().optional(),
    region: z.string().optional(),
  })
}

type Route53FormData = z.infer<ReturnType<typeof createRoute53FormSchema>>

// DigitalOcean form schema
function createDigitalOceanFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    api_token: z
      .string()
      .min(1, t('addDnsProvider.validation.apiTokenRequired')),
  })
}

type DigitalOceanFormData = z.infer<
  ReturnType<typeof createDigitalOceanFormSchema>
>

// GCP form schema
function createGcpFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    service_account_email: z
      .string()
      .email(t('addDnsProvider.validation.validEmailRequired')),
    private_key: z
      .string()
      .min(1, t('addDnsProvider.validation.privateKeyRequired')),
    project_id: z
      .string()
      .min(1, t('addDnsProvider.validation.projectIdRequired')),
  })
}

type GcpFormData = z.infer<ReturnType<typeof createGcpFormSchema>>

// Azure form schema
function createAzureFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    tenant_id: z
      .string()
      .min(1, t('addDnsProvider.validation.tenantIdRequired')),
    client_id: z
      .string()
      .min(1, t('addDnsProvider.validation.clientIdRequired')),
    client_secret: z
      .string()
      .min(1, t('addDnsProvider.validation.clientSecretRequired')),
    subscription_id: z
      .string()
      .min(1, t('addDnsProvider.validation.subscriptionIdRequired')),
    resource_group: z
      .string()
      .min(1, t('addDnsProvider.validation.resourceGroupRequired')),
  })
}

type AzureFormData = z.infer<ReturnType<typeof createAzureFormSchema>>

// PowerDNS form schema
function createPowerDnsFormSchema(t: TranslateFn) {
  return z.object({
    name: z.string().trim().min(1, t('addDnsProvider.validation.nameRequired')),
    description: z.string().optional(),
    api_url: z
      .string()
      .trim()
      .min(1, t('addDnsProvider.validation.apiUrlRequired'))
      .regex(
        /^https?:\/\/[^\s/]+/i,
        t('addDnsProvider.validation.apiUrlFormat')
      ),
    api_key: z
      .string()
      .trim()
      .min(1, t('addDnsProvider.validation.apiKeyRequired')),
    server_id: z.string().trim().optional(),
  })
}

type PowerDnsFormData = z.infer<ReturnType<typeof createPowerDnsFormSchema>>

// Provider definitions (stable IDs with bilingual keywords for search)
const PROVIDER_DEFINITIONS: ProviderDefinition[] = [
  {
    type: 'cloudflare',
    name: 'Cloudflare',
    descriptionKey: 'addDnsProvider.provider.cloudflare.desc',
    icon: CloudflareIcon,
    keywords: ['cloudflare', 'cdn', 'dns', 'global', 'cloud', '全球', '服务商'],
  },
  {
    type: 'bunny',
    name: 'bunny.net DNS',
    descriptionKey: 'addDnsProvider.provider.bunny.desc',
    icon: BunnyIcon,
    keywords: ['bunny', 'bunny.net', 'dns', 'zone', '区域', '记录'],
  },
  {
    type: 'route53',
    name: 'AWS Route 53',
    descriptionKey: 'addDnsProvider.provider.route53.desc',
    icon: AwsRoute53Icon,
    keywords: [
      'aws',
      'amazon',
      'route53',
      'route 53',
      'amazon web services',
      '亚马逊',
      '亚马逊云',
    ],
  },
  {
    type: 'gcp',
    name: 'Google Cloud DNS',
    descriptionKey: 'addDnsProvider.provider.gcp.desc',
    icon: GoogleCloudIcon,
    keywords: ['gcp', 'google', 'google cloud', 'gcloud', '谷歌', '谷歌云'],
  },
  {
    type: 'azure',
    name: 'Azure DNS',
    descriptionKey: 'addDnsProvider.provider.azure.desc',
    icon: AzureIcon,
    keywords: ['azure', 'microsoft', 'microsoft azure', '微软'],
  },
  {
    type: 'digitalocean',
    name: 'DigitalOcean',
    descriptionKey: 'addDnsProvider.provider.digitalocean.desc',
    icon: DigitalOceanIcon,
    keywords: ['digitalocean', 'digital ocean', 'do'],
  },
  {
    type: 'powerdns',
    name: 'PowerDNS',
    descriptionKey: 'addDnsProvider.provider.powerdns.desc',
    icon: PowerDnsIcon,
    keywords: [
      'powerdns',
      'pdns',
      'self-hosted',
      'selfhosted',
      'authoritative',
      'on-premise',
      'private',
      '自托管',
      '权威',
      '私有',
    ],
  },
  {
    type: 'namecheap',
    name: 'Namecheap',
    descriptionKey: 'addDnsProvider.provider.namecheap.desc',
    icon: NamecheapIcon,
    keywords: ['namecheap', 'domain', 'registrar', '域名', '注册商'],
  },
]

// Wizard steps
type WizardStep = 'provider' | 'info' | 'credentials'

// Provider card component for selection
function ProviderCard({
  provider,
  selected,
  onClick,
}: {
  provider: ProviderInfo
  selected: boolean
  onClick: () => void
}) {
  const Icon = provider.icon
  return (
    <button
      type="button"
      className={cn(
        'w-full rounded-lg border p-5 text-left transition-all hover:border-primary/50 hover:bg-accent/50',
        selected
          ? 'border-primary bg-primary/10 ring-1 ring-primary'
          : 'border-border bg-card'
      )}
      onClick={onClick}
      aria-pressed={selected}
    >
      <div className="flex items-center gap-4">
        <div
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg',
            selected
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h3 className="font-medium">{provider.name}</h3>
          <p className="text-sm text-muted-foreground">
            {provider.description}
          </p>
        </div>
      </div>
    </button>
  )
}

// Step indicator component
function StepIndicator({
  steps,
  currentStep,
}: {
  steps: { id: WizardStep; label: string }[]
  currentStep: WizardStep
}) {
  const currentIndex = steps.findIndex((s) => s.id === currentStep)

  return (
    <div className="flex items-center justify-center mb-8">
      {steps.map((step, index) => {
        const isCompleted = index < currentIndex
        const isCurrent = step.id === currentStep

        return (
          <div key={step.id} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors',
                  isCompleted
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isCurrent
                      ? 'border-primary text-primary'
                      : 'border-muted text-muted-foreground'
                )}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </div>
              <span
                className={cn(
                  'mt-1 text-xs',
                  isCurrent
                    ? 'text-foreground font-medium'
                    : 'text-muted-foreground'
                )}
              >
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  'mx-2 h-0.5 w-12 transition-colors',
                  index < currentIndex ? 'bg-primary' : 'bg-muted'
                )}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function AddDnsProvider() {
  const { locale, t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [searchParams] = useSearchParams()

  // Wizard state
  const [currentStep, setCurrentStep] = useState<WizardStep>('provider')
  const [providerType, setProviderType] = useState<DnsProviderType | null>(
    () =>
      PROVIDER_DEFINITIONS.find(
        (provider) => provider.type === searchParams.get('provider')
      )?.type ?? null
  )
  const [searchQuery, setSearchQuery] = useUrlSearchText('q')
  const [error, setError] = useState<AddProviderErrorState | null>(null)

  const providers = useMemo<ProviderInfo[]>(
    () =>
      PROVIDER_DEFINITIONS.map((def) => ({
        type: def.type,
        name: def.name,
        description: t(def.descriptionKey),
        icon: def.icon,
        keywords: def.keywords,
      })),
    [t]
  )

  const steps = useMemo<{ id: WizardStep; label: string }[]>(
    () => [
      { id: 'provider', label: t('addDnsProvider.steps.selectProvider') },
      { id: 'info', label: t('addDnsProvider.steps.basicInfo') },
      { id: 'credentials', label: t('addDnsProvider.steps.credentials') },
    ],
    [t]
  )

  // Filter providers based on search query (matches stable ID, brand name, localized description, and keywords)
  const filteredProviders = useMemo(() => {
    if (!searchQuery.trim()) return providers

    const query = searchQuery.toLowerCase()
    return providers.filter(
      (provider) =>
        provider.type.toLowerCase().includes(query) ||
        provider.name.toLowerCase().includes(query) ||
        provider.description.toLowerCase().includes(query) ||
        provider.keywords.some((keyword) =>
          keyword.toLowerCase().includes(query)
        )
    )
  }, [providers, searchQuery])

  const cloudflareResolver = useMemo(
    () => zodResolver(createCloudflareFormSchema(t)),
    [t]
  )
  const bunnyResolver = useMemo(
    () => zodResolver(createBunnyFormSchema(t)),
    [t]
  )
  const namecheapResolver = useMemo(
    () => zodResolver(createNamecheapFormSchema(t)),
    [t]
  )
  const route53Resolver = useMemo(
    () => zodResolver(createRoute53FormSchema(t)),
    [t]
  )
  const digitaloceanResolver = useMemo(
    () => zodResolver(createDigitalOceanFormSchema(t)),
    [t]
  )
  const gcpResolver = useMemo(() => zodResolver(createGcpFormSchema(t)), [t])
  const azureResolver = useMemo(
    () => zodResolver(createAzureFormSchema(t)),
    [t]
  )
  const powerdnsResolver = useMemo(
    () => zodResolver(createPowerDnsFormSchema(t)),
    [t]
  )

  const cloudflareForm = useForm<CloudflareFormData>({
    resolver: cloudflareResolver,
    defaultValues: {
      name: '',
      description: '',
      api_token: '',
      account_id: '',
    },
  })

  const bunnyForm = useForm<BunnyFormData>({
    resolver: bunnyResolver,
    defaultValues: { name: '', description: '', api_key: '' },
  })

  const namecheapForm = useForm<NamecheapFormData>({
    resolver: namecheapResolver,
    defaultValues: {
      name: '',
      description: '',
      api_user: '',
      api_key: '',
      client_ip: '',
      sandbox: false,
    },
  })

  const route53Form = useForm<Route53FormData>({
    resolver: route53Resolver,
    defaultValues: {
      name: '',
      description: '',
      access_key_id: '',
      secret_access_key: '',
      session_token: '',
      region: 'us-east-1',
    },
  })

  const digitaloceanForm = useForm<DigitalOceanFormData>({
    resolver: digitaloceanResolver,
    defaultValues: {
      name: '',
      description: '',
      api_token: '',
    },
  })

  const gcpForm = useForm<GcpFormData>({
    resolver: gcpResolver,
    defaultValues: {
      name: '',
      description: '',
      service_account_email: '',
      private_key: '',
      project_id: '',
    },
  })

  const azureForm = useForm<AzureFormData>({
    resolver: azureResolver,
    defaultValues: {
      name: '',
      description: '',
      tenant_id: '',
      client_id: '',
      client_secret: '',
      subscription_id: '',
      resource_group: '',
    },
  })

  const powerdnsForm = useForm<PowerDnsFormData>({
    resolver: powerdnsResolver,
    defaultValues: {
      name: '',
      description: '',
      api_url: '',
      api_key: '',
      server_id: '',
    },
  })

  // Re-translate active client-side validation messages on locale switch without
  // overwriting server errors or clearing user input.
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    revalidateClientFormErrors(cloudflareForm)
    revalidateClientFormErrors(bunnyForm)
    revalidateClientFormErrors(namecheapForm)
    revalidateClientFormErrors(route53Form)
    revalidateClientFormErrors(digitaloceanForm)
    revalidateClientFormErrors(gcpForm)
    revalidateClientFormErrors(azureForm)
    revalidateClientFormErrors(powerdnsForm)
  }, [
    locale,
    cloudflareForm,
    bunnyForm,
    namecheapForm,
    route53Form,
    digitaloceanForm,
    gcpForm,
    azureForm,
    powerdnsForm,
  ])

  const createProviderMut = useMutation({
    mutationFn: async (request: CreateDnsProviderRequest) => {
      const response = await createProvider({ body: request })
      if (response.error) {
        const hasServerMsg = hasServerErrorMessage(response.error)
        try {
          requireDeliveryData(response, t)
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : t('deliveryErrors.requestFailed')
          throw new AddProviderSubmitError(
            message,
            hasServerMsg
              ? { kind: 'server', message }
              : { kind: 'clientKey', key: 'deliveryErrors.requestFailed' }
          )
        }
      }
      if (response.data === undefined) {
        try {
          requireDeliveryData(response, t)
        } catch (err) {
          const message =
            err instanceof Error ? err.message : t('deliveryErrors.noResult')
          throw new AddProviderSubmitError(message, {
            kind: 'clientKey',
            key: 'deliveryErrors.noResult',
          })
        }
      }
      return requireDeliveryData(response, t)
    },
    onSuccess: (provider) => {
      toast.success(t('addDnsProvider.toast.created'))
      queryClient.invalidateQueries({ queryKey: ['dnsProviders'] })
      if (provider) {
        // Opened from a form that needs a provider (e.g. a tunnel's setup):
        // go back to it. Only paths inside this app.
        const back = searchParams.get('return')
        navigate(
          back && back.startsWith('/') && !back.startsWith('//')
            ? back
            : `/dns-providers/${provider.id}`
        )
      }
    },
    onError: (err: Error) => {
      const nextError: AddProviderErrorState =
        err instanceof AddProviderSubmitError
          ? err.state
          : err.message
            ? { kind: 'server', message: err.message }
            : { kind: 'clientKey', key: 'deliveryErrors.requestFailed' }
      setError(nextError)
      toast.error(t('addDnsProvider.toast.createFailed'), {
        description:
          nextError.kind === 'server' ? nextError.message : t(nextError.key),
      })
    },
  })

  useEffect(() => {
    setBreadcrumbs([
      { label: t('addDnsProvider.breadcrumbParent'), href: '/dns-providers' },
      { label: t('addDnsProvider.breadcrumbCurrent') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('addDnsProvider.pageTitle'))

  const handleProviderSelect = (type: DnsProviderType) => {
    setProviderType(type)
    setError(null)
  }

  const handleNext = async () => {
    if (currentStep === 'provider') {
      if (!providerType) {
        toast.error(t('addDnsProvider.toast.selectProvider'))
        return
      }
      setCurrentStep('info')
    } else if (currentStep === 'info') {
      // Validate name field based on provider type
      let nameValid = false
      switch (providerType) {
        case 'cloudflare':
          nameValid = await cloudflareForm.trigger('name')
          break
        case 'bunny':
          nameValid = await bunnyForm.trigger('name')
          break
        case 'namecheap':
          nameValid = await namecheapForm.trigger('name')
          break
        case 'route53':
          nameValid = await route53Form.trigger('name')
          break
        case 'digitalocean':
          nameValid = await digitaloceanForm.trigger('name')
          break
        case 'gcp':
          nameValid = await gcpForm.trigger('name')
          break
        case 'azure':
          nameValid = await azureForm.trigger('name')
          break
        case 'powerdns':
          nameValid = await powerdnsForm.trigger('name')
          break
      }
      if (nameValid) {
        setCurrentStep('credentials')
      }
    }
  }

  const handleBack = () => {
    if (currentStep === 'info') {
      setCurrentStep('provider')
    } else if (currentStep === 'credentials') {
      setCurrentStep('info')
    }
  }

  const onCloudflareSubmit = (data: CloudflareFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'cloudflare',
      api_token: data.api_token,
      account_id: data.account_id || null,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'cloudflare',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onBunnySubmit = (data: BunnyFormData) => {
    setError(null)
    createProviderMut.mutate({
      name: data.name,
      provider_type: 'bunny',
      description: data.description || null,
      credentials: { type: 'bunny', api_key: data.api_key },
    })
  }

  const onNamecheapSubmit = (data: NamecheapFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'namecheap',
      api_user: data.api_user,
      api_key: data.api_key,
      client_ip: data.client_ip || null,
      sandbox: data.sandbox,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'namecheap',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onRoute53Submit = (data: Route53FormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'route53',
      access_key_id: data.access_key_id,
      secret_access_key: data.secret_access_key,
      session_token: data.session_token || null,
      region: data.region || null,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'route53',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onDigitalOceanSubmit = (data: DigitalOceanFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'digitalocean',
      api_token: data.api_token,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'digitalocean',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onGcpSubmit = (data: GcpFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'gcp',
      service_account_email: data.service_account_email,
      private_key: data.private_key,
      project_id: data.project_id,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'gcp',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onAzureSubmit = (data: AzureFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'azure',
      tenant_id: data.tenant_id,
      client_id: data.client_id,
      client_secret: data.client_secret,
      subscription_id: data.subscription_id,
      resource_group: data.resource_group,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'azure',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const onPowerDnsSubmit = (data: PowerDnsFormData) => {
    setError(null)
    const credentials: DnsProviderCredentials = {
      type: 'powerdns',
      api_url: data.api_url,
      api_key: data.api_key,
      server_id: data.server_id || null,
    }
    const request: CreateDnsProviderRequest = {
      name: data.name,
      provider_type: 'powerdns',
      description: data.description || null,
      credentials,
    }
    createProviderMut.mutate(request)
  }

  const handleSubmit = () => {
    switch (providerType) {
      case 'cloudflare':
        cloudflareForm.handleSubmit(onCloudflareSubmit)()
        break
      case 'bunny':
        bunnyForm.handleSubmit(onBunnySubmit)()
        break
      case 'namecheap':
        namecheapForm.handleSubmit(onNamecheapSubmit)()
        break
      case 'route53':
        route53Form.handleSubmit(onRoute53Submit)()
        break
      case 'digitalocean':
        digitaloceanForm.handleSubmit(onDigitalOceanSubmit)()
        break
      case 'gcp':
        gcpForm.handleSubmit(onGcpSubmit)()
        break
      case 'azure':
        azureForm.handleSubmit(onAzureSubmit)()
        break
      case 'powerdns':
        powerdnsForm.handleSubmit(onPowerDnsSubmit)()
        break
    }
  }

  const selectedProvider = providers.find((p) => p.type === providerType)
  const errorMessage =
    error === null
      ? null
      : error.kind === 'server'
        ? error.message
        : t(error.key)

  const handleEnterSubmit = useEnterSubmit(() => {
    if (currentStep === 'credentials') {
      handleSubmit()
    } else {
      handleNext()
    }
  })

  // Render basic information form fields based on provider type
  const renderBasicInfoFields = () => {
    if (!selectedProvider) return null

    const defaultNamePlaceholder = t('addDnsProvider.field.namePlaceholder', {
      provider: selectedProvider.name,
    })
    const defaultDescPlaceholder = t(
      'addDnsProvider.field.descriptionPlaceholder'
    )

    switch (providerType) {
      case 'cloudflare':
        return (
          <Form {...cloudflareForm}>
            <div className="space-y-4">
              <FormField
                control={cloudflareForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={cloudflareForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'bunny':
        return (
          <Form {...bunnyForm}>
            <div className="space-y-4">
              <FormField
                control={bunnyForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={bunnyForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'route53':
        return (
          <Form {...route53Form}>
            <div className="space-y-4">
              <FormField
                control={route53Form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={route53Form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'gcp':
        return (
          <Form {...gcpForm}>
            <div className="space-y-4">
              <FormField
                control={gcpForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={gcpForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'azure':
        return (
          <Form {...azureForm}>
            <div className="space-y-4">
              <FormField
                control={azureForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={azureForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'digitalocean':
        return (
          <Form {...digitaloceanForm}>
            <div className="space-y-4">
              <FormField
                control={digitaloceanForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={digitaloceanForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'powerdns':
        return (
          <Form {...powerdnsForm}>
            <div className="space-y-4">
              <FormField
                control={powerdnsForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'addDnsProvider.field.powerdnsNamePlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={powerdnsForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t(
                          'addDnsProvider.field.powerdnsDescriptionPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'namecheap':
        return (
          <Form {...namecheapForm}>
            <div className="space-y-4">
              <FormField
                control={namecheapForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.name')}</FormLabel>
                    <FormControl>
                      <Input placeholder={defaultNamePlaceholder} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={namecheapForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={defaultDescPlaceholder}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      default:
        return null
    }
  }

  // Render credentials form fields based on provider type
  const renderCredentialsFields = () => {
    switch (providerType) {
      case 'cloudflare':
        return (
          <Form {...cloudflareForm}>
            <div className="space-y-4">
              <FormField
                control={cloudflareForm.control}
                name="api_token"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.apiToken')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.cloudflareTokenPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <CloudflareTokenGuide />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={cloudflareForm.control}
                name="account_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.accountId')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'addDnsProvider.field.accountIdPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.accountIdDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'route53':
        return (
          <Form {...route53Form}>
            <div className="space-y-4">
              <FormField
                control={route53Form.control}
                name="access_key_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.accessKeyId')}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="AKIAIOSFODNN7EXAMPLE" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={route53Form.control}
                name="secret_access_key"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.secretAccessKey')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.secretAccessKeyPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={route53Form.control}
                name="session_token"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.sessionToken')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.sessionTokenPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.sessionTokenDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={route53Form.control}
                name="region"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.region')}</FormLabel>
                    <FormControl>
                      <Input placeholder="us-east-1" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.regionDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'gcp':
        return (
          <Form {...gcpForm}>
            <div className="space-y-4">
              <FormField
                control={gcpForm.control}
                name="project_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.projectId')}</FormLabel>
                    <FormControl>
                      <Input placeholder="my-gcp-project" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.projectIdDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={gcpForm.control}
                name="service_account_email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.serviceAccountEmail')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="dns-admin@my-project.iam.gserviceaccount.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={gcpForm.control}
                name="private_key"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.privateKey')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                        className="font-mono text-xs"
                        rows={6}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.privateKeyDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'azure':
        return (
          <Form {...azureForm}>
            <div className="space-y-4">
              <FormField
                control={azureForm.control}
                name="tenant_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.tenantId')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.tenantIdDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={azureForm.control}
                name="client_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.clientId')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={azureForm.control}
                name="client_secret"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.clientSecret')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.clientSecretPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={azureForm.control}
                name="subscription_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.subscriptionId')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={azureForm.control}
                name="resource_group"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.resourceGroup')}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="my-dns-resource-group" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.resourceGroupDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'bunny':
        return (
          <Form {...bunnyForm}>
            <div className="space-y-4">
              <FormField
                control={bunnyForm.control}
                name="api_key"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.bunnyApiKey')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="off"
                        placeholder={t(
                          'addDnsProvider.field.bunnyApiKeyPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.bunnyApiKeyDescPrefix')}{' '}
                      <a
                        href="https://panel.bunny.net/account"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {t('addDnsProvider.field.bunnyAccountLink')}
                      </a>{' '}
                      {t('addDnsProvider.field.bunnyApiKeyDescSuffix')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'digitalocean':
        return (
          <Form {...digitaloceanForm}>
            <div className="space-y-4">
              <FormField
                control={digitaloceanForm.control}
                name="api_token"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.apiToken')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.digitaloceanTokenPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.digitaloceanTokenDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'powerdns':
        return (
          <Form {...powerdnsForm}>
            <div className="space-y-4">
              <FormField
                control={powerdnsForm.control}
                name="api_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.apiUrl')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="http://10.0.0.5:8081"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.powerdnsUrlDescPart1')}{' '}
                      <code>/api/v1</code>
                      {t('addDnsProvider.field.powerdnsUrlDescPart2')}{' '}
                      <code>api=yes</code>, <code>webserver=yes</code>{' '}
                      {t('addDnsProvider.field.powerdnsUrlDescAnd')}{' '}
                      <code>webserver-allow-from</code>{' '}
                      {t('addDnsProvider.field.powerdnsUrlDescPart3')}{' '}
                      <Link
                        to="/settings/security"
                        className="underline hover:text-foreground"
                      >
                        {t('addDnsProvider.field.trustedPrivateNetworksLink')}
                      </Link>
                      {t('addDnsProvider.field.powerdnsUrlDescEnd')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={powerdnsForm.control}
                name="api_key"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('addDnsProvider.field.apiKeyUpper')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="off"
                        placeholder={t(
                          'addDnsProvider.field.powerdnsApiKeyPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.powerdnsApiKeyDescPrefix')}{' '}
                      <code>api-key</code>{' '}
                      {t('addDnsProvider.field.powerdnsApiKeyDescSuffix')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={powerdnsForm.control}
                name="server_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.serverId')}</FormLabel>
                    <FormControl>
                      <Input placeholder="localhost" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.serverIdDescPrefix')}{' '}
                      <code>localhost</code>
                      {t('addDnsProvider.field.serverIdDescSuffix')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      case 'namecheap':
        return (
          <Form {...namecheapForm}>
            <div className="space-y-4">
              <FormField
                control={namecheapForm.control}
                name="api_user"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.apiUser')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'addDnsProvider.field.namecheapUserPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={namecheapForm.control}
                name="api_key"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.apiKey')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={t(
                          'addDnsProvider.field.namecheapKeyPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.namecheapKeyDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={namecheapForm.control}
                name="client_ip"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('addDnsProvider.field.clientIp')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'addDnsProvider.field.clientIpPlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('addDnsProvider.field.clientIpDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={namecheapForm.control}
                name="sandbox"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {t('addDnsProvider.field.sandboxMode')}
                      </FormLabel>
                      <FormDescription>
                        {t('addDnsProvider.field.sandboxModeDesc')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </Form>
        )

      default:
        return null
    }
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="space-y-6 p-4 sm:p-6" onKeyDown={handleEnterSubmit}>
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button
            aria-label={t('common.back')}
            variant="ghost"
            size="icon"
            onClick={() => navigate('/dns-providers')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={t('addDnsProvider.pageTitle')}
            description={t('addDnsProvider.headerDescription')}
          />
        </div>

        {/* Step Indicator */}
        <StepIndicator steps={steps} currentStep={currentStep} />

        {/* Step Content */}
        {currentStep === 'provider' && (
          <Card>
            <CardHeader>
              <CardTitle>{t('addDnsProvider.steps.selectProvider')}</CardTitle>
              <CardDescription>
                {t('addDnsProvider.selectCard.description')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search box */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={t('addDnsProvider.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Provider grid */}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredProviders.map((provider) => (
                  <ProviderCard
                    key={provider.type}
                    provider={provider}
                    selected={providerType === provider.type}
                    onClick={() => handleProviderSelect(provider.type)}
                  />
                ))}
              </div>

              {filteredProviders.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  {t('addDnsProvider.noProvidersMatch', { query: searchQuery })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {currentStep === 'info' && selectedProvider && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <selectedProvider.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>{t('addDnsProvider.steps.basicInfo')}</CardTitle>
                  <CardDescription>
                    {t('addDnsProvider.basicInfo.description', {
                      provider: selectedProvider.name,
                    })}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>{renderBasicInfoFields()}</CardContent>
          </Card>
        )}

        {currentStep === 'credentials' && selectedProvider && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <selectedProvider.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>{t('addDnsProvider.steps.credentials')}</CardTitle>
                  <CardDescription>
                    {t('addDnsProvider.credentials.description', {
                      provider: selectedProvider.name,
                    })}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>{renderCredentialsFields()}</CardContent>
          </Card>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* Navigation Buttons */}
        <div className="flex justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={
              currentStep === 'provider'
                ? () => navigate('/dns-providers')
                : handleBack
            }
          >
            {currentStep === 'provider' ? (
              t('common.cancel')
            ) : (
              <>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t('common.back')}
              </>
            )}
          </Button>

          {currentStep === 'credentials' ? (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={createProviderMut.isPending}
            >
              {createProviderMut.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('addDnsProvider.actions.createProvider')}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleNext}
              disabled={currentStep === 'provider' && !providerType}
            >
              {t('addDnsProvider.actions.next')}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
