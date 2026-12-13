import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initialize } from './composables/usePulse'
import './composables/useTheme'

async function start() {
  const root = document.querySelector('#app')
  root.textContent = 'Загружаем тренировки…'
  try {
    await initialize()
    const app = createApp(App)
    app.use(router)
    await router.isReady()
    app.mount(root)
  } catch {
    root.textContent = 'Не удалось загрузить сайт. '
    const retry = document.createElement('button')
    retry.className = 'reset'
    retry.textContent = 'Повторить'
    retry.onclick = start
    root.append(retry)
  }
}
start()
