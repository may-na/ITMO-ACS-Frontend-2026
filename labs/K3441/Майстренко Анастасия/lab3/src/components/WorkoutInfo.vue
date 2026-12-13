<script setup>
defineProps({ item: { type: Object, required: true }, duration: Boolean })
</script>
<template>
  <span class="details">
    <span>{{ duration ? item.minutes + ' мин' : item.type }}</span>
    <span>{{ item.level }} уровень</span>
    <span>{{ item.gear }}</span>
  </span>
</template>
