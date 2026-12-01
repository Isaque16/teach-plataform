import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'

import Navbar from '../shared/layout/navbar'
import AppRouter from './router/AppRoute.tsx'
import Footer from '../shared/layout/footer'
import { AuthProvider } from '~/features/auth/AuthContext'
import { ToastProvider } from '~/features/ui/ToastProvider'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <AppRouter />
            <Footer />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
