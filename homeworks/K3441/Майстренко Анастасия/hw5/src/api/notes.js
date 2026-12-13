export default class NotesApi {
  constructor(instance) {
    this.api = instance
  }

  getAll() {
    return this.api.get('/notes', { params: { _sort: 'id', _order: 'desc' } })
  }

  createNote(note) {
    return this.api.post('/notes', note)
  }
}
