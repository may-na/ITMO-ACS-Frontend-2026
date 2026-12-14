<script setup>
import { ref, reactive, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { session } from '../api'
import { user } from '../composables/usePulse'

const route = useRoute()
const router = useRouter()
const register = route.name === 'register'
const data = reactive({ name: '', email: '', password: '', repeat: '' })
const pending = ref(false)
const error = ref('')
const invalid = ref('')
const form = ref(null)

function showError(message, field = '') {
  error.value = message
  invalid.value = field
  nextTick(() => form.value?.elements.namedItem(field)?.focus())
}
function attrs(name) {
  return invalid.value === name ? { 'aria-invalid': true, 'aria-describedby': 'auth-error' } : {}
}
async function submit() {
  if (pending.value) return
  if (register && !data.name.trim()) return showError('Укажи имя', 'name')
  if (register && data.repeat !== data.password) return showError('Пароли не совпадают', 'repeat')
  if (!data.password.trim() || new TextEncoder().encode(data.password).length > 72) {
    return showError('Проверь пароль. Допускается до 72 байт.', 'password')
  }
  pending.value = true
  const destination = route.query.next
  try {
    const body = { email: data.email.trim(), password: data.password }
    if (register) body.name = data.name.trim()
    user.value = await session.login(register, body)
    const valid = typeof destination === 'string' && /^\/(workout\/[a-z0-9-]+|plan|saved|profile|workouts)(\?.*)?$/.test(destination)
    await router.replace(valid ? destination : '/workouts')
  } catch (reason) {
    if (reason.response?.status !== 400) showError('Сервер недоступен. Повтори попытку.')
    else if (!register) showError('Проверь почту и пароль', 'password')
    else showError(reason.response.data === 'Email already exists' ? 'Почта уже зарегистрирована' : 'Проверь адрес почты', 'email')
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <div class="auth">
    <img class="auth-photo" src="/images/cardio.webp" alt="">
    <form ref="form" aria-labelledby="auth-title" @submit.prevent="submit" @input="error = ''; invalid = ''">
      <h1 id="auth-title">{{ register ? 'Регистрация' : 'Вход' }}</h1>
      <p>Сохраняй тренировки и следи за прогрессом. Для учебного сервера используй тестовые данные.</p>
      <label v-if="register">Имя
        <input v-model="data.name" v-bind="attrs('name')" class="form-control" name="name" required maxlength="30" autocomplete="given-name">
      </label>
      <label>Электронная почта
        <input v-model="data.email" v-bind="attrs('email')" class="form-control" type="email" name="email" required autocomplete="email">
      </label>
      <label>Пароль
        <input v-model="data.password" v-bind="attrs('password')" class="form-control" name="password" type="password"
          required minlength="6" placeholder="От 6 символов" :autocomplete="register ? 'new-password' : 'current-password'">
      </label>
      <label v-if="register">Повтори пароль
        <input v-model="data.repeat" v-bind="attrs('repeat')" class="form-control" name="repeat" type="password" required autocomplete="new-password">
      </label>
      <p id="auth-error" role="alert">{{ error }}</p>
      <button class="btn primary w-100 mb-3" :disabled="pending">{{ register ? 'Зарегистрироваться' : 'Войти' }}</button>
      <div class="actions">
        <RouterLink :to="{ name: register ? 'login' : 'register', query: route.query }">
          {{ register ? 'Уже есть аккаунт? Войти' : 'Регистрация' }}
        </RouterLink>
        <RouterLink class="reset ms-0" to="/workouts">В каталог</RouterLink>
      </div>
    </form>
  </div>
</template>
