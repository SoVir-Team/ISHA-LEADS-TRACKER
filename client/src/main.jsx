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
          toastOptions={{ duration: 3000, style: { fontFamily: 'Urbanist, sans-serif', fontWeight: 600 } }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
