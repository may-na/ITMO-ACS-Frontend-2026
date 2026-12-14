import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { session, personal } from '../api'

export const user = ref(null)
export const message = ref('')
export const saving = ref(false)
let timer
export function notify(text) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(() => { message.value = '' }, 3000)
}

export async function initialize() {
  user.value = await session.restore()
}

export function usePulse() {
  const router = useRouter()
  const route = useRoute()

  function login() {
    return router.push({ name: 'login', query: { next: route.fullPath } })
  }

  function logout() {
    session.clear()
    user.value = null
    message.value = ''
    return router.replace({ name: 'login' })
  }

  async function change(list, id, body) {
    if (!user.value) {
      await login()
      return false
    }
    if (saving.value) return false
    const owner = user.value
    const exists = list !== 'history' && owner[list].some(item =>
      item.id === id && (list === 'saved' || item.date === body.date))
    const method = list === 'history' ? 'post' : exists ? 'delete' : 'put'
    saving.value = true
    try {
      const updated = await personal(method, '/' + list + '/' + id, body)
      if (user.value !== owner) return false
      user.value = updated
      const labels = {
        saved: ['Удалено из избранного', 'Добавлено в избранное'],
        plan: ['Тренировка убрана из плана', 'Тренировка добавлена в план']
      }
      notify(list === 'history' ? 'Тренировка записана в историю' : labels[list][Number(method === 'put')])
      return true
    } catch (error) {
      if (owner !== user.value) return false
      if (error.response?.status === 401) {
        session.clear()
        user.value = null
        await router.replace({ name: 'login', query: { next: route.fullPath } })
        notify('Сеанс закончился. Войди снова.')
      } else {
        notify('Не удалось сохранить изменения. Повтори попытку.')
      }
      return false
    } finally {
      saving.value = false
    }
  }

  return { user, saving, login, logout, change }
}
