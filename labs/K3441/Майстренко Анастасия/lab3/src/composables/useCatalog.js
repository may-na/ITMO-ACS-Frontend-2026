import { reactive, computed, ref, watch } from 'vue'
import { workouts } from './usePulse'
import { searchWorkouts } from '../api'

const filters = reactive({ q: '', type: '', level: '', duration: '' })
const picked = ref(null)

export function useCatalog() {
  const results = ref(workouts.value)
  const pending = ref(false)
  const failed = ref(false)
  const attempt = ref(0)
  const selected = computed(() => results.value.find(item => item.id === picked.value) || results.value[0])

  watch(() => ({ ...filters, attempt: attempt.value }), (current, previous, cleanup) => {
    const params = {}
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) params[key] = value.trim()
    }
    // Первый список без условий уже получен при запуске приложения.
    if (!previous && !Object.keys(params).length) return

    const controller = new AbortController()
    const { signal } = controller
    pending.value = true
    failed.value = false
    async function load() {
      try {
        const items = await searchWorkouts(params, signal)
        if (signal.aborted) return
        results.value = items
        if (!Object.keys(params).length) workouts.value = items
      } catch {
        if (signal.aborted) return
        failed.value = true
        results.value = []
      } finally {
        if (!signal.aborted) pending.value = false
      }
    }
    const typing = previous && current.q && current.q !== previous.q
    const timer = setTimeout(load, typing ? 250 : 0)
    cleanup(() => {
      clearTimeout(timer)
      controller.abort()
    })
  }, { immediate: true })

  function retry() {
    attempt.value++
  }

  function reset() {
    Object.keys(filters).forEach(key => { filters[key] = '' })
    picked.value = null
    retry()
  }

  return { results, selected, filters, picked, reset, pending, failed, retry }
}
