<script setup>
defineProps({
  name: { type: String, required: true },
  text: { type: String, required: true }
})
</script>

<template>
  <article class="card h-100">
    <div class="card-body">
      <h3>{{ name }}</h3>
      <p class="mb-0">{{ text }}</p>
    </div>
  </article>
</template>
