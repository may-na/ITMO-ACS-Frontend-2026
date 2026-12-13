<script setup>
import { ref, computed, nextTick } from 'vue'
import { user, findWorkout } from '../composables/usePulse'
import WorkoutRow from '../components/WorkoutRow.vue'
const list = ref(null)
const items = computed(() => user.value?.saved.map(findWorkout).filter(Boolean) || [])
async function restoreFocus(index) {
  await nextTick()
  if (!list.value) return
  const remaining = list.value.querySelectorAll('.save')
  const target = remaining[index] || remaining[remaining.length - 1] || list.value.querySelector('a')
  target?.focus()
}
</script>
<template>
  <div ref="list" class="narrow">
    <h1>Избранное</h1>
    <WorkoutRow v-for="(item, index) in items" :key="item.id" :item="item" @changed="restoreFocus(index)" />
    <template v-if="!items.length">
      <p>Здесь появятся тренировки, которые ты отметишь закладкой.</p>
      <RouterLink class="btn primary" to="/workouts">Выбрать тренировку</RouterLink>
    </template>
  </div>
</template>
