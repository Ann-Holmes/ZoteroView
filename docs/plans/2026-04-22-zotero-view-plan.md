# Zotero View — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a read-only web app for browsing a local Zotero library via the Zotero Local Web API, featuring a three-panel layout, configurable item table, detail panel, and in-browser PDF viewer.

**Architecture:** Single-page app with Vite + React + TypeScript. TanStack Query handles all data fetching and caching from the Zotero Local API (`localhost:23119/api`). shadcn/ui provides the component library. React Router manages view state (collection view vs PDF view). Layout uses three resizable panels.

**Tech Stack:** Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query v5, react-pdf (pdfjs-dist), React Router v7, Lucide React, @tanstack/react-virtual

**Design doc:** `docs/plans/2026-04-22-zotero-view-design.md`

---

## Project Structure

```
src/
├── api/
│   ├── client.ts          # Base fetch wrapper for Zotero API
│   ├── collections.ts     # Collection-related API functions
│   ├── items.ts           # Item-related API functions
│   └── types.ts           # Zotero API response types
├── components/
│   ├── layout/
│   │   ├── AppLayout.tsx       # Three-panel layout shell
│   │   ├── ResizablePanel.tsx  # Resizable panel divider
│   │   └── Toolbar.tsx         # Top toolbar
│   ├── collection-tree/
│   │   ├── CollectionTree.tsx  # Tree container
│   │   ├── CollectionNode.tsx  # Recursive tree node
│   │   └── use-collections.ts  # TanStack Query hook
│   ├── item-table/
│   │   ├── ItemTable.tsx       # Virtual table container
│   │   ├── ItemTableRow.tsx    # Single row
│   │   ├── ColumnPicker.tsx    # Column configuration popover
│   │   └── use-items.ts        # TanStack Query hook
│   ├── detail-panel/
│   │   ├── DetailPanel.tsx     # Metadata display
│   │   ├── CreatorList.tsx     # Authors/editors list
│   │   ├── TagList.tsx         # Tags display
│   │   └── AttachmentList.tsx  # Attachments with open action
│   └── pdf-viewer/
│       ├── PDFViewer.tsx       # Full PDF viewer with sidebar
│       ├── PDFSidebar.tsx      # Outline + thumbnails tabs
│       └── PDFToolbar.tsx      # Page nav, zoom controls
├── hooks/
│   ├── use-zotero-config.ts    # Read config.json
│   └── use-column-config.ts    # localStorage column preferences
├── lib/
│   ├── utils.ts                # cn() helper from shadcn
│   └── format.ts              # Date, author name formatters
├── types/
│   └── index.ts                # Shared app types
├── App.tsx
└── main.tsx
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/lib/utils.ts`, `tailwind.config.ts`
- Create: `config.json`

**Step 1: Scaffold Vite + React + TypeScript project**

Run:
```bash
npm create vite@latest . -- --template react-ts
```

Clean up generated files — remove `src/App.css`, `src/index.css` boilerplate, `public/vite.svg`.

**Step 2: Install dependencies**

```bash
npm install
npm install @tanstack/react-query react-router-dom react-pdf lucide-react
npm install @tanstack/react-virtual
npm install -D @types/react @types/react-dom
```

**Step 3: Install and init shadcn/ui**

```bash
npx shadcn@latest init -t vite
```

Choose defaults (New York style, Zinc color, CSS variables: yes).

**Step 4: Install shadcn/ui components we'll need**

```bash
npx shadcn@latest add button table separator scroll-area sheet tooltip popover checkbox input dropdown-menu tabs resizable
```

**Step 5: Configure Vite proxy for Zotero API (development)**

Edit `vite.config.ts`:
```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:23119',
        changeOrigin: true,
      },
    },
  },
})
```

This proxy lets us use relative URLs (`/api/users/...`) in development, avoiding CORS issues.

**Step 6: Create config.json**

Create `config.json` in project root (gitignored):
```json
{
  "apiBase": "/api",
  "userId": ""
}
```

Add `config.json` to `.gitignore`. Also create `config.example.json` (tracked) with the same content as a template.

**Step 7: Verify dev server starts**

Run: `npm run dev`
Expected: Vite dev server starts, blank React page renders.

**Step 8: Commit**

```bash
git add -A
git commit -m "🎉 init: scaffold Vite + React + TypeScript + shadcn/ui project"
```

---

### Task 2: Zotero API Client & Types

**Files:**
- Create: `src/api/client.ts`
- Create: `src/api/types.ts`
- Create: `src/api/collections.ts`
- Create: `src/api/items.ts`
- Test: `src/api/__tests__/client.test.ts`

**Step 1: Write failing test for API client**

Create `src/api/__tests__/client.test.ts`:
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createZoteroClient } from '../client'

// Mock config
vi.mock('../../hooks/use-zotero-config', () => ({
  useZoteroConfig: () => ({ apiBase: '/api', userId: '12345' }),
}))

describe('createZoteroClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    // Mock config.json fetch
    global.fetch = vi.fn()
  })

  it('fetches collections with correct URL', async () => {
    const mockCollections = [{ key: 'ABC', data: { name: 'Test' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      json: () => Promise.resolve(mockCollections),
      headers: new Headers({ 'total-results': '1' }),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getCollections()

    expect(global.fetch).toHaveBeenCalledWith('/api/users/12345/collections/top')
    expect(result).toEqual(mockCollections)
  })

  it('fetches items for a collection', async () => {
    const mockItems = [{ key: 'XYZ', data: { title: 'Test Item' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      json: () => Promise.resolve(mockItems),
      headers: new Headers({ 'total-results': '1' }),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getCollectionItems('ABC')

    expect(global.fetch).toHaveBeenCalledWith('/api/users/12345/collections/ABC/items/top?limit=100&format=json')
    expect(result).toEqual(mockItems)
  })

  it('fetches single item detail', async () => {
    const mockItem = { key: 'XYZ', data: { title: 'Test' } }
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      json: () => Promise.resolve(mockItem),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getItem('XYZ')

    expect(global.fetch).toHaveBeenCalledWith('/api/users/12345/items/XYZ?format=json')
    expect(result).toEqual(mockItem)
  })

  it('fetches item children (attachments/notes)', async () => {
    const mockChildren = [{ key: 'ATT1', data: { itemType: 'attachment' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      json: () => Promise.resolve(mockChildren),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getItemChildren('XYZ')

    expect(global.fetch).toHaveBeenCalledWith('/api/users/12345/items/XYZ/children?format=json')
    expect(result).toEqual(mockChildren)
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/api/__tests__/client.test.ts`
Expected: FAIL — module `../client` not found.

**Step 3: Install vitest and testing-library**

```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

Add to `vite.config.ts`:
```typescript
/// <reference types="vitest" />
export default defineConfig({
  // ... existing config
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
})
```

Create `src/test-setup.ts`:
```typescript
import '@testing-library/jest-dom'
```

**Step 4: Write API types**

Create `src/api/types.ts`:
```typescript
export interface ZoteroCollection {
  key: string
  data: {
    name: string
    parentCollection?: string
  }
}

export interface ZoteroCreator {
  creatorType: string
  firstName?: string
  lastName?: string
  name?: string  // For single-field creator types
}

export interface ZoteroItemData {
  itemType: string
  title?: string
  abstractNote?: string
  date?: string
  dateAdded?: string
  dateModified?: string
  url?: string
  DOI?: string
  [key: string]: unknown
}

export interface ZoteroItem {
  key: string
  data: ZoteroItemData & {
    creators?: ZoteroCreator[]
    tags?: Array<{ tag: string }>
    relations?: Record<string, string[]>
  }
}

export interface ZoteroAttachment extends ZoteroItem {
  data: ZoteroItemData & {
    contentType?: string
    linkMode?: string
    path?: string
    filename?: string
  }
}

export interface ZoteroConfig {
  apiBase: string
  userId: string
}
```

**Step 5: Write API client implementation**

Create `src/api/client.ts`:
```typescript
import type { ZoteroCollection, ZoteroItem, ZoteroConfig } from './types'

export function createZoteroClient(config: ZoteroConfig) {
  const { apiBase, userId } = config
  const baseUrl = `${apiBase}/users/${userId}`

  async function apiFetch<T>(path: string): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`)
    if (!res.ok) throw new Error(`Zotero API error: ${res.status} ${res.statusText}`)
    return res.json()
  }

  return {
    async getCollections(): Promise<ZoteroCollection[]> {
      return apiFetch<ZoteroCollection[]>('/collections/top?format=json')
    },

    async getSubcollections(collectionKey: string): Promise<ZoteroCollection[]> {
      return apiFetch<ZoteroCollection[]>(`/collections/${collectionKey}/collections?format=json`)
    },

    async getCollectionItems(collectionKey: string, start = 0): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(
        `/collections/${collectionKey}/items/top?limit=100&start=${start}&format=json`
      )
    },

    async getAllItems(start = 0): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(
        `/items/top?limit=100&start=${start}&format=json`
      )
    },

    async getItem(itemKey: string): Promise<ZoteroItem> {
      return apiFetch<ZoteroItem>(`/items/${itemKey}?format=json`)
    },

    async getItemChildren(itemKey: string): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(`/items/${itemKey}/children?format=json`)
    },

    async getItemTypes(): Promise<Array<{ itemType: string; localized: string }>> {
      const res = await fetch(`${apiBase}/itemTypes?format=json`)
      return res.json()
    },

    async getItemFields(): Promise<Array<{ field: string; localized: string }>> {
      const res = await fetch(`${apiBase}/itemFields?format=json`)
      return res.json()
    },
  }
}

export type ZoteroClient = ReturnType<typeof createZoteroClient>
```

**Step 6: Run tests to verify they pass**

Run: `npx vitest run src/api/__tests__/client.test.ts`
Expected: All tests PASS.

**Step 7: Commit**

```bash
git add src/api/ src/test-setup.ts vite.config.ts
git commit -m "✨ feat(api): add Zotero API client and types with tests"
```

---

### Task 3: App Layout Shell

**Files:**
- Create: `src/components/layout/AppLayout.tsx`
- Create: `src/components/layout/ResizablePanel.tsx`
- Create: `src/components/layout/Toolbar.tsx`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`

**Step 1: Create the AppLayout component**

Create `src/components/layout/AppLayout.tsx`:
```tsx
import { useState, useCallback, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AppLayoutProps {
  collectionTree: ReactNode
  mainContent: ReactNode
  detailPanel: ReactNode | null
  showDetailPanel: boolean
  showCollectionTree: boolean
}

export function AppLayout({
  collectionTree,
  mainContent,
  detailPanel,
  showDetailPanel,
  showCollectionTree,
}: AppLayoutProps) {
  const [leftWidth, setLeftWidth] = useState(240)
  const [rightWidth, setRightWidth] = useState(320)
  const [isDragging, setIsDragging] = useState<'left' | 'right' | null>(null)

  const handleMouseDown = useCallback((panel: 'left' | 'right') => {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      setIsDragging(panel)
    }
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    if (isDragging === 'left') {
      setLeftWidth(Math.max(160, Math.min(500, e.clientX)))
    } else {
      setRightWidth(Math.max(240, Math.min(600, window.innerWidth - e.clientX)))
    }
  }, [isDragging])

  const handleMouseUp = useCallback(() => {
    setIsDragging(null)
  }, [])

  return (
    <div
      className="flex flex-col h-screen bg-background text-foreground"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className={cn('flex flex-1 overflow-hidden')}>
        {/* Left Panel - Collection Tree */}
        {showCollectionTree && (
          <>
            <div
              className="border-r border-border overflow-hidden flex flex-col"
              style={{ width: leftWidth, flexShrink: 0 }}
            >
              {collectionTree}
            </div>
            <div
              className="w-1 cursor-col-resize hover:bg-accent transition-colors flex-shrink-0"
              onMouseDown={handleMouseDown('left')}
            />
          </>
        )}

        {/* Center Panel - Item Table / PDF Viewer */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {mainContent}
        </div>

        {/* Right Panel - Detail */}
        {showDetailPanel && detailPanel && (
          <>
            <div
              className="w-1 cursor-col-resize hover:bg-accent transition-colors flex-shrink-0"
              onMouseDown={handleMouseDown('right')}
            />
            <div
              className="border-l border-border overflow-y-auto flex-shrink-0"
              style={{ width: rightWidth }}
            >
              {detailPanel}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Create the Toolbar component**

Create `src/components/layout/Toolbar.tsx`:
```tsx
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useQueryClient } from '@tanstack/react-query'

interface ToolbarProps {
  title?: string
}

export function Toolbar({ title }: ToolbarProps) {
  const queryClient = useQueryClient()

  function handleRefresh() {
    queryClient.invalidateQueries()
  }

  return (
    <div className="flex items-center justify-between h-10 px-3 border-b border-border flex-shrink-0">
      <span className="text-sm font-medium text-muted-foreground">{title}</span>
      <Button variant="ghost" size="icon" onClick={handleRefresh} title="Refresh">
        <RefreshCw className="h-4 w-4" />
      </Button>
    </div>
  )
}
```

**Step 3: Wire up App.tsx with React Router and TanStack Query**

Replace `src/App.tsx`:
```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useState } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toolbar } from '@/components/layout/Toolbar'
import { CollectionTree } from '@/components/collection-tree/CollectionTree'
import { ItemTable } from '@/components/item-table/ItemTable'
import { DetailPanel } from '@/components/detail-panel/DetailPanel'
import { PDFViewer } from '@/components/pdf-viewer/PDFViewer'
import { useZoteroConfig } from '@/hooks/use-zotero-config'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
})

function App() {
  const config = useZoteroConfig()

  if (!config) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">
          No config found. Copy <code>config.example.json</code> to <code>config.json</code> and set your Zotero userID.
        </p>
      </div>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainView />} />
          <Route path="/pdf/:itemKey" element={<PDFView />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

function MainView() {
  return (
    <AppLayout
      collectionTree={
        <>
          <Toolbar title="Library" />
          <CollectionTree />
        </>
      }
      mainContent={
        <div className="flex flex-col h-full">
          <Toolbar title="Items" />
          <ItemTable />
        </div>
      }
      detailPanel={<DetailPanel />}
      showDetailPanel={true}
      showCollectionTree={true}
    />
  )
}

function PDFView() {
  return (
    <AppLayout
      collectionTree={
        <>
          <Toolbar title="Library" />
          <CollectionTree />
        </>
      }
      mainContent={<PDFViewer />}
      detailPanel={null}
      showDetailPanel={false}
      showCollectionTree={true}
    />
  )
}

export default App
```

**Step 4: Wire up main.tsx**

Replace `src/main.tsx`:
```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

**Step 5: Verify dev server renders layout**

Run: `npm run dev`
Expected: Layout renders with three panels (collection tree empty, item table empty, detail panel empty). Console may show errors about missing components — that's OK, we'll create them next.

**Step 6: Commit**

```bash
git add src/components/layout/ src/App.tsx src/main.tsx
git commit -m "✨ feat(layout): add three-panel app layout with resizable dividers"
```

---

### Task 4: Collection Tree Component

**Files:**
- Create: `src/components/collection-tree/CollectionTree.tsx`
- Create: `src/components/collection-tree/CollectionNode.tsx`
- Create: `src/components/collection-tree/use-collections.ts`
- Create: `src/context/ZoteroContext.tsx`

**Step 1: Create Zotero client context**

Create `src/context/ZoteroContext.tsx`:
```tsx
import { createContext, useContext, type ReactNode } from 'react'
import { createZoteroClient, type ZoteroClient } from '@/api/client'
import { useZoteroConfig } from '@/hooks/use-zotero-config'

const ZoteroClientContext = createContext<ZoteroClient | null>(null)

export function ZoteroClientProvider({ children }: { children: ReactNode }) {
  const config = useZoteroConfig()
  const client = config ? createZoteroClient(config) : null

  return (
    <ZoteroClientContext.Provider value={client}>
      {children}
    </ZoteroClientContext.Provider>
  )
}

export function useZoteroClient() {
  const client = useContext(ZoteroClientContext)
  if (!client) throw new Error('useZoteroClient must be used within ZoteroClientProvider')
  return client
}
```

Wrap `App.tsx` with `ZoteroClientProvider`.

**Step 2: Create use-collections hook**

Create `src/components/collection-tree/use-collections.ts`:
```tsx
import { useQuery } from '@tanstack/react-query'
import { useZoteroClient } from '@/context/ZoteroContext'

export function useCollections() {
  const client = useZoteroClient()

  return useQuery({
    queryKey: ['collections'],
    queryFn: () => client.getCollections(),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  })
}

export function useSubcollections(parentKey: string) {
  const client = useZoteroClient()

  return useQuery({
    queryKey: ['collections', parentKey, 'subcollections'],
    queryFn: () => client.getSubcollections(parentKey),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    enabled: !!parentKey,
  })
}
```

**Step 3: Create CollectionNode component**

Create `src/components/collection-tree/CollectionNode.tsx`:
```tsx
import { useState } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSubcollections } from './use-collections'
import type { ZoteroCollection } from '@/api/types'
import { useSelectedCollection } from '@/context/SelectionContext'

interface CollectionNodeProps {
  collection: ZoteroCollection
  depth: number
}

export function CollectionNode({ collection, depth }: CollectionNodeProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: subcollections } = useSubcollections(expanded ? collection.key : '')
  const hasChildren = subcollections && subcollections.length > 0
  const { selectedCollection, setSelectedCollection } = useSelectedCollection()

  const isSelected = selectedCollection === collection.key

  return (
    <div>
      <button
        className={cn(
          'w-full flex items-center gap-1 px-2 py-1 text-sm hover:bg-accent rounded-sm text-left',
          isSelected && 'bg-accent text-accent-foreground',
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => {
          setSelectedCollection(collection.key)
        }}
      >
        <span
          className="flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation()
            if (hasChildren) setExpanded(!expanded)
          }}
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
        {expanded ? (
          <FolderOpen className="h-3.5 w-3.5 flex-shrink-0" />
        ) : (
          <Folder className="h-3.5 w-3.5 flex-shrink-0" />
        )}
        <span className="truncate">{collection.data.name}</span>
      </button>
      {expanded && hasChildren && (
        <div>
          {subcollections!.map((child) => (
            <CollectionNode
              key={child.key}
              collection={child}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 4: Create SelectionContext**

Create `src/context/SelectionContext.tsx`:
```tsx
import { createContext, useContext, useState, type ReactNode } from 'react'

interface SelectionContextType {
  selectedCollection: string | null  // null = My Library (all items)
  setSelectedCollection: (key: string | null) => void
  selectedItemKey: string | null
  setSelectedItemKey: (key: string | null) => void
}

const SelectionContext = createContext<SelectionContextType | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null)

  return (
    <SelectionContext.Provider
      value={{ selectedCollection, setSelectedCollection, selectedItemKey, setSelectedItemKey }}
    >
      {children}
    </SelectionContext.Provider>
  )
}

export function useSelectedCollection() {
  const ctx = useContext(SelectionContext)
  if (!ctx) throw new Error('useSelectedCollection must be used within SelectionProvider')
  return {
    selectedCollection: ctx.selectedCollection,
    setSelectedCollection: ctx.setSelectedCollection,
  }
}

export function useSelectedItem() {
  const ctx = useContext(SelectionContext)
  if (!ctx) throw new Error('useSelectedItem must be used within SelectionProvider')
  return {
    selectedItemKey: ctx.selectedItemKey,
    setSelectedItemKey: ctx.setSelectedItemKey,
  }
}
```

**Step 5: Create CollectionTree container**

Create `src/components/collection-tree/CollectionTree.tsx`:
```tsx
import { Library } from 'lucide-react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CollectionNode } from './CollectionNode'
import { useCollections } from './use-collections'
import { useSelectedCollection } from '@/context/SelectionContext'
import { cn } from '@/lib/utils'

export function CollectionTree() {
  const { data: collections, isLoading, error } = useCollections()
  const { selectedCollection, setSelectedCollection } = useSelectedCollection()

  if (isLoading) return <div className="p-3 text-sm text-muted-foreground">Loading...</div>
  if (error) return <div className="p-3 text-sm text-destructive">Failed to load collections</div>

  return (
    <ScrollArea className="flex-1">
      <div className="p-1">
        {/* My Library root */}
        <button
          className={cn(
            'w-full flex items-center gap-1.5 px-2 py-1 text-sm hover:bg-accent rounded-sm',
            selectedCollection === null && 'bg-accent text-accent-foreground',
          )}
          onClick={() => setSelectedCollection(null)}
        >
          <Library className="h-3.5 w-3.5 flex-shrink-0" />
          <span>My Library</span>
        </button>

        {collections?.map((collection) => (
          <CollectionNode
            key={collection.key}
            collection={collection}
            depth={1}
          />
        ))}
      </div>
    </ScrollArea>
  )
}
```

**Step 6: Create use-zotero-config hook**

Create `src/hooks/use-zotero-config.ts`:
```tsx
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
```

**Step 7: Wrap App with providers**

Update `src/App.tsx` — wrap content with `ZoteroClientProvider` and `SelectionProvider` (inside `QueryClientProvider`).

**Step 8: Move config.json to public/**

Move `config.json` and `config.example.json` to `public/` so Vite can serve them. Update `.gitignore` to ignore `public/config.json` but track `public/config.example.json`.

**Step 9: Verify in browser**

Run: `npm run dev`
Expected: Collection tree loads from Zotero API, shows "My Library" and collections with folder icons. Clicking a collection highlights it.

**Step 10: Commit**

```bash
git add src/context/ src/components/collection-tree/ src/hooks/
git commit -m "✨ feat(collections): add collection tree with recursive subcollections"
```

---

### Task 5: Item Table Component

**Files:**
- Create: `src/components/item-table/ItemTable.tsx`
- Create: `src/components/item-table/ItemTableRow.tsx`
- Create: `src/components/item-table/ColumnPicker.tsx`
- Create: `src/components/item-table/use-items.ts`
- Create: `src/hooks/use-column-config.ts`
- Create: `src/lib/format.ts`

**Step 1: Create format utilities**

Create `src/lib/format.ts`:
```typescript
import type { ZoteroItem, ZoteroCreator } from '@/api/types'

export function formatCreatorName(creator: ZoteroCreator): string {
  if (creator.name) return creator.name
  return [creator.lastName, creator.firstName].filter(Boolean).join(', ')
}

export function getFirstAuthor(item: ZoteroItem): string {
  const creators = item.data.creators
  if (!creators || creators.length === 0) return ''
  return formatCreatorName(creators[0])
}

export function getYear(item: ZoteroItem): string {
  const date = item.data.date
  if (!date) return ''
  const match = date.match(/\d{4}/)
  return match ? match[0] : date
}

export function getJournalOrPublisher(item: ZoteroItem): string {
  const fields = item.data
  return (fields as Record<string, string>).publicationTitle
    || (fields as Record<string, string>).journalAbbreviation
    || (fields as Record<string, string>).publisher
    || ''
}
```

**Step 2: Create column config hook**

Create `src/hooks/use-column-config.ts`:
```typescript
import { useState, useEffect } from 'react'

export interface ColumnDef {
  key: string
  label: string
  visible: boolean
}

const DEFAULT_COLUMNS: ColumnDef[] = [
  { key: 'title', label: 'Title', visible: true },
  { key: 'firstAuthor', label: 'Author', visible: true },
  { key: 'year', label: 'Year', visible: true },
  { key: 'itemType', label: 'Type', visible: true },
  { key: 'journal', label: 'Journal / Publisher', visible: true },
  { key: 'dateAdded', label: 'Date Added', visible: false },
]

const STORAGE_KEY = 'zotero-view-columns'

export function useColumnConfig() {
  const [columns, setColumns] = useState<ColumnDef[]>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ColumnDef[]
        // Merge with defaults to handle new columns added in updates
        const defaultKeys = DEFAULT_COLUMNS.map((c) => c.key)
        const merged = DEFAULT_COLUMNS.map((dc) => {
          const storedCol = parsed.find((p) => p.key === dc.key)
          return storedCol ? { ...dc, visible: storedCol.visible } : dc
        })
        // Add any user-added columns not in defaults
        parsed.forEach((p) => {
          if (!defaultKeys.includes(p.key)) merged.push(p)
        })
        return merged
      } catch {
        return DEFAULT_COLUMNS
      }
    }
    return DEFAULT_COLUMNS
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columns))
  }, [columns])

  const visibleColumns = columns.filter((c) => c.visible)
  const toggleColumn = (key: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
    )
  }

  return { columns, visibleColumns, toggleColumn }
}
```

**Step 3: Create use-items hook**

Create `src/components/item-table/use-items.ts`:
```tsx
import { useQuery } from '@tanstack/react-query'
import { useZoteroClient } from '@/context/ZoteroContext'
import { useSelectedCollection } from '@/context/SelectionContext'

export function useItems() {
  const client = useZoteroClient()
  const { selectedCollection } = useSelectedCollection()

  return useQuery({
    queryKey: selectedCollection
      ? ['items', 'collection', selectedCollection]
      : ['items', 'all'],
    queryFn: () =>
      selectedCollection
        ? client.getCollectionItems(selectedCollection)
        : client.getAllItems(),
    staleTime: 15_000,
    gcTime: 5 * 60_000,
  })
}
```

**Step 4: Create ItemTableRow**

Create `src/components/item-table/ItemTableRow.tsx`:
```tsx
import { cn } from '@/lib/utils'
import type { ZoteroItem } from '@/api/types'
import type { ColumnDef } from '@/hooks/use-column-config'
import { getFirstAuthor, getYear, getJournalOrPublisher } from '@/lib/format'
import { useSelectedItem } from '@/context/SelectionContext'
import { useNavigate } from 'react-router-dom'

interface ItemTableRowProps {
  item: ZoteroItem
  columns: ColumnDef[]
  onDoubleClick: () => void
}

function getCellValue(item: ZoteroItem, key: string): string {
  switch (key) {
    case 'title':
      return item.data.title || '(Untitled)'
    case 'firstAuthor':
      return getFirstAuthor(item)
    case 'year':
      return getYear(item)
    case 'itemType':
      return item.data.itemType
    case 'journal':
      return getJournalOrPublisher(item)
    case 'dateAdded':
      return item.data.dateAdded || ''
    default:
      return ''
  }
}

export function ItemTableRow({ item, columns, onDoubleClick }: ItemTableRowProps) {
  const { selectedItemKey, setSelectedItemKey } = useSelectedItem()
  const isSelected = selectedItemKey === item.key

  return (
    <div
      className={cn(
        'flex items-center px-3 py-1.5 text-sm border-b border-border cursor-pointer',
        'hover:bg-accent/50',
        isSelected && 'bg-accent',
      )}
      onClick={() => setSelectedItemKey(item.key)}
      onDoubleClick={onDoubleClick}
    >
      {columns.map((col) => (
        <div
          key={col.key}
          className="truncate mr-4"
          style={{ minWidth: col.key === 'title' ? 200 : 80, flex: col.key === 'title' ? 1 : undefined }}
        >
          {col.key === 'title' ? (
            <span className="font-medium">{getCellValue(item, col.key)}</span>
          ) : (
            <span className="text-muted-foreground">{getCellValue(item, col.key)}</span>
          )}
        </div>
      ))}
    </div>
  )
}
```

**Step 5: Create ColumnPicker**

Create `src/components/item-table/ColumnPicker.tsx`:
```tsx
import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Checkbox } from '@/components/ui/checkbox'
import type { ColumnDef } from '@/hooks/use-column-config'

interface ColumnPickerProps {
  columns: ColumnDef[]
  onToggle: (key: string) => void
}

export function ColumnPicker({ columns, onToggle }: ColumnPickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" title="Configure columns">
          <Settings2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48">
        <div className="space-y-2">
          <p className="text-sm font-medium">Columns</p>
          {columns.map((col) => (
            <label key={col.key} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={col.visible}
                onCheckedChange={() => onToggle(col.key)}
              />
              {col.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
```

**Step 6: Create ItemTable**

Create `src/components/item-table/ItemTable.tsx`:
```tsx
import { ScrollArea } from '@/components/ui/scroll-area'
import { ItemTableRow } from './ItemTableRow'
import { ColumnPicker } from './ColumnPicker'
import { useItems } from './use-items'
import { useColumnConfig } from '@/hooks/use-column-config'
import { useSelectedItem } from '@/context/SelectionContext'
import { useNavigate } from 'react-router-dom'
import { useZoteroClient } from '@/context/ZoteroContext'

export function ItemTable() {
  const { data: items, isLoading, error } = useItems()
  const { visibleColumns, columns, toggleColumn } = useColumnConfig()
  const { selectedItemKey, setSelectedItemKey } = useSelectedItem()
  const navigate = useNavigate()
  const client = useZoteroClient()

  function handleRowDoubleClick(itemKey: string) {
    // Try to open the first PDF attachment
    openAttachment(itemKey)
  }

  async function openAttachment(itemKey: string) {
    try {
      const children = await client.getItemChildren(itemKey)
      // Priority: PDF > snapshot > URL
      const pdfAttachment = children.find(
        (c) => c.data.contentType === 'application/pdf'
      )
      const snapshot = children.find(
        (c) => c.data.itemType === 'attachment' && c.data.linkMode === 'linked_file'
      )

      if (pdfAttachment) {
        navigate(`/pdf/${itemKey}`)
      } else if (snapshot) {
        // Open snapshot in new tab
        window.open(snapshot.data.url, '_blank')
      } else {
        // Fallback: navigate to the item's URL
        const item = await client.getItem(itemKey)
        if (item.data.url) {
          window.open(item.data.url, '_blank')
        }
      }
    } catch (err) {
      console.error('Failed to open attachment:', err)
    }
  }

  return (
    <div className="flex flex-col flex-1">
      {/* Column header row */}
      <div className="flex items-center px-3 py-1.5 text-xs font-medium text-muted-foreground border-b border-border bg-muted/30">
        {visibleColumns.map((col) => (
          <div
            key={col.key}
            className="truncate mr-4"
            style={{ minWidth: col.key === 'title' ? 200 : 80, flex: col.key === 'title' ? 1 : undefined }}
          >
            {col.label}
          </div>
        ))}
        <div className="ml-auto">
          <ColumnPicker columns={columns} onToggle={toggleColumn} />
        </div>
      </div>

      {/* Items */}
      <ScrollArea className="flex-1">
        {isLoading && (
          <div className="p-4 text-sm text-muted-foreground">Loading items...</div>
        )}
        {error && (
          <div className="p-4 text-sm text-destructive">Failed to load items</div>
        )}
        {items && items.length === 0 && (
          <div className="p-4 text-sm text-muted-foreground">No items</div>
        )}
        {items?.map((item) => (
          <ItemTableRow
            key={item.key}
            item={item}
            columns={visibleColumns}
            onDoubleClick={() => handleRowDoubleClick(item.key)}
          />
        ))}
      </ScrollArea>
    </div>
  )
}
```

**Step 7: Verify in browser**

Run: `npm run dev`
Expected: Clicking a collection loads its items in the table. Column picker opens and toggles columns. Double-clicking an item triggers navigation to PDF view (will 404 for now).

**Step 8: Commit**

```bash
git add src/components/item-table/ src/hooks/use-column-config.ts src/lib/format.ts
git commit -m "✨ feat(items): add item table with configurable columns"
```

---

### Task 6: Detail Panel Component

**Files:**
- Create: `src/components/detail-panel/DetailPanel.tsx`
- Create: `src/components/detail-panel/CreatorList.tsx`
- Create: `src/components/detail-panel/TagList.tsx`
- Create: `src/components/detail-panel/AttachmentList.tsx`

**Step 1: Create CreatorList**

Create `src/components/detail-panel/CreatorList.tsx`:
```tsx
import type { ZoteroCreator } from '@/api/types'
import { formatCreatorName } from '@/lib/format'

interface CreatorListProps {
  creators?: ZoteroCreator[]
}

export function CreatorList({ creators }: CreatorListProps) {
  if (!creators || creators.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Creators</h3>
      {creators.map((creator, i) => (
        <p key={i} className="text-sm">
          <span className="text-muted-foreground mr-1">{creator.creatorType}:</span>
          {formatCreatorName(creator)}
        </p>
      ))}
    </div>
  )
}
```

**Step 2: Create TagList**

Create `src/components/detail-panel/TagList.tsx`:
```tsx
interface TagListProps {
  tags?: Array<{ tag: string }>
}

export function TagList({ tags }: TagListProps) {
  if (!tags || tags.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Tags</h3>
      <div className="flex flex-wrap gap-1">
        {tags.map((t, i) => (
          <span
            key={i}
            className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-secondary text-secondary-foreground"
          >
            {t.tag}
          </span>
        ))}
      </div>
    </div>
  )
}
```

**Step 3: Create AttachmentList**

Create `src/components/detail-panel/AttachmentList.tsx`:
```tsx
import { useQuery } from '@tanstack/react-query'
import { FileText, Globe, Link as LinkIcon } from 'lucide-react'
import { useZoteroClient } from '@/context/ZoteroContext'
import type { ZoteroItem } from '@/api/types'

interface AttachmentListProps {
  itemKey: string
}

export function AttachmentList({ itemKey }: AttachmentListProps) {
  const client = useZoteroClient()
  const { data: children } = useQuery({
    queryKey: ['items', itemKey, 'children'],
    queryFn: () => client.getItemChildren(itemKey),
    staleTime: 30_000,
  })

  if (!children || children.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Attachments</h3>
      {children.map((child) => {
        const isPDF = child.data.contentType === 'application/pdf'
        const isSnapshot = child.data.linkMode === 'linked_file'
        return (
          <div key={child.key} className="flex items-center gap-1.5 text-sm text-primary/80">
            {isPDF ? (
              <FileText className="h-3.5 w-3.5 flex-shrink-0" />
            ) : isSnapshot ? (
              <Globe className="h-3.5 w-3.5 flex-shrink-0" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5 flex-shrink-0" />
            )}
            <span className="truncate">
              {(child.data as Record<string, string>).title || (child.data as Record<string, string>).filename || 'Attachment'}
            </span>
          </div>
        )
      })}
    </div>
  )
}
```

**Step 4: Create DetailPanel**

Create `src/components/detail-panel/DetailPanel.tsx`:
```tsx
import { useQuery } from '@tanstack/react-query'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CreatorList } from './CreatorList'
import { TagList } from './TagList'
import { AttachmentList } from './AttachmentList'
import { useSelectedItem } from '@/context/SelectionContext'
import { useZoteroClient } from '@/context/ZoteroContext'

export function DetailPanel() {
  const { selectedItemKey } = useSelectedItem()
  const client = useZoteroClient()

  const { data: item, isLoading } = useQuery({
    queryKey: ['items', selectedItemKey, 'detail'],
    queryFn: () => client.getItem(selectedItemKey!),
    enabled: !!selectedItemKey,
    staleTime: 30_000,
  })

  if (!selectedItemKey) {
    return (
      <div className="flex items-center justify-center h-full p-4">
        <p className="text-sm text-muted-foreground">Select an item to view details</p>
      </div>
    )
  }

  if (isLoading) {
    return <div className="p-4 text-sm text-muted-foreground">Loading...</div>
  }

  if (!item) return null

  const fields = item.data as Record<string, unknown>
  // Standard display fields
  const skipKeys = new Set([
    'key', 'itemType', 'creators', 'tags', 'relations', 'collections',
    'title', 'abstractNote', 'date', 'url', 'DOI',
    'dateAdded', 'dateModified', 'path', 'contentType', 'linkMode', 'filename',
  ])

  const otherFields = Object.entries(fields).filter(
    ([key, val]) => !skipKeys.has(key) && typeof val === 'string' && val.length > 0
  )

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Title */}
        <div>
          <h2 className="text-base font-semibold leading-tight">{item.data.title || '(Untitled)'}</h2>
          <p className="text-xs text-muted-foreground mt-1">{item.data.itemType}</p>
        </div>

        <Separator />

        {/* Abstract */}
        {item.data.abstractNote && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground uppercase mb-1">Abstract</h3>
            <p className="text-sm leading-relaxed">{item.data.abstractNote}</p>
          </div>
        )}

        {/* Creators */}
        <CreatorList creators={item.data.creators} />

        {/* Dynamic Fields */}
        {otherFields.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-muted-foreground uppercase">Details</h3>
            {otherFields.map(([key, val]) => (
              <div key={key}>
                <span className="text-xs text-muted-foreground capitalize">{key}</span>
                <p className="text-sm">{String(val)}</p>
              </div>
            ))}
          </div>
        )}

        <Separator />

        {/* Tags */}
        <TagList tags={item.data.tags} />

        <Separator />

        {/* Attachments */}
        <AttachmentList itemKey={item.key} />

        {/* URL */}
        {item.data.url && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground uppercase mb-1">URL</h3>
            <a
              href={item.data.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline break-all"
            >
              {item.data.url}
            </a>
          </div>
        )}

        {/* DOI */}
        {item.data.DOI && (
          <div>
            <span className="text-xs text-muted-foreground">DOI</span>
            <p className="text-sm">{item.data.DOI}</p>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}
```

**Step 5: Verify in browser**

Run: `npm run dev`
Expected: Clicking an item shows its metadata in the right panel — title, creators, abstract, tags, attachments, and dynamic fields.

**Step 6: Commit**

```bash
git add src/components/detail-panel/
git commit -m "✨ feat(detail): add item detail panel with metadata display"
```

---

### Task 7: PDF Viewer Component

**Files:**
- Create: `src/components/pdf-viewer/PDFViewer.tsx`
- Create: `src/components/pdf-viewer/PDFSidebar.tsx`
- Create: `src/components/pdf-viewer/PDFToolbar.tsx`

**Step 1: Create PDFSidebar**

Create `src/components/pdf-viewer/PDFSidebar.tsx`:
```tsx
import { useState } from 'react'
import { Document, Outline, Thumbnail } from 'react-pdf'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface PDFSidebarProps {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
  className?: string
}

export function PDFSidebar({ file, currentPage, onPageChange, className }: PDFSidebarProps) {
  return (
    <div className={cn('w-56 border-r border-border flex-shrink-0 flex flex-col', className)}>
      <Tabs defaultValue="outline" className="flex flex-col flex-1">
        <TabsList className="w-full rounded-none border-b">
          <TabsTrigger value="outline" className="flex-1 text-xs">Outline</TabsTrigger>
          <TabsTrigger value="thumbnails" className="flex-1 text-xs">Pages</TabsTrigger>
        </TabsList>
        <TabsContent value="outline" className="flex-1 overflow-hidden m-0">
          <ScrollArea className="h-full">
            <Document file={file}>
              <Outline
                onItemClick={({ pageNumber }: { pageNumber: number }) =>
                  onPageChange(pageNumber)
                }
              />
            </Document>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="thumbnails" className="flex-1 overflow-hidden m-0">
          <ScrollArea className="h-full p-2 space-y-2">
            <ThumbnailList file={file} currentPage={currentPage} onPageChange={onPageChange} />
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ThumbnailList({
  file,
  currentPage,
  onPageChange,
}: {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
}) {
  const [numPages, setNumPages] = useState(0)

  return (
    <Document
      file={file}
      onLoadSuccess={({ numPages }) => setNumPages(numPages)}
    >
      {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
        <button
          key={pageNum}
          className={cn(
            'block mx-auto rounded border-2 transition-colors',
            currentPage === pageNum
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30',
          )}
          onClick={() => onPageChange(pageNum)}
        >
          <Thumbnail pageNumber={pageNum} width={140} />
        </button>
      ))}
    </Document>
  )
}
```

**Step 2: Create PDFToolbar**

Create `src/components/pdf-viewer/PDFToolbar.tsx`:
```tsx
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, ArrowLeft, PanelLeftClose, PanelLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PDFToolbarProps {
  currentPage: number
  numPages: number
  scale: number
  onPageChange: (page: number) => void
  onZoomIn: () => void
  onZoomOut: () => void
  onBack: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

export function PDFToolbar({
  currentPage,
  numPages,
  scale,
  onPageChange,
  onZoomIn,
  onZoomOut,
  onBack,
  sidebarOpen,
  onToggleSidebar,
}: PDFToolbarProps) {
  return (
    <div className="flex items-center gap-1 h-10 px-3 border-b border-border bg-background flex-shrink-0">
      <Button variant="ghost" size="icon" onClick={onBack} title="Back to items">
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="w-px h-5 bg-border mx-1" />
      <Button variant="ghost" size="icon" onClick={onToggleSidebar} title="Toggle sidebar">
        {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
      </Button>
      <div className="flex-1" />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="text-sm tabular-nums min-w-[60px] text-center">
        {currentPage} / {numPages}
      </span>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= numPages}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
      <div className="w-px h-5 bg-border mx-1" />
      <Button variant="ghost" size="icon" onClick={onZoomOut} title="Zoom out">
        <ZoomOut className="h-4 w-4" />
      </Button>
      <span className="text-sm tabular-nums min-w-[50px] text-center">
        {Math.round(scale * 100)}%
      </span>
      <Button variant="ghost" size="icon" onClick={onZoomIn} title="Zoom in">
        <ZoomIn className="h-4 w-4" />
      </Button>
    </div>
  )
}
```

**Step 3: Create PDFViewer**

Create `src/components/pdf-viewer/PDFViewer.tsx`:
```tsx
import { useState, useCallback, useEffect, useMemo } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ScrollArea } from '@/components/ui/scroll-area'
import { PDFToolbar } from './PDFToolbar'
import { PDFSidebar } from './PDFSidebar'
import { useZoteroClient } from '@/context/ZoteroContext'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export function PDFViewer() {
  const { itemKey } = useParams<{ itemKey: string }>()
  const navigate = useNavigate()
  const client = useZoteroClient()

  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Fetch item children to find PDF attachment
  const { data: children, isLoading } = useQuery({
    queryKey: ['items', itemKey, 'children'],
    queryFn: () => client.getItemChildren(itemKey!),
    enabled: !!itemKey,
  })

  // Get PDF file URL from attachment
  const pdfFileUrl = useMemo(() => {
    if (!children) return null
    const pdfAttachment = children.find(
      (c) => c.data.contentType === 'application/pdf'
    )
    if (!pdfAttachment) return null
    // Try the Zotero API file endpoint
    return `/api/users/${client ? '' : ''}/items/${pdfAttachment.key}/file`
  }, [children])

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        setCurrentPage((p) => Math.max(1, p - 1))
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        setCurrentPage((p) => Math.min(numPages, p + 1))
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        setScale((s) => Math.min(3, s + 0.1))
      } else if (e.key === '-') {
        e.preventDefault()
        setScale((s) => Math.max(0.3, s - 0.1))
      } else if (e.key === 'Escape') {
        navigate('/')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [numPages, navigate])

  if (isLoading) return <div className="flex items-center justify-center h-full">Loading...</div>
  if (!pdfFileUrl) return <div className="flex items-center justify-center h-full text-muted-foreground">No PDF attachment found</div>

  return (
    <div className="flex flex-col h-full">
      <PDFToolbar
        currentPage={currentPage}
        numPages={numPages}
        scale={scale}
        onPageChange={setCurrentPage}
        onZoomIn={() => setScale((s) => Math.min(3, s + 0.1))}
        onZoomOut={() => setScale((s) => Math.max(0.3, s - 0.1))}
        onBack={() => navigate('/')}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <PDFSidebar
            file={pdfFileUrl}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
          />
        )}
        <ScrollArea className="flex-1 flex justify-center p-4">
          <Document file={pdfFileUrl} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
            <Page pageNumber={currentPage} scale={scale} />
          </Document>
        </ScrollArea>
      </div>
    </div>
  )
}
```

**Step 4: Verify in browser**

Run: `npm run dev`
Expected: Double-clicking an item with a PDF attachment navigates to `/pdf/:itemKey` and shows the PDF viewer with toolbar, sidebar with outline/thumbnails tabs. Keyboard shortcuts work (arrow keys for pages, +/- for zoom, Escape to go back).

**Note:** PDF file serving through the Zotero Local API may need adjustment depending on whether the API serves file content at `/items/{key}/file`. If not, we'll need to add a Vite plugin or proxy to serve files from Zotero's storage directory. This will be addressed during integration testing.

**Step 5: Commit**

```bash
git add src/components/pdf-viewer/
git commit -m "✨ feat(pdf): add PDF viewer with outline and thumbnail sidebar"
```

---

### Task 8: Integration & Polish

**Files:**
- Modify: various files for final integration
- Create: `public/config.example.json`

**Step 1: Ensure all providers are properly nested**

Verify `src/App.tsx` wraps components in correct order:
1. `QueryClientProvider`
2. `ZoteroClientProvider`
3. `SelectionProvider`
4. `BrowserRouter`

**Step 2: Add loading and error states**

Ensure each major section has proper loading indicators and error messages:
- Collection tree: spinner + error with retry
- Item table: skeleton rows or loading indicator
- Detail panel: empty state when no item selected
- PDF viewer: loading spinner while PDF renders

**Step 3: Add Vite proxy configuration for file serving**

Update `vite.config.ts` to also proxy file requests:
```typescript
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:23119',
      changeOrigin: true,
    },
  },
},
```

**Step 4: Final E2E test in browser**

Manual test checklist:
- [ ] Config loads from `config.json`
- [ ] Collection tree renders with "My Library" root
- [ ] Clicking a collection loads its items
- [ ] Item table shows correct columns
- [ ] Column picker toggles columns and persists to localStorage
- [ ] Clicking an item shows detail panel
- [ ] Double-clicking an item with PDF opens PDF viewer
- [ ] PDF sidebar shows outline and thumbnails
- [ ] PDF toolbar: page nav, zoom, back button
- [ ] Keyboard shortcuts work in PDF viewer
- [ ] Refresh button reloads data
- [ ] Window focus triggers refetch

**Step 5: Commit**

```bash
git add -A
git commit -m "🦄 refactor: integration and polish"
```

---

### Task 9: Final Cleanup

**Step 1: Remove unused boilerplate files**

Clean up any leftover Vite template files (`src/assets/`, unused SVGs).

**Step 2: Verify build works**

Run: `npm run build`
Expected: Production build completes without errors.

**Step 3: Commit**

```bash
git add -A
git commit -m "🐳 chore: final cleanup"
```
