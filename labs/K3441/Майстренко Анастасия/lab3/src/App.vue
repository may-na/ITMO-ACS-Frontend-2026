<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import SiteHeader from './components/SiteHeader.vue'
import { message } from './composables/usePulse'
const route = useRoute()
const content = ref(null)
function focusMain() {
  document.title = (content.value.querySelector('h1')?.textContent || 'Тренировки') + ' · Пульс'
  content.value.focus({ preventScroll: true })
}
onMounted(focusMain)
watch(() => route.fullPath, focusMain, { flush: 'post' })
</script>

<template>
  <a href="#content" class="visually-hidden-focusable" @click.prevent="content.focus()">К содержанию</a>
  <SiteHeader />
  <main id="content" ref="content" tabindex="-1">
    <div :id="route.name === 'workouts' ? 'catalog' : 'page'">
      <RouterView :key="route.path" />
    </div>
  </main>
  <div class="toast-container position-fixed bottom-0 end-0 p-3" role="status">
    <div v-if="message" class="toast show"><div class="toast-body">{{ message }}</div></div>
  </div>
</template>
