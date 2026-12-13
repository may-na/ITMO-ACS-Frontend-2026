import { createApp } from 'vue'
import { createPinia } from 'pinia'
import persist from 'pinia-plugin-persistedstate'
import 'bootstrap/dist/css/bootstrap.min.css'
import './style.css'
import router from './router'
import App from './App.vue'

const pinia = createPinia()
pinia.use(persist)
createApp(App).use(pinia).use(router).mount('#app')
