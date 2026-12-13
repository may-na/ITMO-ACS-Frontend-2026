<script setup>
import Icon from './Icon.vue'
import { user } from '../composables/usePulse'
import { useTheme } from '../composables/useTheme'
const { dark, toggle } = useTheme()
</script>

<template>
  <header class="topbar">
    <RouterLink class="brand" to="/workouts"><img src="/images/logo.webp" alt="Пульс — тренировки"></RouterLink>
    <nav aria-label="Основное меню">
      <RouterLink to="/workouts">Тренировки</RouterLink>
      <RouterLink to="/plan">Мой план</RouterLink>
      <RouterLink to="/journal">Журнал</RouterLink>
    </nav>
    <div class="account">
      <RouterLink to="/saved" aria-label="Избранное" title="Избранное">
        <Icon :name="$route.name === 'saved' ? 'bookmark-fill' : 'bookmark'" />
      </RouterLink>
      <button id="theme" type="button" aria-label="Тёмная тема" :aria-pressed="dark"
        :title="dark ? 'Включить светлую тему' : 'Включить тёмную тему'" @click="toggle">
        <Icon :name="dark ? 'sun' : 'moon'" />
      </button>
      <RouterLink v-if="user" id="profile" to="/profile" :aria-label="user.name + ' — личный кабинет'">
        <span>{{ user.name }}</span><img src="/images/avatar.webp" alt="">
      </RouterLink>
      <RouterLink v-else id="profile" to="/login">Войти</RouterLink>
    </div>
  </header>
</template>
