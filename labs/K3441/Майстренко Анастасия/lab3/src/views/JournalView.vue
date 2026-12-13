<script setup>
import { useRoute } from 'vue-router'
import { articles } from '../composables/usePulse'
const id = useRoute().params.id
const article = articles.value.find(entry => String(entry.id) === id)
</script>
<template>
  <article v-if="article" class="reading">
    <RouterLink class="back" to="/journal">Журнал</RouterLink>
    <h1>{{ article.title }}</h1>
    <img :src="'/images/' + article.image + '.webp'" alt="">
    <p v-for="text in article.paragraphs" :key="text">{{ text }}</p>
  </article>
  <template v-else>
    <h1>Журнал</h1>
    <div class="row g-4">
      <article v-for="item in articles" :key="item.id" class="col-md-4">
        <RouterLink :to="'/journal/' + item.id">
          <img class="article-photo" :src="'/images/' + item.image + '.webp'" alt="">
          <div class="kicker my-3">{{ item.topic }}</div><h2>{{ item.title }}</h2>
        </RouterLink>
        <p class="mt-3">{{ item.paragraphs[0] }}</p>
      </article>
    </div>
  </template>
</template>
