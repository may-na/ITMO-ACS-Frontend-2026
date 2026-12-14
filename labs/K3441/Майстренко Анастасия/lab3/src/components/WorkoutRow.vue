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
      v-bind="selectable ? { 'aria-pressed': selected, 'aria-controls': 'feature' } : { to: { path: '/workout/' + item.id, query: { date: item.date } } }"
      @click="selectable && $emit('select', item)">
      <span class="thumb">
        <img :src="'/images/' + item.id + '.webp'" alt="">
        <span aria-hidden="true">{{ item.minutes }}:00</span>
        <span class="visually-hidden">{{ item.minutes }} мин</span>
      </span>
      <span class="caption">
        <time v-if="item.date" class="slot" :datetime="item.date">
          {{ new Date(item.date + 'T12:00:00').toLocaleDateString('ru-RU', {
            weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'
          }) }}
        </time>
        <strong>{{ item.title }}</strong><WorkoutInfo :item="item" />
      </span>
    </component>
    <Bookmark :item="item" @changed="$emit('changed')" />
  </div>
</template>
