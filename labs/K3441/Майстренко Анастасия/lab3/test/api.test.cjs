const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
const createApp = require('../server.cjs');

test('Пульс — API и авторизация', async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-'));
  const file = path.join(temp, 'db.json');
  let server, app;
  async function start() {
    app = createApp(file);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
  }
  t.after(() => {
    server?.close();
    fs.rmSync(temp, { recursive: true, force: true });
  });
  await start();

  async function request(url, method = 'GET', body, token, status = 200) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + url,
      { method, headers, body: body ? JSON.stringify(body) : undefined });
    assert.equal(response.status, status, method + ' ' + url);
    if (response.ok) return response.json();
  }

  const account = { email: 'person@example.test', password: 'testing123', name: 'Тест' };
  let token;
  await t.test('Каталог и журнал доступны для чтения', async () => {
    const workouts = await request('/workouts');
    assert.equal(workouts.length, 5);
    for (const w of workouts) {
      assert.ok(!w.steps);
      const detail = await request('/workouts/' + w.id);
      assert.equal(w.minutes, detail.steps.reduce((sum, step) => sum + step[0], 0));
      assert.ok(fs.existsSync(path.join(__dirname, '../public/video', w.id + '.mp4')));
    }
    assert.equal((await request('/articles')).length, 3);
    assert.equal((await request('/workouts/start')).minutes, 20);
  });
  await t.test('Поиск по названию, типу и инвентарю без учёта регистра и ё', async () => {
    const ids = async q => (await request('/workouts?' + new URLSearchParams({ q }))).map(w => w.id);
    assert.deepEqual(await ids('  ЛЕГКИЙ  '), ['start']);
    assert.deepEqual(await ids('гантели'), ['strength', 'back']);
    assert.deepEqual(await ids('подготовка'), ['start']);
  });
  await t.test('Границы длительности и совместное применение фильтров', async () => {
    const ids = async params => (await request('/workouts?' + new URLSearchParams(params))).map(w => w.id);
    assert.deepEqual(await ids({ duration: 'short' }), ['start']);
    assert.deepEqual(await ids({ duration: 'medium' }), ['cardio', 'stretch']);
    assert.deepEqual(await ids({ duration: 'long' }), ['strength', 'back']);
    const params = { type: 'Силовая' };
    assert.deepEqual(await ids(params), ['strength', 'back']);
    params.level = 'Средний';
    assert.deepEqual(await ids(params), ['strength']);
    assert.deepEqual(await ids({ ...params, q: 'гантели', duration: 'long' }), ['strength']);
    assert.deepEqual(await ids({ ...params, q: 'кардио' }), []);
    assert.deepEqual(await ids({ ...params, duration: 'short' }), []);
    assert.equal((await request('/workouts')).length, 5);
  });
  await t.test('Некорректные запросы к каталогу', async () => {
    for (const query of ['duration=hour', 'q=a&q=b', 'other=1', 'q=' + 'x'.repeat(121)]) {
      await request('/workouts?' + query, 'GET', null, null, 400);
    }
  });
  await t.test('Закрытые данные недоступны гостю', async () => {
    await request('/me', 'GET', null, null, 401);
    await request('/me/plan/start', 'PUT', null, null, 401);
    await request('/users', 'GET', null, null, 404);
    await request('/db', 'GET', null, null, 404);
    await request('/workouts', 'POST', {}, null, 404);
  });
  await t.test('Регистрация, дубликат почты и неверный пароль', async () => {
    await request('/register', 'POST', { ...account, name: ' ' }, null, 400);
    const result = await request('/register', 'POST', account, null, 201);
    assert.ok(result.accessToken);
    assert.ok(!('password' in result.user));
    assert.ok(!fs.readFileSync(file, 'utf8').includes(account.password));
    await request('/register', 'POST', account, null, 400);
    await request('/login', 'POST', { ...account, password: 'incorrect' }, null, 400);
    token = (await request('/login', 'POST', account)).accessToken;
    const me = await request('/me', 'GET', undefined, token);
    assert.equal(me.name, account.name);
    assert.ok(!('password' in me));
  });
  await t.test('Варианты, страницы и отдельные материалы', async () => {
    const filters = await request('/workouts/filters');
    assert.equal(filters.type.length, 4);
    assert.deepEqual(filters.duration.map(d => d.value), ['short', 'medium', 'long']);
    const first = await request('/workouts?page=1');
    const last = await request('/workouts?page=2');
    assert.deepEqual([first.total, first.pages, first.items.length, last.items.length], [5, 2, 3, 2]);
    assert.deepEqual([...first.items, ...last.items], await request('/workouts'));
    const match = await request('/workouts?duration=medium&page=2');
    assert.deepEqual([match.page, match.total], [1, 2]);
    for (const page of ['0', 'a', '1.1', '-1']) await request('/workouts?page=' + page, 'GET', null, null, 400);
    const article = await request('/articles/1');
    assert.equal((await request('/articles'))[0].lead, article.paragraphs[0]);
    await request('/articles/unknown', 'GET', null, null, 404);
    await request('/workouts/unknown', 'GET', null, null, 404);
  });

  const day = '2099-01-03';
  const next = '2099-01-05';
  const change = (route, method, data, status) => request('/me/' + route, method, data, token, status);
  const event = { operationId: 'test-complete-1', date: day, minutes: 600, title: 'Другой текст' };
  await t.test('Избранное и раздельные профили', async () => {
    await change('saved/start', 'PUT');
    await change('saved/start', 'PUT');
    assert.deepEqual((await change('saved')).map(w => w.id), ['start']);
    assert.deepEqual((await change('saved/start', 'DELETE')).saved, []);
    await change('saved/back', 'PUT');
    const other = await request('/register', 'POST', { ...account, email: 'second@example.test' }, null, 201);
    const me = await request('/me', 'GET', undefined, other.accessToken);
    assert.deepEqual(me.plan, []);
    assert.deepEqual(me.saved, []);
    await request('/me/plan/unknown', 'PUT', undefined, token, 404);
  });
  await t.test('Две даты, сортировка, проверка календаря и удаление одного занятия', async () => {
    for (const date of [null, '2020-01-01', '2099-02-29', '2099-13-01', 'завтра']) {
      await change('plan/start', 'PUT', { date }, 400);
    }
    for (const date of [next, day, day]) await change('plan/start', 'PUT', { date });
    assert.deepEqual((await change('plan')).map(w => w.date), [day, next]);
    await change('plan/start', 'DELETE', { date: day });
    assert.equal((await change('plan'))[0].date, next);
    await change('plan/start', 'PUT', { date: day });
  });
  await t.test('Повтор запроса, другая операция и статистика', async () => {
    await change('history/start', 'POST', {}, 400);
    const result = await change('history/start', 'POST', event);
    assert.deepEqual(result.stats, { completed: 1, minutes: 20, planned: 1 });
    assert.equal(result.plan[0].date, next);
    assert.equal(result.history[0].title, 'Лёгкий старт');
    assert.deepEqual(await change('history/start', 'POST', event), result);
    await change('history/back', 'POST', event, 409);
    await change('history/start', 'POST', { ...event, operationId: 'new-stale' }, 409);
    await change('history/start', 'POST', { operationId: 'test-complete-2' });
    assert.deepEqual(await change('stats'), { completed: 2, minutes: 40, planned: 1 });
    assert.equal(new Set((await change('history')).map(h => h.eventId)).size, 2);
  });
  await t.test('Данные сохраняются после перезапуска и повторного входа', async () => {
    await new Promise(resolve => server.close(resolve));
    await start();
    token = (await request('/login', 'POST', account)).accessToken;
    assert.equal((await change('saved'))[0].id, 'back');
    assert.equal((await change('history'))[0].id, 'start');
    assert.equal((await change('history/start', 'POST', event)).stats.completed, 2);
  });
  await t.test('Изменение и удаление программы, пустой каталог', async () => {
    app.db.get('workouts').find({ id: 'start' }).assign({ minutes: 90, title: 'Утро' }).write();
    assert.equal((await change('plan'))[0].title, 'Утро');
    assert.equal((await change('stats')).minutes, 40);
    app.db.set('workouts', []).write();
    assert.deepEqual(await request('/workouts?page=1'), { items: [], total: 0, page: 1, pages: 1 });
    assert.deepEqual(await change('saved'), []);
    assert.deepEqual(await change('plan'), []);
    assert.equal((await change('history'))[0].title, 'Лёгкий старт');
    assert.deepEqual(await change('stats'), { completed: 2, minutes: 40, planned: 0 });
  });
  await t.test('Перенос старого плана и истории при запуске', async () => {
    await new Promise(resolve => server.close(resolve));
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    data.workouts = require('../db.seed.json').workouts;
    data.users[0].plan = ['start'];
    data.users[0].history = [{ id: 'start', date: 1 }, { id: 'unknown', date: 2 }];
    fs.writeFileSync(file, JSON.stringify(data));
    await start();
    const [known, missing] = await change('history');
    assert.equal(known.minutes, 20);
    assert.equal(missing.minutes, null);
    assert.ok(known.legacy && missing.eventId);
    assert.ok((await change('plan'))[0].date);
    assert.ok(JSON.parse(fs.readFileSync(file)).users[0].history[1].eventId);
  });
});
