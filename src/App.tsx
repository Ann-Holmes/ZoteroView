import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toolbar } from '@/components/layout/Toolbar'
import { CollectionTree } from '@/components/collection-tree/CollectionTree'
import { ItemTable } from '@/components/item-table/ItemTable'
import { DetailPanel } from '@/components/detail-panel/DetailPanel'
import { PDFViewer } from '@/components/pdf-viewer/PDFViewer'
import { ZoteroClientProvider } from '@/context/ZoteroContext'
import { SelectionProvider } from '@/context/SelectionContext'
import { TooltipProvider } from '@/components/ui/tooltip'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
})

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

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ZoteroClientProvider>
        <SelectionProvider>
          <TooltipProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<MainView />} />
                <Route path="/pdf/:itemKey" element={<PDFView />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </SelectionProvider>
      </ZoteroClientProvider>
    </QueryClientProvider>
  )
}

export default App
