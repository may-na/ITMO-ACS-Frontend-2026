<script setup>
import { ref, nextTick } from 'vue'
import { useCatalog } from '../composables/useCatalog'
import { workouts } from '../composables/usePulse'
import Icon from '../components/Icon.vue'
import WorkoutInfo from '../components/WorkoutInfo.vue'
import WorkoutRow from '../components/WorkoutRow.vue'

const { results, selected, filters, picked, reset, pending, failed, retry } = useCatalog()
const search = ref(null)
const feature = ref(null)
const options = key => [...new Set(workouts.value.map(item => item[key]))]
const controls = [
  { key: 'type', title: 'Тип тренировки', all: 'Все типы', values: options('type') },
  { key: 'level', title: 'Уровень', all: 'Все уровни', values: options('level') },
  { key: 'duration', title: 'Длительность', all: 'Любая', values: ['short', 'medium', 'long'] }
]
const durations = { short: 'До 20 мин', medium: '21–30 мин', long: 'Больше 30 мин' }
async function select(item) {
  picked.value = item.id
  await nextTick()
  if (matchMedia('(max-width: 899px)').matches) feature.value.scrollIntoView({ block: 'nearest' })
}
</script>
<template>
  <div class="heading">
    <h1>Выбери тренировку</h1>
    <label class="search">
      <span class="visually-hidden">Поиск тренировок</span><Icon name="search" />
      <input v-model="filters.q" ref="search" type="search" maxlength="120" class="form-control" placeholder="Поиск" aria-controls="results">
    </label>
  </div>
  <form class="filters" aria-label="Фильтры" aria-controls="results" @submit.prevent @reset.prevent="reset">
    <div v-for="field in controls" :key="field.key" class="filter">
      <label :for="field.key">{{ field.title }}</label>
      <select :id="field.key" v-model="filters[field.key]" class="form-select">
        <option value="">{{ field.all }}</option>
        <option v-for="value in field.values" :key="value" :value="value">{{ durations[value] || value }}</option>
      </select>
    </div>
    <button class="reset" type="reset">Сбросить</button>
  </form>
  <p class="visually-hidden" role="status">{{ pending ? 'Ищу тренировки…' : failed ? '' : `Найдено тренировок — ${results.length}` }}</p>
  <div class="library" :aria-busy="pending" :inert="pending" :class="{ empty: !results.length }">
    <article v-if="selected" id="feature" ref="feature" class="feature" aria-live="polite" aria-atomic="true">
      <img class="cover" :src="'/images/' + selected.id + '.webp'" alt="">
      <div class="intro">
        <div class="kicker">{{ selected.type }}</div>
        <h2>{{ selected.title }}</h2>
        <WorkoutInfo :item="selected" duration />
        <RouterLink class="btn primary start" :to="'/workout/' + selected.id"
          :aria-label="'Начать тренировку «' + selected.title + '»'"><Icon name="play-fill" />Начать тренировку</RouterLink>
      </div>
    </article>
    <section class="queue" aria-labelledby="queue-title">
      <h2 id="queue-title">Все тренировки <span id="count" aria-hidden="true">{{ failed ? '' : results.length }}</span></h2>
      <div id="results">
        <WorkoutRow v-for="item in results" :key="item.id" :item="item" selectable
          :selected="selected === item" @select="select" />
        <template v-if="failed">
          <p role="alert">Не удалось загрузить тренировки.</p>
          <button class="btn primary" @click="retry">Повторить</button>
        </template>
        <template v-else-if="!pending && !results.length">
          <p>По этим условиям тренировок нет. Попробуй изменить фильтры.</p>
          <button class="btn primary" @click="reset(); search.focus()">Сбросить фильтры</button>
        </template>
      </div>
    </section>
  </div>
</template>
