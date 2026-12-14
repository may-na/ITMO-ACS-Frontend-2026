import axios from 'axios'

const server = axios.create({ baseURL: '/api', timeout: 10000 })
const tokenKey = 'pulse-token'

export const session = {
  clear() { sessionStorage.removeItem(tokenKey) },
  async login(register, form) {
    const { data } = await server.post(register ? '/register' : '/login', form)
    sessionStorage.setItem(tokenKey, data.accessToken)
    return personal('get', '')
  },
  async restore() {
    if (!sessionStorage.getItem(tokenKey)) return null
    try {
      return await personal('get', '')
    } catch (error) {
      if (error.response?.status !== 401) throw error
      this.clear()
      return null
    }
  }
}

export async function personal(method, path, body) {
  const token = sessionStorage.getItem(tokenKey)
  const { data } = await server.request({
    method, data: body, url: '/me' + path, headers: { Authorization: 'Bearer ' + token }
  })
  return data
}

export async function searchWorkouts(params, signal) {
  const { data } = await server.get('/workouts', { params, signal })
  if (!Array.isArray(data?.items)) throw new Error('Нет данных каталога')
  return data
}

export async function resource(path, signal) {
  const { data } = await server.get(path, { signal })
  return data
}

export async function forecast([latitude, longitude], signal) {
  const { data } = await axios.get('https://api.open-meteo.com/v1/forecast', {
    params: {
      latitude, longitude, timezone: 'Europe/Moscow', forecast_days: 3,
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    },
    signal, timeout: 9000
  })
  const { daily } = data
  if (daily.time.length !== 3) throw new Error('Нет прогноза')
  return daily.time.map((day, i) => {
    const low = Math.round(daily.temperature_2m_min[i])
    const high = Math.round(daily.temperature_2m_max[i])
    const chance = daily.precipitation_probability_max[i]
    if (![daily.temperature_2m_min[i], daily.temperature_2m_max[i], chance].every(Number.isFinite)) {
      throw new Error('Неполный прогноз')
    }
    const label = new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', {
      weekday: 'short', day: 'numeric', month: 'short'
    })
    return { day, label, chance, temperature: low === high ? low : `${low}…${high}` }
  })
}
