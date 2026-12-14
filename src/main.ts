import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import ConfirmationService from 'primevue/confirmationservice'
import Tooltip from 'primevue/tooltip'

import App from './App.vue'
import router from './router'
import { KencanaPreset } from './theme'
import { setGlobalToast } from './lib/toast'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(PrimeVue, {
  theme: {
    preset: KencanaPreset,
    options: {
      // Mode gelap hanya aktif lewat class ini, tidak ikut setelan OS (Tailwind juga terang).
      darkModeSelector: '.app-dark',
      cssLayer: { name: 'primevue', order: 'theme, base, primevue, components, utilities' },
    },
  },
})
app.use(ToastService)
setGlobalToast(app.config.globalProperties.$toast)
app.use(ConfirmationService)
app.directive('tooltip', Tooltip)

app.mount('#app')
