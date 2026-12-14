<script setup>
import { user } from '../composables/usePulse'
import WorkoutRow from '../components/WorkoutRow.vue'
import WeatherForecast from '../components/WeatherForecast.vue'
import ProgressStats from '../components/ProgressStats.vue'
const format = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
</script>
<template>
  <div v-if="user" class="narrow">
    <h1>Мой план</h1>
    <ProgressStats />
    <h2>Расписание</h2>
    <WorkoutRow v-for="item in user.plan" :key="item.id + item.date" :item="item" />
    <p v-if="!user.plan.length">Открой программу тренировки и нажми «Добавить в план».</p>
    <div class="my-4"><RouterLink to="/workouts" class="btn primary">Выбрать тренировку</RouterLink></div>
    <h2>История занятий</h2>
    <ul v-if="user.history.length" class="list-unstyled history">
      <li v-for="entry in user.history" :key="entry.eventId">
        <component :is="entry.available ? 'RouterLink' : 'span'"
          v-bind="entry.available ? { to: '/workout/' + entry.id } : {}">
          {{ entry.title }} · {{ entry.minutes == null ? 'время неизвестно' : entry.minutes + ' мин' }}
          {{ entry.legacy && entry.minutes != null ? '(по каталогу)' : '' }}
        </component>
        <small><time :datetime="new Date(entry.date).toISOString()">{{ format.format(entry.date) }}</time></small>
      </li>
    </ul>
    <p v-else>Пока нет завершённых тренировок.</p>
    <WeatherForecast />
  </div>
</template>
