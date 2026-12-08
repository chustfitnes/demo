import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './styles/tokens.css'
import './index.css'
import App from './App.jsx'

// Ko'p barmoqli (pinch) zoomni bloklash.
// Eslatma: avval bu yerda "touchend" ni 300ms ichida preventDefault qiluvchi kod bor
// edi — u ketma-ket tez bosishlarni (masalan "+" tugmasini 2 marta) yutib yuborardi.
// Double-tap zoom endi CSS dagi `touch-action: manipulation` orqali o'chirilgan.
document.addEventListener('touchstart', function(event) {
  if (event.touches.length > 1) {
    event.preventDefault();
  }
}, { passive: false });

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
