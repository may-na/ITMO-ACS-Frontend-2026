import { defineStore } from 'pinia'
import { notesApi } from '../api'

export const useNotesStore = defineStore('notes', {
  state: () => ({ notes: [], draft: { name: '', text: '' } }),
  persist: { pick: ['draft'] },
  actions: {
    async loadNotes() {
      const { data } = await notesApi.getAll()
      this.notes = data
    },
    async createNote() {
      const { data } = await notesApi.createNote({
        name: this.draft.name.trim(), text: this.draft.text.trim()
      })
      this.notes.unshift(data)
      this.draft = { name: '', text: '' }
    }
  }
})
