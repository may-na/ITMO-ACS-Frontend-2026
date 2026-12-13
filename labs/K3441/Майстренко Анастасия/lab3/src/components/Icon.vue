<script setup>
defineProps({ name: { type: String, required: true } })
</script>
<template>
  <svg class="icon" :class="'icon-' + name" aria-hidden="true" focusable="false">
    <use :href="'/images/icons.svg#' + name" />
  </svg>
</template>
