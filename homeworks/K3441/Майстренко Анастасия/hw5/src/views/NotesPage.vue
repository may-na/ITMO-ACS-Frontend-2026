<script setup>
import { ref, onMounted } from 'vue'
import BaseLayout from '../layout/BaseLayout.vue'
import NoteCard from '../components/NoteCard.vue'
import { useNotesStore } from '../stores/notes'

const store = useNotesStore()
const loading = ref(true)
const saving = ref(false)
const failed = ref(false)
const message = ref('')

async function load() {
  loading.value = true
  failed.value = false
  try {
    await store.loadNotes()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (saving.value || loading.value || failed.value) return
  if (!store.draft.name.trim() || !store.draft.text.trim()) {
    message.value = 'Заполни оба поля.'
    return
  }
  saving.value = true
  try {
    await store.createNote()
    message.value = 'Заметка добавлена.'
  } catch {
    message.value = 'Не удалось сохранить заметку. Черновик остался в форме.'
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>

<template>
  <BaseLayout>
    <h1>Мои заметки</h1>
    <div class="row g-5">
      <form class="col-lg-4" @submit.prevent="submit" @input="message = ''">
        <h2>Новая запись</h2>
        <label for="name">Заголовок</label>
        <input id="name" v-model="store.draft.name" class="form-control" required
          :disabled="saving" maxlength="70" placeholder="Например, первая пробежка">
        <label for="text">Заметка</label>
        <textarea id="text" v-model="store.draft.text" class="form-control" required
          :disabled="saving" maxlength="1200" rows="5" placeholder="Что хочется запомнить?"></textarea>
        <button class="btn w-100 mt-3" :disabled="loading || failed || saving">
          {{ saving ? 'Сохраняю…' : 'Добавить заметку' }}
        </button>
        <p role="status" class="mt-2">{{ message }}</p>
      </form>
      <section class="col-lg-8">
        <h2>Все записи <span>{{ store.notes.length }}</span></h2>
        <p v-if="loading">Загружаю записи…</p>
        <div v-else-if="failed" role="alert">
          Не удалось получить заметки. <button class="btn" @click="load">Повторить</button>
        </div>
        <p v-else-if="!store.notes.length">Здесь появится первая запись.</p>
        <div v-else class="row row-cols-1 row-cols-md-2 g-3">
          <div v-for="note in store.notes" :key="note.id" class="col">
            <NoteCard :name="note.name" :text="note.text" />
          </div>
        </div>
      </section>
    </div>
  </BaseLayout>
</template>
