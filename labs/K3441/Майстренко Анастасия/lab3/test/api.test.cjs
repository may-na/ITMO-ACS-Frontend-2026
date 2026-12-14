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
  let server;
  async function start() {
    server = createApp(file).listen(0, '127.0.0.1');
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
      assert.equal(w.minutes, w.steps.reduce((sum, step) => sum + step[0], 0));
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
  await t.test('Избранное, план, раздельные профили и завершение', async () => {
    const change = (route, method) => request('/me/' + route, method, undefined, token);
    await change('saved/start', 'PUT');
    await change('saved/start', 'PUT');
    assert.deepEqual((await change('plan/start', 'PUT')).saved, ['start']);
    assert.deepEqual((await change('saved/start', 'DELETE')).saved, []);
    await change('saved/back', 'PUT');
    const other = await request('/register', 'POST', { ...account, email: 'second@example.test' }, null, 201);
    const me = await request('/me', 'GET', undefined, other.accessToken);
    assert.deepEqual(me.plan, []);
    assert.deepEqual(me.saved, []);
    await request('/me/plan/unknown', 'PUT', undefined, token, 404);
    const finished = await change('history/start', 'POST');
    assert.deepEqual(finished.plan, []);
    assert.equal(finished.history[0].id, 'start');
  });
  await t.test('Данные сохраняются после перезапуска и повторного входа', async () => {
    await new Promise(resolve => server.close(resolve));
    await start();
    const login = await request('/login', 'POST', account);
    assert.deepEqual(login.user.saved, ['back']);
    assert.equal(login.user.history[0].id, 'start');
  });
});
