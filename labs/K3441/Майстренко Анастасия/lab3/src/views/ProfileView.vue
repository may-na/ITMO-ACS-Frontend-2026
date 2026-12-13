<script setup>
import ProgressStats from '../components/ProgressStats.vue'
import { usePulse } from '../composables/usePulse'
const { user, logout } = usePulse()
</script>
<template>
  <div v-if="user" class="narrow">
    <div class="person">
      <img src="/images/avatar.webp" alt="">
      <div><h1>{{ user.name }}</h1><p>{{ user.email }}</p></div>
    </div>
    <h2>Мой прогресс</h2>
    <ProgressStats />
    <div class="actions">
      <RouterLink to="/plan" class="btn primary">Мой план и история</RouterLink>
      <RouterLink to="/saved" class="btn btn-outline-light">Избранное</RouterLink>
    </div>
    <div class="actions mt-5"><button class="reset ms-0" @click="logout">Выйти</button></div>
  </div>
</template>
