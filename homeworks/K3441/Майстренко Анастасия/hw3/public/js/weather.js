const cities = {
  'Санкт-Петербург': [59.94, 30.31],
  'Москва': [55.75, 37.62],
  'Казань': [55.79, 49.12]
};

function renderForecast(container) {
  container.innerHTML = `
    <div class="forecast-title">
      <h2 id="weather-title">Погода для прогулки</h2>
      <select class="form-select" aria-label="Город для прогноза"></select>
    </div>
    <div class="days" aria-live="polite"></div>
    <a class="source" href="https://open-meteo.com/" target="_blank" rel="noopener">Прогноз Open-Meteo</a>`;
  const select = container.querySelector('select');
  const days = container.querySelector('.days');
  for (const city of Object.keys(cities)) select.add(new Option(city, city));
  const saved = sessionStorage.getItem('pulse-city');
  if (Object.hasOwn(cities, saved)) select.value = saved;

  let currentRequest;
  async function load() {
    currentRequest?.abort();
    const controller = new AbortController();
    currentRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    const [lat, lon] = cities[select.value];
    const query = new URLSearchParams({
      latitude: lat, longitude: lon,
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Europe/Moscow', forecast_days: '3'
    });
    days.textContent = 'Загружаем прогноз…';
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query, {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) throw new Error();
      const { daily } = await response.json();
      if (currentRequest !== controller || !container.isConnected) return;
      if (daily.time.length !== 3) throw new Error();
      const forecast = daily.time.map((day, i) => {
        const date = new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', {
          weekday: 'short', day: 'numeric', month: 'short'
        });
        const min = daily.temperature_2m_min[i];
        const max = daily.temperature_2m_max[i];
        const chance = daily.precipitation_probability_max[i];
        if (![min, max, chance].every(Number.isFinite)) throw new Error();
        const low = Math.round(min);
        const high = Math.round(max);
        const range = low === high ? low : `${low}…${high}`;
        return `<div class="day">
          <span>${date}</span><strong>${range} °C</strong>
          <small>Осадки ${Math.round(chance)}%</small>
        </div>`;
      });
      days.innerHTML = forecast.join('');
    } catch {
      if (currentRequest !== controller) return;
      days.innerHTML = '<div>Прогноз сейчас недоступен. <button class="reset">Повторить</button></div>';
      days.querySelector('button').onclick = load;
    } finally {
      clearTimeout(timeout);
    }
  }

  select.onchange = () => {
    sessionStorage.setItem('pulse-city', select.value);
    load();
  };
  load();
}
