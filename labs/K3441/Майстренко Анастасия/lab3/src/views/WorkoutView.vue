<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePulse } from '../composables/usePulse'
import Bookmark from '../components/Bookmark.vue'
import WorkoutInfo from '../components/WorkoutInfo.vue'

import ResourceView from '../components/ResourceView.vue'
const route = useRoute()
const id = route.params.id
const path = /^[a-z0-9-]+$/.test(id) && id !== 'filters' ? '/workouts/' + id : ''
const router = useRouter()
const { user, login, change, saving } = usePulse()
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Moscow' })
const inPlan = day => user.value?.plan.some(item => item.id === id && item.date === day)
const day = ref(inPlan(route.query.date) ? route.query.date : today)
const planned = computed(() => inPlan(day.value))
const field = ref(null)
const error = ref(false)

function schedule() {
  if (planned.value || field.value.reportValidity()) change('plan', id, { date: day.value })
}
const video = ref(null)
const dialog = ref(null)
const done = ref(null)

function confirm() {
  video.value.pause()
  if (!user.value) return login()
  error.value = false
  dialog.value.showModal()
}
async function finish() {
  const date = planned.value ? day.value : null
  const key = `finish:${user.value.id}:${id}:${date}`
  const operationId = sessionStorage.getItem(key) || crypto.randomUUID()
  sessionStorage.setItem(key, operationId)
  if (await change('history', id, { date, operationId })) {
    sessionStorage.removeItem(key)
    dialog.value?.close()
    await router.push('/plan')
  } else error.value = true
}
</script>
<template>
  <ResourceView :path="path" missing="Тренировка не найдена" v-slot="{ data: item }">
    <RouterLink class="back" to="/workouts">Все тренировки</RouterLink>
    <div class="row gy-4 gx-lg-5">
      <div class="col-lg-7">
        <h1>{{ item.title }}</h1>
        <WorkoutInfo class="mb-3" :item="item" />
        <figure>
          <video ref="video" controls playsinline muted preload="metadata" :poster="'/images/' + item.id + '.webp'"
            :aria-label="item.video" aria-describedby="demo-description">
            <source :src="'/video/' + item.id + '.mp4'" type="video/mp4">
          </video>
          <figcaption id="demo-description">Видео без звука · {{ item.demo }}</figcaption>
        </figure>
      </div>
      <div class="col-lg-5">
        <div class="d-flex align-items-center justify-content-between">
          <h2>Программа · {{ item.minutes }} мин</h2><Bookmark :item="item" />
        </div>
        <p class="mt-2">{{ item.description }}</p>
        <ol class="steps list-unstyled">
          <li v-for="[time, title, text] in item.steps" :key="title">
            <strong>{{ title }}</strong><span>{{ time }} мин</span><p>{{ text }}</p>
          </li>
        </ol>
        <label class="date-field">Дата в плане · МСК
          <input ref="field" v-model="day" type="date" class="form-control" :min="today" required>
        </label>
        <div class="actions">
          <button ref="done" class="btn primary" @click="confirm">Завершить тренировку</button>
          <button class="btn btn-outline-light" :disabled="saving" @click="schedule">
            {{ planned ? 'Убрать из плана' : 'Добавить в план' }}
          </button>
        </div>
      </div>
    </div>
    <dialog ref="dialog" aria-labelledby="finish-title" aria-describedby="finish-text"
      @cancel="saving && $event.preventDefault()" @close="done?.focus()">
      <h2 id="finish-title">Завершить тренировку?</h2>
      <p id="finish-text">В историю попадёт «{{ item.title }}» — {{ item.minutes }} мин.
        <span v-if="planned">Из плана уйдёт занятие на {{ day.split('-').reverse().join('.') }}.</span>
      </p>
      <p v-if="error" role="alert">Не удалось подтвердить запись. Повтори попытку или обнови страницу.</p>
      <div class="actions">
        <button class="btn primary" :disabled="saving" @click="finish">Завершить</button>
        <button autofocus class="btn btn-outline-light" :disabled="saving" @click="dialog.close()">Вернуться</button>
      </div>
    </dialog>
  </ResourceView>
</template>
<style scoped>
dialog { max-width: min(94%, 490px); padding: 1.6rem; color: var(--text); background: var(--field); border: 1px solid var(--line); border-radius: .8rem; }
dialog::backdrop { background: rgb(0 0 0 / 70%); }
</style>
