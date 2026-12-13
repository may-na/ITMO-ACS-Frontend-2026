<script setup>
import { computed } from 'vue'
import { user, findWorkout } from '../composables/usePulse'
import WorkoutRow from '../components/WorkoutRow.vue'
import WeatherForecast from '../components/WeatherForecast.vue'
import ProgressStats from '../components/ProgressStats.vue'
const upcoming = computed(() => user.value?.plan.map(findWorkout).filter(Boolean) || [])
const history = computed(() => (user.value?.history || []).map(entry => ({
  item: findWorkout(entry.id), date: new Date(entry.date)
})).filter(entry => entry.item))
const format = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
</script>
<template>
  <div class="narrow">
    <h1>Мой план</h1>
    <ProgressStats />
    <h2>Предстоящие</h2>
    <WorkoutRow v-for="item in upcoming" :key="item.id" :item="item" />
    <p v-if="!upcoming.length">Открой программу тренировки и нажми «Добавить в план».</p>
    <div class="my-4"><RouterLink to="/workouts" class="btn primary">Выбрать тренировку</RouterLink></div>
    <h2>История занятий</h2>
    <ul v-if="history.length" class="list-unstyled history">
      <li v-for="{ item, date } in history" :key="date.getTime()">
        <RouterLink :to="'/workout/' + item.id">{{ item.title }} · {{ item.minutes }} мин</RouterLink>
        <small><time :datetime="date.toISOString()">{{ format.format(date) }}</time></small>
      </li>
    </ul>
    <p v-else>Пока нет завершённых тренировок.</p>
    <WeatherForecast />
  </div>
</template>
