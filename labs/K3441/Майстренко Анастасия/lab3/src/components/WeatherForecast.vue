<script setup>
import { ref, watch } from 'vue'
import { forecast } from '../api'

const cities = {
  'Санкт-Петербург': [59.94, 30.31],
  'Москва': [55.75, 37.62],
  'Казань': [55.79, 49.12]
}
const saved = sessionStorage.getItem('pulse-city')
const city = ref(Object.hasOwn(cities, saved) ? saved : 'Санкт-Петербург')
const days = ref([])
const attempt = ref(0)
const state = ref('loading')

watch([city, attempt], async ([name], previous, cleanup) => {
  const request = new AbortController()
  cleanup(() => request.abort())
  state.value = 'loading'
  sessionStorage.setItem('pulse-city', name)
  try {
    const results = await forecast(cities[name], request.signal)
    if (request.signal.aborted) return
    days.value = results
    state.value = 'ready'
  } catch {
    if (!request.signal.aborted) state.value = 'error'
  }
}, { immediate: true })
</script>
<template>
  <section class="forecast" aria-labelledby="weather-title">
    <div class="forecast-title">
      <h2 id="weather-title">Погода для прогулки</h2>
      <select v-model="city" class="form-select" aria-label="Город для прогноза">
        <option v-for="name in Object.keys(cities)" :key="name">{{ name }}</option>
      </select>
    </div>
    <div class="days" aria-live="polite">
      <span v-if="state === 'loading'">Загружаем прогноз…</span>
      <div v-else-if="state === 'error'">Прогноз сейчас недоступен.
        <button class="reset" @click="attempt++">Повторить</button>
      </div>
      <template v-else>
        <div v-for="day in days" :key="day.day" class="day">
          <span>{{ day.label }}</span><strong>{{ day.temperature }} °C</strong><small>Осадки {{ day.chance }}%</small>
        </div>
      </template>
    </div>
    <a class="source" href="https://open-meteo.com/" target="_blank" rel="noopener">Прогноз Open-Meteo</a>
  </section>
</template>
