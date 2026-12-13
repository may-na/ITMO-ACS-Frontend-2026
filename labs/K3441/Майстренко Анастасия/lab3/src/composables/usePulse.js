import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { session, catalog, personal } from '../api'

export const workouts = ref([])
export const articles = ref([])
export const user = ref(null)
export const message = ref('')
export const saving = ref(false)
export const findWorkout = id => workouts.value.find(item => item.id === id)
const minutes = computed(() => user.value?.history.reduce(
  (sum, entry) => sum + (findWorkout(entry.id)?.minutes || 0), 0
) || 0)

let timer
export function notify(text) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(() => { message.value = '' }, 3000)
}

export async function initialize() {
  const [library, profile] = await Promise.all([catalog(), session.restore()])
  if (!library.workouts.length) throw new Error('Пустой каталог')
  workouts.value = library.workouts
  articles.value = library.articles
  user.value = profile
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

  async function change(list, id) {
    if (!user.value) {
      await login()
      return false
    }
    if (saving.value) return false
    const owner = user.value
    const method = list === 'history' ? 'post' : owner[list].includes(id) ? 'delete' : 'put'
    saving.value = true
    try {
      const updated = await personal(method, '/' + list + '/' + id)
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

  return { user, saving, minutes, login, logout, change }
}
