import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { preloadReferenceData } from './api/store'
import { settingsService } from './services/settingsService'
import { getLanguage } from './i18n/translate'

document.documentElement.lang = getLanguage() // saved language applies before the first paint
preloadReferenceData().then((res) => {
  if (res?.settings) settingsService.apply(res.settings)
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
