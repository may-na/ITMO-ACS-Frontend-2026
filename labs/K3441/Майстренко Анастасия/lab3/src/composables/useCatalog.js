import { reactive, computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { resource, searchWorkouts } from '../api'

export function useCatalog() {
  const route = useRoute()
  const router = useRouter()
  const filters = reactive({ q: '', type: '', level: '', duration: '' })
  const results = ref([])
  const meta = reactive({ page: 1, pages: 1, total: 0 })
  const options = ref(null)
  const pending = ref(true)
  const failed = ref(false)
  const picked = ref(null)
  const attempt = ref(0)
  const selected = computed(() => results.value.find(item => item.id === picked.value) || results.value[0])

  function go(page) {
    const query = {}
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) query[key] = value.trim()
    }
    query.page = String(page)
    return router.replace({ name: 'workouts', query })
  }

  let restoring = false
  watch(filters, () => {
    if (!restoring) go(1)
  }, { flush: 'sync' })

  watch(() => [route.query, attempt.value], ([query], previous, cleanup) => {
    if (route.name !== 'workouts') return
    restoring = true
    for (const key of Object.keys(filters)) {
      const value = typeof query[key] === 'string' ? query[key].slice(0, 120) : ''
      if (filters[key].trim() !== value) filters[key] = value
    }
    restoring = false

    const params = {}
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) params[key] = value.trim()
    }
    params.page = /^[1-9]\d{0,7}$/.test(query.page) ? Number(query.page) : 1
    const controller = new AbortController()
    const { signal } = controller
    pending.value = true
    failed.value = false
    async function load() {
      try {
        if (!options.value) options.value = await resource('/workouts/filters', signal)
        if (signal.aborted) return
        const { items, total, page, pages } = await searchWorkouts(params, signal)
        if (signal.aborted) return
        results.value = items
        Object.assign(meta, { total, page, pages })
        if (page !== params.page) go(page)
      } catch {
        if (signal.aborted) return
        failed.value = true
        results.value = []
      } finally {
        if (!signal.aborted) pending.value = false
      }
    }
    const typing = previous && query.q && query.q !== previous[0].q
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
    picked.value = null
    if (Object.values(filters).some(Boolean) || meta.page !== 1) goToStart()
    else retry()
  }

  function goToStart() {
    restoring = true
    Object.keys(filters).forEach(key => { filters[key] = '' })
    restoring = false
    go(1)
  }

  return { results, selected, filters, picked, reset, pending, failed, retry, options, meta, go }
}
