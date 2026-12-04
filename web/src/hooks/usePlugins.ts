// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { getProjectsQueryKey } from '@/api/client/@tanstack/react-query.gen'
import {
  addPluginFromImage,
  type PluginImageProgress,
  type PluginImageStep,
  type PluginImageValues,
} from '@/lib/plugin-image'
import {
  everyPluginService,
  pluginServiceNamed,
  type PluginServicesResponse,
} from '@/lib/plugin-services'
import type { PluginManifest } from '@/types/plugins'
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'

export interface AddServicePlugin {
  deployment_id?: number
  environment_id: number
  project_id: number
}

export interface ReloadFailureResponse {
  plugin?: string | null
  reason: string
}

export interface ReloadResponse {
  failures: ReloadFailureResponse[]
  loaded: number
  message: string
  plugins: string[]
}

export const PLUGINS_QUERY_KEY = ['external-plugins']
export const PLUGIN_PAGE_RENEWAL_MS = 11 * 60 * 60 * 1000
export const PLUGIN_SERVICES_QUERY_KEY = ['external-plugins', 'services']

const PLUGINS_UNAVAILABLE = {
  title: 'External plugins unavailable',
  detail: 'External plugins are not enabled in this build.',
}

export function usePluginServices(enabled = true, name?: string) {
  return useQuery({
    queryKey:
      name === undefined
        ? PLUGIN_SERVICES_QUERY_KEY
        : [...PLUGIN_SERVICES_QUERY_KEY, name],
    queryFn: () =>
      name === undefined ? everyPluginService() : pluginServiceNamed(name),
    enabled: false && enabled,
    retry: false,
    refetchOnWindowFocus: 'always',
  })
}

export function usePluginServicesCapability() {
  const queryClient = useQueryClient()
  return useQuery<PluginServicesResponse>({
    placeholderData: () =>
      queryClient.getQueryData<PluginServicesResponse>(
        PLUGIN_SERVICES_QUERY_KEY
      ),
    queryKey: [...PLUGIN_SERVICES_QUERY_KEY, { capability: true }],
    queryFn: everyPluginService,
    enabled: false,
    retry: false,
  })
}

export function useAddServicePlugin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_body: AddServicePlugin) => {
      throw PLUGINS_UNAVAILABLE
    },
    retry: false,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}

export function useAddPluginFromImage() {
  const queryClient = useQueryClient()
  const progress = useRef<PluginImageProgress>({})
  const [at, setAt] = useState<{
    step: PluginImageStep
    progress: PluginImageProgress
  } | null>(null)
  const mutation = useMutation({
    mutationFn: (values: PluginImageValues) =>
      addPluginFromImage(values, progress.current, (step, done) =>
        setAt({ step, progress: done })
      ),
    retry: false,
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: getProjectsQueryKey() }),
      ])
    },
  })
  const resetMutation = mutation.reset
  const reset = useCallback(() => {
    progress.current = {}
    setAt(null)
    resetMutation()
  }, [resetMutation])
  return { ...mutation, at, reset }
}

async function fetchPluginManifests(): Promise<PluginManifest[]> {
  return []
}

export function pluginManifestQueryOptions() {
  return queryOptions({
    queryKey: PLUGINS_QUERY_KEY,
    queryFn: fetchPluginManifests,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: 'always',
    retry: false,
  })
}

export function usePlugins() {
  return useQuery({
    ...pluginManifestQueryOptions(),
    initialData: [] as PluginManifest[],
    enabled: false,
  })
}

export function pluginPagePathQueryOptions(name: string | undefined) {
  return queryOptions({
    queryKey: ['plugin-page', name],
    queryFn: async (): Promise<string> => {
      throw PLUGINS_UNAVAILABLE
    },
    enabled: false && Boolean(name),
    retry: false,
    staleTime: PLUGIN_PAGE_RENEWAL_MS,
    gcTime: 0,
    refetchInterval: PLUGIN_PAGE_RENEWAL_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: false,
  })
}

export function usePluginPagePath(name: string | undefined) {
  return useQuery(pluginPagePathQueryOptions(name))
}

export function useUninstallPlugin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_name: string) => {
      throw PLUGINS_UNAVAILABLE
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}

export function useApprovePluginUpdate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_args: { name: string; review: string }) => {
      throw PLUGINS_UNAVAILABLE
    },
    retry: false,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}

export function useDisablePlugin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_name: string) => {
      throw PLUGINS_UNAVAILABLE
    },
    retry: false,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}

export function useEnablePlugin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_name: string) => {
      throw PLUGINS_UNAVAILABLE
    },
    retry: false,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}

export function useReloadPlugins() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<ReloadResponse> => {
      throw PLUGINS_UNAVAILABLE
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: PLUGINS_QUERY_KEY })
    },
  })
}
