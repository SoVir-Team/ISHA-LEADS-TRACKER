import './lib/installPrompt' // must run early to catch the install prompt
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import OfflineBanner from './components/OfflineBanner.jsx'
import UpdatePrompt from './components/UpdatePrompt.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <OfflineBanner />
        <UpdatePrompt />
        <Toaster
          position="top-center"
          containerStyle={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
          toastOptions={{
            duration: 3000,
            style: {
              background: 'var(--surface)',
              color: 'var(--fg)',
              borderRadius: '999px',
              padding: '10px 16px',
              fontWeight: 600,
              fontSize: '15px',
              boxShadow: 'var(--shadow-lg), inset 0 0 0 1px var(--line)',
            },
            success: { iconTheme: { primary: 'var(--ok)', secondary: 'var(--surface)' } },
            error: { iconTheme: { primary: 'var(--bad)', secondary: 'var(--surface)' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
