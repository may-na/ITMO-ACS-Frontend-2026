<script setup>
import Icon from './Icon.vue'
import { usePulse } from '../composables/usePulse'
import { computed } from 'vue'
const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['changed'])
const { user, change, saving } = usePulse()
const saved = computed(() => user.value?.saved.some(item => item.id === props.item.id) ?? false)
async function toggle() {
  if (await change('saved', props.item.id)) emit('changed')
}
</script>

<template>
  <button class="save" :aria-pressed="saved" :disabled="saving"
    :aria-label="'Избранное — ' + item.title" @click="toggle">
    <Icon :name="saved ? 'bookmark-fill' : 'bookmark'" />
  </button>
</template>
