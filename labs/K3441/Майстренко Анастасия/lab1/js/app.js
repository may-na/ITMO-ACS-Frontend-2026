const $ = selector => document.querySelector(selector);
const icon = name => `<i class="bi bi-${name}" aria-hidden="true"></i>`;
const workout = id => workouts.find(item => item.id === id);
const search = $('.search input');
const filters = $('.filters');
const page = $('#page');
const demo = { name: 'Анастасия', saved: [], plan: [], history: [] };
const accounts = new Map();
let user = demo;
let selected = workouts[0];

try {
  const saved = JSON.parse(localStorage.getItem('pulse-demo'));
  if (saved) Object.assign(demo, saved);
} catch {
  // При запрете хранилища данные останутся в памяти вкладки.
}

function notify(text) {
  $('.toast-body').textContent = text;
  bootstrap.Toast.getOrCreateInstance($('.toast'), { delay: 1900 }).show();
}

function persist() {
  if (user !== demo) return;
  try {
    localStorage.setItem('pulse-demo', JSON.stringify(demo));
  } catch {
    notify('Данные доступны только в этой вкладке');
  }
}

function bookmark(item) {
  const active = user?.saved.includes(item.id) ?? false;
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
  const content = `${thumb(item)}<span class="caption"><strong>${item.title}</strong>
    <span class="details">${info(item)}</span></span>`;
  const link = catalog
    ? `<button class="pick" data-pick="${item.id}" aria-pressed="${item === selected}">${content}</button>`
    : `<a class="pick" href="#workout/${item.id}">${content}</a>`;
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

function filterCatalog() {
  const query = search.value.trim().toLowerCase().replaceAll('ё', 'е');
  const { type, level, duration } = filters.elements;
  const items = workouts.filter(item => {
    const length = item.minutes <= 20 ? 'short' : item.minutes <= 30 ? 'medium' : 'long';
    const text = [item.title, item.type, item.gear].join(' ').toLowerCase().replaceAll('ё', 'е');
    return text.includes(query) && (!type.value || item.type === type.value)
      && (!level.value || item.level === level.value) && (!duration.value || length === duration.value);
  });
  $('#count').textContent = items.length;
  $('.library').classList.toggle('empty', !items.length);
  if (!items.length) {
    $('#results').innerHTML = '<p>По этим условиям тренировок нет. Попробуй изменить фильтры.</p><button class="btn primary" data-reset>Сбросить фильтры</button>';
    return;
  }
  if (!items.includes(selected)) selected = items[0];
  showFeature(selected);
  $('#results').innerHTML = items.map(item => row(item, true)).join('');
}

filters.addEventListener('change', filterCatalog);
search.addEventListener('input', filterCatalog);
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', () => {
  search.value = '';
  selected = workouts[0];
  requestAnimationFrame(filterCatalog);
});

$('#results').addEventListener('click', event => {
  const button = event.target.closest('[data-pick]');
  if (!button) return;
  selected = workout(button.dataset.pick);
  $('#results [aria-pressed="true"][data-pick]').setAttribute('aria-pressed', false);
  button.setAttribute('aria-pressed', true);
  showFeature(selected);
  if (matchMedia('(max-width: 899px)').matches) {
    $('#feature').scrollIntoView({ block: 'nearest' });
  }
});

function toggle(list, id) {
  const i = list.indexOf(id);
  if (i === -1) list.push(id);
  else list.splice(i, 1);
  persist();
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-save]');
  if (event.target.closest('[data-reset]')) filters.reset();
  if (!button) return;
  if (!user) {
    location.hash = 'login';
    return;
  }
  const id = button.dataset.save;
  toggle(user.saved, id);
  notify(user.saved.includes(id) ? 'Добавлено в избранное' : 'Удалено из избранного');
  button.outerHTML = bookmark(workout(id));
  if (location.hash === '#saved') renderSaved();
  else document.querySelector(`[data-save="${id}"]`)?.focus({ preventScroll: true });
});

function updateHeader() {
  const link = $('#profile');
  link.href = user ? '#profile' : '#login';
  link.textContent = '';
  if (user) {
    const name = document.createElement('span');
    name.textContent = user.name;
    link.append(name);
    link.insertAdjacentHTML('beforeend', user === demo
      ? '<img src="images/avatar.webp" alt="">' : icon('person-circle'));
    link.setAttribute('aria-label', 'Личный кабинет');
  } else {
    link.removeAttribute('aria-label');
    link.textContent = 'Войти';
  }
  $('.account a').innerHTML = icon(location.hash === '#saved' ? 'bookmark-fill' : 'bookmark');
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === (location.hash || '#workouts').split('/')[0]) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

updateHeader();
filterCatalog();
