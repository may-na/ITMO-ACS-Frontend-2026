import { ref, watch } from 'vue'

const key = 'pulse-theme'
const system = matchMedia('(prefers-color-scheme: dark)')
const dark = ref(localStorage.getItem(key) ? localStorage.getItem(key) === 'dark' : system.matches)
system.addEventListener('change', () => {
  if (!localStorage.getItem(key)) dark.value = system.matches
})
watch(dark, enabled => {
  document.documentElement.dataset.bsTheme = enabled ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]').content = enabled ? '#090909' : '#f7f8f4'
}, { immediate: true })

export function useTheme() {
  function toggle() {
    dark.value = !dark.value
    localStorage.setItem(key, dark.value ? 'dark' : 'light')
  }
  return { dark, toggle }
}
