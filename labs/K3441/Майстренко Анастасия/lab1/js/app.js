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
  button.setAttribute('aria-pressed', user.saved.includes(id));
  button.innerHTML = icon(user.saved.includes(id) ? 'bookmark-fill' : 'bookmark');
  if (location.hash === '#saved') renderSaved();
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

const backLink = '<a class="back" href="#workouts">Все тренировки</a>';
const browse = '<a class="btn primary" href="#workouts">Выбрать тренировку</a>';

function renderWorkout(item) {
  const planned = user?.plan.includes(item.id);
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
        <div class="actions">
          <button class="btn primary" id="done">Завершить тренировку</button>
          <button class="btn btn-outline-light" id="schedule">${planned ? 'Убрать из плана' : 'Добавить в план'}</button>
        </div>
      </div>
    </div>`;
  $('#schedule').onclick = () => {
    if (!user) return goToLogin();
    toggle(user.plan, item.id);
    const added = user.plan.includes(item.id);
    $('#schedule').textContent = added ? 'Убрать из плана' : 'Добавить в план';
    notify(added ? 'Тренировка добавлена в план' : 'Тренировка убрана из плана');
  };
  $('#done').onclick = () => {
    if (!user) return goToLogin();
    $('video').pause();
    const modal = bootstrap.Modal.getOrCreateInstance($('#finish'));
    $('#finish-text').textContent = `В историю попадёт «${item.title}» — ${item.minutes} мин.`;
    $('#confirm').onclick = () => {
      user.history.unshift({ id: item.id, date: Date.now() });
      user.plan = user.plan.filter(id => id !== item.id);
      persist();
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
    ${user.saved.length ? user.saved.map(id => row(workout(id))).join('')
      : '<p>Здесь появятся тренировки, которые ты отметишь закладкой.</p>' + browse}</div>`;
}

function progress() {
  const minutes = user.history.reduce((total, entry) => total + workout(entry.id).minutes, 0);
  return `<div class="stats">
    <div><strong>${user.history.length}</strong>Завершено</div>
    <div><strong>${minutes}</strong>Минут</div>
    <div><strong>${user.plan.length}</strong>В плане</div>
  </div>`;
}

function renderPlan() {
  const history = user.history.map(entry => {
    const item = workout(entry.id);
    const date = new Date(entry.date).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
    return `<li><a href="#workout/${item.id}">${item.title} · ${item.minutes} мин</a><small>${date}</small></li>`;
  });
  page.innerHTML = `<div class="narrow"><h1>Мой план</h1>${progress()}
    <h2>Предстоящие</h2>
    ${user.plan.length ? user.plan.map(id => row(workout(id))).join('')
      : '<p>Открой программу тренировки и нажми «Добавить в план».</p>'}
    <div class="my-4">${browse}</div>
    <h2>История занятий</h2>
    ${history.length ? `<ul class="list-unstyled history">${history.join('')}</ul>` : '<p>Пока нет завершённых тренировок.</p>'}
    </div>`;
}

function renderProfile() {
  page.innerHTML = `<div class="narrow">
    <div class="person">${user === demo ? '<img src="images/avatar.webp" alt="">' : icon('person-circle')}
      <div><h1></h1><p></p></div></div>
    <h2>Мой прогресс</h2>${progress()}
    <div class="actions"><a href="#plan" class="btn primary">Мой план и история</a>
      <a href="#saved" class="btn btn-outline-light">Избранное</a></div>
    <div class="actions mt-5">
      <button id="logout" class="reset ms-0">Выйти</button>
      ${user === demo ? '<a href="#login">Войти</a><a href="#register">Регистрация</a>' : ''}
    </div></div>`;
  $('.person h1').textContent = user.name;
  $('.person p').textContent = user === demo ? 'Демонстрационный профиль' : user.email;
  $('#logout').onclick = () => {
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
      <p>Учебная форма. Используй тестовые данные, они действуют до обновления страницы.</p>
      ${register ? '<label>Имя<input class="form-control" name="firstName" required maxlength="30" autocomplete="given-name"></label>' : ''}
      <label>Электронная почта<input type="email" name="email" class="form-control" required autocomplete="email"></label>
      <label>Пароль<input class="form-control" name="password" type="password" required minlength="6"
        placeholder="От 6 символов" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      ${register ? '<label>Повтори пароль<input class="form-control" name="repeat" type="password" required autocomplete="new-password"></label>' : ''}
      <p role="alert"></p>
      <button class="btn primary w-100 mb-3">${register ? 'Зарегистрироваться' : 'Войти'}</button>
      <div class="actions">
        <a href="${register ? '#login' : '#register'}">${register ? 'Уже есть аккаунт? Войти' : 'Регистрация'}</a>
        <button type="button" class="reset ms-0" id="demo">Демо-профиль</button>
      </div>
    </form>
  </div>`;
  function enter(profile) {
    user = profile;
    location.hash = returnTo;
    returnTo = 'workouts';
  }
  $('#demo').onclick = () => enter(demo);
  $('.auth form').onsubmit = event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = fields.get('email').trim().toLowerCase();
    const password = fields.get('password');
    const error = $('.auth [role="alert"]');
    if (register) {
      const name = fields.get('firstName').trim();
      if (!name) return error.textContent = 'Укажи имя';
      if (password !== fields.get('repeat')) return error.textContent = 'Пароли не совпадают';
      if (accounts.has(email)) return error.textContent = 'Этот адрес уже зарегистрирован';
      accounts.set(email, { password, profile: { name, email, saved: [], plan: [], history: [] } });
    }
    const account = accounts.get(email);
    if (!account || password !== account.password) return error.textContent = 'Проверь почту и пароль';
    enter(account.profile);
  };
}

function renderJournal(article) {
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
    <div class="row g-4">${articles.map((item, index) => `<article class="col-md-4">
      <a href="#journal/${index}">
        <img class="article-photo" src="images/${item.image}.webp" alt="">
        <div class="kicker my-3">${item.topic}</div><h2>${item.title}</h2>
      </a>
      <p class="mt-3">${item.paragraphs[0]}</p></article>`).join('')}</div>`;
}

function navigate() {
  const [route, id] = location.hash.slice(1).split('/');
  if (route === 'content' && page.childElementCount) return;
  if (!user && ['profile', 'plan', 'saved'].includes(route)) return goToLogin();
  updateHeader();
  page.replaceChildren();
  page.hidden = false;
  $('#catalog').hidden = true;
  switch (route) {
    case 'workout': renderWorkout(workout(id) || workouts[0]); break;
    case 'plan': renderPlan(); break;
    case 'saved': renderSaved(); break;
    case 'profile': renderProfile(); break;
    case 'login': renderAuth(false); break;
    case 'register': renderAuth(true); break;
    case 'journal': renderJournal(articles[Number(id)]); break;
    default:
      page.hidden = true;
      $('#catalog').hidden = false;
      filterCatalog();
  }
  document.title = (page.hidden ? 'Тренировки' : page.querySelector('h1').textContent) + ' · Пульс';
  $('#content').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

$('.visually-hidden-focusable').onclick = event => {
  event.preventDefault();
  $('#content').focus();
};
window.addEventListener('hashchange', navigate);
navigate();
