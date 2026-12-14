const $ = selector => document.querySelector(selector);
const icon = name => `<i class="bi bi-${name}" aria-hidden="true"></i>`;
const search = $('.search input');
const filters = $('.filters');
const page = $('#page');
let user = null;
let selected;
let saving = false;

function notify(text) {
  $('.toast-body').textContent = text;
  bootstrap.Toast.getOrCreateInstance($('.toast'), { delay: 1900 }).show();
}

async function saveChange(button, path, method, body) {
  if (saving) return false;
  const owner = user;
  saving = true;
  button.disabled = true;
  try {
    const profile = await api.request('/me/' + path, method, body);
    if (user !== owner) return false;
    user = profile;
    return true;
  } catch (error) {
    if (error.status === 401) {
      api.signOut();
      user = null;
      bootstrap.Modal.getInstance($('#finish'))?.hide();
      goToLogin();
      notify('Сеанс закончился. Войди снова.');
    } else {
      notify(error.message);
    }
    return false;
  } finally {
    button.disabled = false;
    saving = false;
  }
}

const saved = id => user?.saved.some(item => item.id === id) ?? false;
const planned = (id, date) => user?.plan.some(item => item.id === id && item.date === date);
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Moscow' });

function bookmark(item) {
  const active = saved(item.id);
  return `<button class="save" data-save="${item.id}" aria-pressed="${active}"
    aria-label="Избранное — ${item.title}">${icon(active ? 'bookmark-fill' : 'bookmark')}</button>`;
}

function info(item) {
  return `<span>${item.type}</span><span>${item.level} уровень</span><span>${item.gear}</span>`;
}

function thumb(item) {
  return `<span class="thumb"><img src="images/${item.id}.webp" alt="">
    <span>${item.minutes}:00</span></span>`;
}

function row(item, catalog = false) {
  const day = item.date && new Date(item.date + 'T12:00:00').toLocaleDateString('ru-RU',
    { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const stamp = day ? `<time class="slot" datetime="${item.date}">${day}</time>` : '';
  const content = `${thumb(item)}<span class="caption">${stamp}<strong>${item.title}</strong>
    <span class="details">${info(item)}</span></span>`;
  const link = catalog
    ? `<button class="pick" data-pick="${item.id}" aria-pressed="${item === selected}">${content}</button>`
    : `<a class="pick" href="#workout/${item.id}${item.date ? '?date=' + item.date : ''}">${content}</a>`;
  return `<div class="workout-row">${link}${bookmark(item)}</div>`;
}

function showFeature(item) {
  $('#feature').innerHTML = `
    <img class="cover" src="images/${item.id}.webp" alt="">
    <div class="intro">
      <div class="kicker">${item.type}</div>
      <h2>${item.title}</h2>
      <div class="details"><span>${item.minutes} мин</span><span>${item.level} уровень</span><span>${item.gear}</span></div>
      <a class="btn primary start" href="#workout/${item.id}">${icon('play-fill')}Начать тренировку</a>
    </div>`;
}

let searchTimer;
let catalogRequest;
let results = [];

let current = 1;
let optionsReady = false;

function renderResults({ items, page, pages, total }) {
  current = page;
  $('.pager').innerHTML = pages > 1 ? `
    <button data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>← Назад</button>
    <span>${page} из ${pages}</span>
    <button data-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Далее →</button>` : '';
  results = items;
  selected = items.find(item => item.id === selected?.id) || items[0];
  $('#count').textContent = total;
  $('.library').classList.toggle('empty', !items.length);
  if (!items.length) {
    $('#feature').replaceChildren();
    if (!search.value && ![...new FormData(filters).values()].some(Boolean)) {
      $('#results').innerHTML = '<p>В каталоге пока нет тренировок.</p>';
      return;
    }
    $('#results').innerHTML = '<p>По этим условиям тренировок нет. Попробуй изменить фильтры.</p><button class="btn primary" data-reset>Сбросить фильтры</button>';
    return;
  }
  showFeature(selected);
  $('#results').innerHTML = items.map(item => row(item, true)).join('');
}

function cancelSearch() {
  clearTimeout(searchTimer);
  catalogRequest?.abort();
  $('.library').inert = false;
  $('.library').removeAttribute('aria-busy');
  $('#search-status').textContent = '';
}

function writeAddress(params) {
  params.set('page', current);
  history.replaceState(null, '', '#workouts?' + params);
}

async function loadCatalog() {
  const controller = new AbortController();
  catalogRequest = controller;
  try {
    if (!optionsReady) {
      const options = await api.request('/workouts/filters', 'GET', undefined, controller.signal);
      if (controller.signal.aborted) return;
      const initial = new URLSearchParams(location.hash.split('?')[1]);
      for (const select of filters.querySelectorAll('select')) {
        for (const { label, value } of options[select.name]) select.add(new Option(label, value));
        select.value = initial.get(select.name) || '';
        if (!select.value) select.selectedIndex = 0;
      }
      optionsReady = true;
    }
    const params = new URLSearchParams();
    if (search.value.trim()) params.set('q', search.value.trim());
    for (const [key, value] of new FormData(filters)) {
      if (value) params.set(key, value);
    }
    writeAddress(params);
    const data = await api.request('/workouts?' + params, 'GET', undefined, controller.signal);
    if (controller.signal.aborted) return;
    if (!Array.isArray(data?.items)) throw new Error('Нет данных');
    renderResults(data);
    writeAddress(params);
  } catch {
    if (controller.signal.aborted) return;
    $('.pager').replaceChildren();
    $('.library').classList.add('empty');
    $('#feature').replaceChildren();
    $('#count').textContent = '';
    $('#results').innerHTML = '<p role="alert">Не удалось загрузить тренировки.</p><button class="btn primary" data-retry>Повторить</button>';
  } finally {
    if (!controller.signal.aborted) {
      catalogRequest = null;
      $('.library').inert = false;
      $('.library').removeAttribute('aria-busy');
      $('#search-status').textContent = '';
    }
  }
}

$('.pager').onclick = event => {
  const button = event.target.closest('[data-page]');
  if (button) scheduleSearch(0, Number(button.dataset.page));
};

function scheduleSearch(delay = 0, number = 1) {
  current = number;
  cancelSearch();
  $('.library').inert = true;
  $('.library').setAttribute('aria-busy', 'true');
  $('#search-status').textContent = 'Ищу тренировки…';
  if (delay) searchTimer = setTimeout(loadCatalog, delay);
  else loadCatalog();
}

filters.addEventListener('change', () => scheduleSearch());
search.addEventListener('input', () => scheduleSearch(250));
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', event => {
  event.preventDefault();
  for (const select of filters.querySelectorAll('select')) select.value = '';
  search.value = '';
  selected = null;
  search.focus();
  scheduleSearch();
});

$('#results').addEventListener('click', event => {
  const button = event.target.closest('[data-pick]');
  if (!button) return;
  selected = results.find(item => item.id === button.dataset.pick);
  $('#results [aria-pressed="true"][data-pick]').setAttribute('aria-pressed', false);
  button.setAttribute('aria-pressed', true);
  showFeature(selected);
  if (matchMedia('(max-width: 899px)').matches) {
    $('#feature').scrollIntoView({ block: 'nearest' });
  }
});

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-save]');
  if (event.target.closest('[data-reset]')) filters.reset();
  if (event.target.closest('[data-retry]')) scheduleSearch(0, current);
  if (!button) return;
  if (!user) return goToLogin();
  const id = button.dataset.save;
  if (!await saveChange(button, 'saved/' + id, saved(id) ? 'DELETE' : 'PUT')) return;
  notify(saved(id) ? 'Добавлено в избранное' : 'Удалено из избранного');
  button.setAttribute('aria-pressed', saved(id));
  button.innerHTML = icon(saved(id) ? 'bookmark-fill' : 'bookmark');
  if (location.hash === '#saved') renderSaved();
  else if (!button.isConnected) navigate();
});

function updateHeader() {
  const link = $('#profile');
  link.href = user ? '#profile' : '#login';
  link.textContent = '';
  if (user) {
    const name = document.createElement('span');
    name.textContent = user.name;
    link.append(name);
    link.insertAdjacentHTML('beforeend', '<img src="images/avatar.webp" alt="">');
    link.setAttribute('aria-label', 'Личный кабинет');
  } else {
    link.removeAttribute('aria-label');
    link.textContent = 'Войти';
  }
  $('.account a').innerHTML = icon(location.hash === '#saved' ? 'bookmark-fill' : 'bookmark');
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === (location.hash || '#workouts').split(/[/?]/)[0]) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

const backLink = '<a class="back" href="#workouts">Все тренировки</a>';
const browse = '<a class="btn primary" href="#workouts">Выбрать тренировку</a>';

function renderWorkout(item, date) {
  page.innerHTML = `${backLink}
    <div class="row gy-4 gx-lg-5">
      <div class="col-lg-7">
        <h1>${item.title}</h1>
        <div class="details mb-3">${info(item)}</div>
        <figure>
          <video controls playsinline loop muted preload="metadata" poster="images/${item.id}.webp" aria-label="${item.video}">
            <source src="video/${item.id}.mp4" type="video/mp4">
          </video>
          <figcaption>Демонстрация упражнения · ${item.video}</figcaption>
        </figure>
      </div>
      <div class="col-lg-5">
        <div class="d-flex align-items-center justify-content-between">
          <h2>Программа · ${item.minutes} мин</h2>${bookmark(item)}
        </div>
        <p class="mt-2">${item.description}</p>
        <ol class="steps list-unstyled">${item.steps.map(([time, title, text]) =>
          `<li><strong>${title}</strong><span>${time} мин</span><p>${text}</p></li>`).join('')}</ol>
        <label class="date-field">Дата в плане · МСК
          <input class="form-control" type="date" id="day" required min="${today()}">
        </label>
        <div class="actions">
          <button class="btn primary" id="done">Завершить тренировку</button>
          <button class="btn btn-outline-light" id="schedule"></button>
        </div>
      </div>
    </div>`;
  const day = $('#day');
  const schedule = $('#schedule');
  day.value = planned(item.id, date) ? date : today();
  function updateAction() {
    schedule.textContent = planned(item.id, day.value) ? 'Убрать из плана' : 'Добавить в план';
  }
  day.onchange = updateAction;
  updateAction();
  schedule.onclick = async () => {
    if (!user) return goToLogin();
    const remove = planned(item.id, day.value);
    if (!remove && !day.reportValidity()) return;
    const method = remove ? 'DELETE' : 'PUT';
    if (!await saveChange(schedule, 'plan/' + item.id, method, { date: day.value })) return;
    if (!schedule.isConnected) return navigate();
    updateAction();
    notify(remove ? 'Тренировка убрана из плана' : 'Тренировка добавлена в план');
  };
  $('#done').onclick = () => {
    if (!user) return goToLogin();
    $('video').pause();
    const modal = bootstrap.Modal.getOrCreateInstance($('#finish'));
    const date = planned(item.id, day.value) ? day.value : null;
    const key = `finish:${user.id}:${item.id}:${date}`;
    const operationId = sessionStorage.getItem(key) || crypto.randomUUID();
    const note = date ? ' Из плана уйдёт занятие на ' + date.split('-').reverse().join('.') + '.' : '';
    $('#finish-text').textContent = `В историю попадёт «${item.title}» — ${item.minutes} мин.` + note;
    $('#finish-error').hidden = true;
    $('#confirm').onclick = async event => {
      sessionStorage.setItem(key, operationId);
      if (!await saveChange(event.currentTarget, 'history/' + item.id, 'POST', { operationId, date })) {
        $('#finish-error').textContent = 'Не удалось подтвердить запись. Повтори попытку или обнови страницу.';
        $('#finish-error').hidden = false;
        return;
      }
      sessionStorage.removeItem(key);
      if (!$('#finish').classList.contains('show')) return navigate();
      $('#finish').addEventListener('hidden.bs.modal', () => {
        location.hash = 'plan';
        notify('Тренировка записана в историю');
      }, { once: true });
      modal.hide();
    };
    modal.show();
  };
}

function renderSaved() {
  page.innerHTML = `<div class="narrow"><h1>Избранное</h1>
    ${user.saved.length ? user.saved.map(item => row(item)).join('')
      : '<p>Здесь появятся тренировки, которые ты отметишь закладкой.</p>' + browse}</div>`;
}

function progress() {
  const { completed, minutes, planned } = user.stats;
  return `<div class="stats">
    <div><strong>${completed}</strong>Завершено</div>
    <div><strong>${minutes}</strong>Минут</div>
    <div><strong>${planned}</strong>В плане</div>
  </div>`;
}

function renderPlan() {
  const history = user.history.map(entry => {
    const date = new Date(entry.date).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
    const duration = entry.minutes == null ? 'время неизвестно' : entry.minutes + ' мин' + (entry.legacy ? ' (по каталогу)' : '');
    const title = entry.title + ' · ' + duration;
    const label = entry.available ? `<a href="#workout/${entry.id}">${title}</a>` : `<span>${title}</span>`;
    return `<li>${label}<small>${date}</small></li>`;
  });
  page.innerHTML = `<div class="narrow"><h1>Мой план</h1>${progress()}
    <h2>Расписание</h2>
    ${user.plan.length ? user.plan.map(item => row(item)).join('')
      : '<p>Открой программу тренировки и нажми «Добавить в план».</p>'}
    <div class="my-4">${browse}</div>
    <h2>История занятий</h2>
    ${history.length ? `<ul class="list-unstyled history">${history.join('')}</ul>` : '<p>Пока нет завершённых тренировок.</p>'}
    <section class="forecast"></section>
    </div>`;
  renderForecast($('.forecast'));
}

function renderProfile() {
  page.innerHTML = `<div class="narrow">
    <div class="person"><img src="images/avatar.webp" alt="">
      <div><h1></h1><p></p></div></div>
    <h2>Мой прогресс</h2>${progress()}
    <div class="actions"><a href="#plan" class="btn primary">Мой план и история</a>
      <a href="#saved" class="btn btn-outline-light">Избранное</a></div>
    <div class="actions mt-5">
      <button id="logout" class="reset ms-0">Выйти</button>
    </div></div>`;
  $('.person h1').textContent = user.name;
  $('.person p').textContent = user.email;
  $('#logout').onclick = () => {
    api.signOut();
    returnTo = 'workouts';
    user = null;
    location.hash = 'login';
  };
}

let returnTo = 'workouts';
function goToLogin() {
  returnTo = location.hash.slice(1) || 'workouts';
  location.hash = 'login';
}

function renderAuth(register) {
  page.innerHTML = `<div class="auth">
    <img class="auth-photo" src="images/cardio.webp" alt="">
    <form>
      <h1>${register ? 'Регистрация' : 'Вход'}</h1>
      <p>Сохраняй тренировки и следи за прогрессом. Для учебного сервера используй тестовые данные.</p>
      ${register ? '<label>Имя<input class="form-control" name="firstName" required maxlength="30" autocomplete="given-name"></label>' : ''}
      <label>Электронная почта<input type="email" name="email" class="form-control" required autocomplete="email"></label>
      <label>Пароль<input class="form-control" name="password" type="password" required minlength="6"
        placeholder="От 6 символов" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      ${register ? '<label>Повтори пароль<input class="form-control" name="repeat" type="password" required autocomplete="new-password"></label>' : ''}
      <p role="alert"></p>
      <button class="btn primary w-100 mb-3">${register ? 'Зарегистрироваться' : 'Войти'}</button>
      <div class="actions">
        <a href="${register ? '#login' : '#register'}">${register ? 'Уже есть аккаунт? Войти' : 'Регистрация'}</a>
        <a class="reset ms-0" href="#workouts">В каталог</a>
      </div>
    </form>
  </div>`;
  $('.auth form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const email = fields.get('email').trim().toLowerCase();
    const password = fields.get('password');
    const error = form.querySelector('[role="alert"]');
    const body = { email, password };
    if (register) {
      body.name = fields.get('firstName').trim();
      if (!body.name) return error.textContent = 'Укажи имя';
      if (password !== fields.get('repeat')) return error.textContent = 'Пароли не совпадают';
    }
    const submit = form.querySelector('button');
    if (submit.disabled) return;
    submit.disabled = true;
    error.textContent = '';
    try {
      user = await api.signIn(register, body);
      const target = returnTo;
      returnTo = 'workouts';
      if (form.isConnected) location.hash = target;
      else navigate();
    } catch (reason) {
      error.textContent = reason.message;
    } finally {
      submit.disabled = false;
    }
  };
}

function renderJournal(articles, article) {
  if (article) {
    page.innerHTML = `<article class="reading">
      <a class="back" href="#journal">Журнал</a>
      <h1>${article.title}</h1>
      <img src="images/${article.image}.webp" alt="">
      ${article.paragraphs.map(p => `<p>${p}</p>`).join('')}
    </article>`;
    return;
  }
  page.innerHTML = `<h1>Журнал</h1>
    <div class="row g-4">${articles.map(item => `<article class="col-md-4">
      <a href="#journal/${item.id}">
        <img class="article-photo" src="images/${item.image}.webp" alt="">
        <div class="kicker my-3">${item.topic}</div><h2>${item.title}</h2>
      </a>
      <p class="mt-3">${item.lead}</p></article>`).join('')}</div>`;
}

let navigation;
async function navigate() {
  const [path, query] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  const [route, id] = path.split('/');
  navigation?.abort();
  const controller = navigation = new AbortController();
  const get = path => api.request(path, 'GET', undefined, controller.signal);
  if (route === 'content' && page.childElementCount) return;
  if (user && ['login', 'register'].includes(route)) {
    location.hash = 'profile';
    return;
  }
  if (!user && ['profile', 'plan', 'saved'].includes(route)) return goToLogin();
  cancelSearch();
  updateHeader();
  page.replaceChildren();
  if (!user && !['login','register'].includes(route)) returnTo = 'workouts';
  page.hidden = false;
  $('#catalog').hidden = true;
  try {
    page.textContent = 'Загрузка…';
    switch (route) {
      case 'workout': {
        if (!/^[a-z0-9-]+$/.test(id || '') || id === 'filters') throw { status: 404 };
        const item = await get('/workouts/' + id);
        if (controller.signal.aborted) return;
        renderWorkout(item, params.get('date'));
        break;
      }
      case 'plan': renderPlan(); break;
      case 'saved': renderSaved(); break;
      case 'profile': renderProfile(); break;
      case 'login': renderAuth(false); break;
      case 'register': renderAuth(true); break;
      case 'journal': {
        if (id && !/^\d+$/.test(id)) throw { status: 404 };
        const data = await get(id ? '/articles/' + id : '/articles');
        if (controller.signal.aborted) return;
        if (id) renderJournal(null, data);
        else renderJournal(data);
        break;
      }
      default:
        page.hidden = true;
        $('#catalog').hidden = false;
        search.value = (params.get('q') || '').slice(0, 120);
        for (const select of filters.querySelectorAll('select')) {
          select.value = params.get(select.name) || '';
          if (!select.value) select.selectedIndex = 0;
        }
        scheduleSearch(0, /^[1-9]\d{0,7}$/.test(params.get('page')) ? Number(params.get('page')) : 1);
    }
  } catch (error) {
    if (controller.signal.aborted) return;
    const missing = route === 'workout' ? 'Тренировка не найдена' : 'Статья не найдена';
    page.innerHTML = backLink + (error.status === 404 ? `<h1>${missing}</h1>` :
      '<h1 role="alert">Не удалось загрузить страницу</h1><button class="btn primary">Повторить</button>');
    if (page.querySelector('button')) page.querySelector('button').onclick = navigate;
  }
  document.title = (page.hidden ? 'Тренировки' : page.querySelector('h1').textContent) + ' · Пульс';
  $('#content').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

$('.visually-hidden-focusable').onclick = event => {
  event.preventDefault();
  $('#content').focus();
};
async function init() {
  const loading = $('#loading');
  loading.textContent = 'Загружаем тренировки…';
  try {
    user = await api.restore();
    loading.hidden = true;
    window.addEventListener('hashchange', navigate);
    navigate();
  } catch (error) {
    loading.textContent = error.message + ' ';
    const retry = document.createElement('button');
    retry.className = 'reset';
    retry.textContent = 'Повторить';
    retry.onclick = init;
    loading.append(retry);
  }
}
init();
