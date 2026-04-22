import { useEffect, useState } from 'react'
import type { ZoteroConfig } from '@/api/types'

const configUrl = '/config.json'

export function useZoteroConfig(): ZoteroConfig | null {
  const [config, setConfig] = useState<ZoteroConfig | null>(null)

  useEffect(() => {
    fetch(configUrl)
      .then((res) => res.json())
      .then((data) => {
        if (data.userId) setConfig(data)
      })
      .catch(console.error)
  }, [])

  return config
}
