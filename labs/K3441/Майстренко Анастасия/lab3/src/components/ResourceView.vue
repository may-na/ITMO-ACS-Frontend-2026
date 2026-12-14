<script setup>
import { ref, onBeforeUnmount, nextTick } from 'vue'
import { resource } from '../api'

const props = defineProps({ path: String, missing: String })
const data = ref(null)
const error = ref('')
const controller = new AbortController()
onBeforeUnmount(() => controller.abort())

async function load() {
  error.value = ''
  try {
    if (!props.path) error.value = props.missing
    else data.value = await resource(props.path, controller.signal)
  } catch (reason) {
    error.value = reason.response?.status === 404 ? props.missing : 'Не удалось загрузить страницу'
  }
  await nextTick()
  if (!controller.signal.aborted) document.title = document.querySelector('#page h1')?.textContent + ' · Пульс'
}
load()
</script>
<template>
  <slot v-if="data" :data="data" />
  <template v-else-if="error">
    <RouterLink class="back" to="/workouts">Все тренировки</RouterLink>
    <h1 role="alert">{{ error }}</h1>
    <button v-if="error !== missing" class="btn primary" @click="load">Повторить</button>
  </template>
  <p v-else role="status">Загрузка…</p>
</template>
