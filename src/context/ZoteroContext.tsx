import { createContext, useContext, type ReactNode } from 'react'
import { createZoteroClient, type ZoteroClient } from '@/api/client'
import { useZoteroConfig } from '@/hooks/use-zotero-config'
import type { ZoteroConfig } from '@/api/types'

const ZoteroClientContext = createContext<ZoteroClient | null>(null)
const ZoteroConfigContext = createContext<ZoteroConfig | null>(null)

export function ZoteroClientProvider({ children }: { children: ReactNode }) {
  const config = useZoteroConfig()
  const client = config ? createZoteroClient(config) : null

  if (!client) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">
          No config found. Copy <code>config.example.json</code> to <code>config.json</code> and set your Zotero userID.
        </p>
      </div>
    )
  }

  return (
    <ZoteroConfigContext.Provider value={config}>
      <ZoteroClientContext.Provider value={client}>
        {children}
      </ZoteroClientContext.Provider>
    </ZoteroConfigContext.Provider>
  )
}

export function useZoteroClient() {
  const client = useContext(ZoteroClientContext)
  if (!client) throw new Error('useZoteroClient must be used within ZoteroClientProvider')
  return client
}

export function useZoteroConfigContext() {
  return useContext(ZoteroConfigContext)
}
