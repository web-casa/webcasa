// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export interface AddedServicePluginResponse {
  display_name?: string | null
  environment_id: number
  name: string
  project_id: number
  version: string
}

/** The most characters a service's name can have. */
export const PLUGIN_SERVICE_NAME_MAX = 63

/** The port a plugin listens on unless another one is given. */
export const PLUGIN_DEFAULT_PORT = 8080

/**
 * The command that adds a plugin from this image, for a terminal. A service
 * name or a port that the command would not choose on its own is passed to
 * it, so it adds the plugin a form with these choices would. A choice that
 * is not a valid one yet is left out.
 */
export function pluginImageCommand(
  image?: string,
  choices: { name?: string; port?: number } = {}
): string {
  const named = image?.trim()
  const command = [`webcasa plugin add --image ${named ? named : '<image>'}`]
  const name = choices.name?.trim() ?? ''
  if (
    name.length <= PLUGIN_SERVICE_NAME_MAX &&
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name) &&
    name !== pluginServiceName(named ?? '')
  )
    command.push(`--name ${name}`)
  const port = choices.port
  if (
    port !== undefined &&
    Number.isInteger(port) &&
    port >= 1 &&
    port <= 65535 &&
    port !== PLUGIN_DEFAULT_PORT
  )
    command.push(`--port ${port}`)
  return command.join(' ')
}

/** Whether an image reference names exact content, not a tag that can move. */
export function imagePinnedByDigest(image: string): boolean {
  return /@sha256:[0-9a-f]{64}$/.test(image.trim())
}

/**
 * A service name for an image: the last part of its repository, without the
 * tag or digest. "registry.example.com/acme/reports:1.2.0" is "reports".
 * Empty when the image names nothing a service can be called.
 */
export function pluginServiceName(image: string): string {
  const repository = image
    .trim()
    .replace(/@.*$/, '')
    .replace(/:[^/:]*$/, '')
  return (repository.split('/').pop() ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The first twelve characters of an image's content, as Docker prints it. */
export function shortImageId(imageId: string): string {
  return imageId.replace(/^sha256:/, '').slice(0, 12)
}

/**
 * The image of a build, in words: its reference and the content that
 * reference resolved to when Web.Casa recorded it ("the image x (content y)"),
 * or "an uploaded image (content y)" for one uploaded from a client. A tag
 * can be moved; the content is what was deployed. Empty when the build is
 * not from an image.
 */
export function imageWithContent(
  image: string | null | undefined,
  imageId: string | null | undefined
): string {
  const content = imageId ? `content ${shortImageId(imageId)}` : ''
  // An image uploaded from a client has no reference, only its content.
  if (!image) return content ? `an uploaded image (${content})` : ''
  return content ? `the image ${image} (${content})` : `the image ${image}`
}

export type PluginImageStep = 'service' | 'deploy' | 'live' | 'add'

/** What adding a plugin from an image does, in the order it does it. */
export const PLUGIN_IMAGE_STEPS: { step: PluginImageStep; label: string }[] = [
  { step: 'service', label: 'Create the service' },
  { step: 'deploy', label: 'Deploy the image' },
  { step: 'live', label: 'Wait until it is live' },
  { step: 'add', label: 'Add it as a plugin' },
]

export interface PluginImageValues {
  image: string
  /** Name of the service that is created. */
  name: string
  /** The port the plugin listens on. */
  port: number
}

/**
 * What a run has done so far. A run that failed is tried again with the same
 * object, so a service that was created is not created twice and an image
 * that is live is not deployed again.
 */
export interface PluginImageProgress {
  name?: string
  projectId?: number
  projectSlug?: string
  /** The port the service was last told to route to. */
  port?: number
  environmentId?: number
  image?: string
  deploymentId?: number
  live?: boolean
}

/**
 * A refusal this flow decides itself. It carries a problem's `title` and
 * `detail`, so it is announced and shown like a refusal from the server.
 */
export class PluginImageError extends Error {
  readonly title: string
  readonly detail: string
  constructor(title: string, detail: string) {
    super(detail)
    this.name = 'PluginImageError'
    this.title = title
    this.detail = detail
  }
}

export interface PluginImageWait {
  /** Milliseconds between two looks at the deployment. */
  pollMs: number
  /** Milliseconds after which a deployment that is not live is given up on. */
  timeoutMs: number
  sleep: (milliseconds: number) => Promise<void>
}

const DEFAULT_WAIT: PluginImageWait = {
  pollMs: 2_000,
  timeoutMs: 10 * 60 * 1_000,
  sleep: (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
}

export interface AddedPluginFromImage {
  added: AddedServicePluginResponse
  projectSlug: string
  deploymentId: number
}

/**
 * Create a service for a plugin's image, deploy the image, wait until it is
 * live and add the service as a plugin. `progress` is filled as it goes and
 * read first, so calling this again after a failure continues where it
 * stopped.
 */
export async function addPluginFromImage(
  _values: PluginImageValues,
  _progress: PluginImageProgress,
  _onStep: (step: PluginImageStep, progress: PluginImageProgress) => void,
  _wait: PluginImageWait = DEFAULT_WAIT
): Promise<AddedPluginFromImage> {
  throw new PluginImageError(
    'External plugins unavailable',
    'External plugins are not enabled in this build.'
  )
}
