import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { store } from './store'
import { DialogProvider } from './context/DialogContext'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './i18n'
import App from './App.tsx'
import { initPwaInstallListener, registerPwaServiceWorker } from './utils/pwa'

initPwaInstallListener()
void registerPwaServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <DialogProvider>
          <App />
        </DialogProvider>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
