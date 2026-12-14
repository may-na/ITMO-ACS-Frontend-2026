<script setup>
import { useRoute } from 'vue-router'
import ResourceView from '../components/ResourceView.vue'
const id = useRoute().params.id
const path = !id ? '/articles' : /^\d+$/.test(id) ? '/articles/' + id : ''
</script>
<template>
  <ResourceView :path="path" missing="Статья не найдена" v-slot="{ data }">
    <article v-if="id" class="reading">
      <RouterLink class="back" to="/journal">Журнал</RouterLink>
      <h1>{{ data.title }}</h1>
      <img :src="'/images/' + data.image + '.webp'" alt="">
      <p v-for="text in data.paragraphs" :key="text">{{ text }}</p>
    </article>
    <template v-else>
      <h1>Журнал</h1>
      <div class="row g-4">
        <article v-for="item in data" :key="item.id" class="col-md-4">
          <RouterLink :to="'/journal/' + item.id">
            <img class="article-photo" :src="'/images/' + item.image + '.webp'" alt="">
            <div class="kicker my-3">{{ item.topic }}</div><h2>{{ item.title }}</h2>
          </RouterLink>
          <p class="mt-3">{{ item.lead }}</p>
        </article>
      </div>
    </template>
  </ResourceView>
</template>
