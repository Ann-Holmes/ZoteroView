import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toolbar } from '@/components/layout/Toolbar'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
})

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center h-full p-4">
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  )
}

function MainView() {
  return (
    <AppLayout
      collectionTree={
        <>
          <Toolbar title="Library" />
          <Placeholder text="Collection Tree" />
        </>
      }
      mainContent={
        <div className="flex flex-col h-full">
          <Toolbar title="Items" />
          <Placeholder text="Item Table" />
        </div>
      }
      detailPanel={<Placeholder text="Detail Panel" />}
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
          <Placeholder text="Collection Tree" />
        </>
      }
      mainContent={<Placeholder text="PDF Viewer" />}
      detailPanel={null}
      showDetailPanel={false}
      showCollectionTree={true}
    />
  )
}

function App() {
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

export default App
