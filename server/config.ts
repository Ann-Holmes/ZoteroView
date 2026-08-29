import fs from 'node:fs'
import path from 'node:path'

interface RawServerConfig {
  host?: string
  port?: number
  userId?: string
  allowedPdfRoots?: string[]
  publicOrigin?: string
  proxyToken?: string
  dataFile?: string
}

interface PublicConfig {
  userId?: string
}

export interface ServerConfig {
  host: string
  port: number
  userId: string
  allowedPdfRoots: string[]
  publicOrigin: string | null
  proxyToken: string | null
  dataFile: string
}

async function readOptionalJson<T>(filename: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.promises.readFile(filename, 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

function parsePort(value: string | undefined, fallback: number) {
  if (!value) return fallback
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('ZOTERO_VIEW_PORT must be an integer between 1 and 65535')
  }
  return port
}

export async function loadServerConfig(cwd = process.cwd()): Promise<ServerConfig> {
  const configFilename = path.resolve(
    cwd,
    process.env.ZOTERO_VIEW_SERVER_CONFIG || 'server.config.json',
  )
  const raw = await readOptionalJson<RawServerConfig>(configFilename) ?? {}
  const publicConfig = await readOptionalJson<PublicConfig>(path.join(cwd, 'public/config.json'))
  const environmentRoots = process.env.ZOTERO_VIEW_PDF_ROOTS
    ?.split(path.delimiter)
    .map((root) => root.trim())
    .filter(Boolean)

  const userId = process.env.ZOTERO_VIEW_USER_ID || raw.userId || publicConfig?.userId
  if (!userId || !/^\d+$/.test(userId)) {
    throw new Error('A numeric Zotero userId is required in server.config.json or public/config.json')
  }

  const allowedPdfRoots = (environmentRoots?.length ? environmentRoots : raw.allowedPdfRoots ?? [])
    .map((root) => path.resolve(cwd, root))

  const publicOrigin = process.env.ZOTERO_VIEW_PUBLIC_ORIGIN || raw.publicOrigin || null
  const proxyToken = process.env.ZOTERO_VIEW_PROXY_TOKEN || raw.proxyToken || null

  return {
    host: process.env.ZOTERO_VIEW_HOST || raw.host || '127.0.0.1',
    port: parsePort(process.env.ZOTERO_VIEW_PORT, raw.port ?? 6056),
    userId,
    allowedPdfRoots,
    publicOrigin: publicOrigin?.replace(/\/$/, '') ?? null,
    proxyToken,
    dataFile: path.resolve(cwd, raw.dataFile || '.data/annotations.json'),
  }
}
