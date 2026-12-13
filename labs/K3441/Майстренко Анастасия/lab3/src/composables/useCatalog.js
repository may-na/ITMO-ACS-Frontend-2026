import { reactive, computed, ref } from 'vue'
import { workouts } from './usePulse'

const filters = reactive({ query: '', type: '', level: '', duration: '' })
const picked = ref(null)
const normalize = text => text.trim().toLowerCase().replaceAll('ё', 'е')

export function useCatalog() {
  const results = computed(() => workouts.value.filter(item => {
    const duration = item.minutes <= 20 ? 'До 20 мин' : item.minutes <= 30 ? '21–30 мин' : 'Больше 30 мин'
    const text = normalize([item.title, item.type, item.gear].join(' '))
    return text.includes(normalize(filters.query)) &&
      (!filters.type || item.type === filters.type) &&
      (!filters.level || item.level === filters.level) &&
      (!filters.duration || duration === filters.duration)
  }))
  const selected = computed(() => results.value.find(item => item.id === picked.value) || results.value[0])
  function reset() {
    Object.keys(filters).forEach(key => { filters[key] = '' })
    picked.value = null
  }
  return { results, selected, filters, picked, reset }
}
