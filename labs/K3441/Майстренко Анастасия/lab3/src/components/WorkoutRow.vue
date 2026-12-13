<script setup>
import Bookmark from './Bookmark.vue'
import WorkoutInfo from './WorkoutInfo.vue'
import { RouterLink } from 'vue-router'
defineProps({ item: { type: Object, required: true }, selectable: Boolean, selected: Boolean })
defineEmits(['select', 'changed'])
</script>
<template>
  <div class="workout-row">
    <component :is="selectable ? 'button' : RouterLink" class="pick"
      v-bind="selectable ? { 'aria-pressed': selected, 'aria-controls': 'feature' } : { to: '/workout/' + item.id }"
      @click="selectable && $emit('select', item)">
      <span class="thumb">
        <img :src="'/images/' + item.id + '.webp'" alt="">
        <span aria-hidden="true">{{ item.minutes }}:00</span>
        <span class="visually-hidden">{{ item.minutes }} мин</span>
      </span>
      <span class="caption"><strong>{{ item.title }}</strong><WorkoutInfo :item="item" /></span>
    </component>
    <Bookmark :item="item" @changed="$emit('changed')" />
  </div>
</template>
