<script setup>
import { usePulse } from '../composables/usePulse'
const { user, minutes } = usePulse()
</script>
<template>
  <div v-if="user" class="stats">
    <div><strong>{{ user.history.length }}</strong>Завершено</div>
    <div><strong>{{ minutes }}</strong>Минут</div>
    <div><strong>{{ user.plan.length }}</strong>В плане</div>
  </div>
</template>
