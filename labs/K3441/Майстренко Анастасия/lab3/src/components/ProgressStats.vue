<script setup>
import { usePulse } from '../composables/usePulse'
const { user } = usePulse()
</script>
<template>
  <div v-if="user" class="stats">
    <div><strong>{{ user.stats.completed }}</strong>Завершено</div>
    <div><strong>{{ user.stats.minutes }}</strong>Минут</div>
    <div><strong>{{ user.stats.planned }}</strong>В плане</div>
  </div>
</template>
