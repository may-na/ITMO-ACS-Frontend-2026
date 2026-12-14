const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, randomUUID } = require('node:crypto');
const jsonServer = require('json-server');
const auth = require('json-server-auth');

// У версии 2.1.0 общий ключ по умолчанию. При перезапуске начинаем новый сеанс.
require('json-server-auth/dist/constants').JWT_SECRET_KEY = randomBytes(32).toString('hex');


const durations = [
  { value: 'short', label: 'До 20 мин', matches: n => n <= 20 },
  { value: 'medium', label: '21–30 мин', matches: n => n > 20 && n <= 30 },
  { value: 'long', label: 'Больше 30 мин', matches: n => n > 30 }
];

function today() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Moscow' });
}

function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

function brief({ id, title, type, level, gear, minutes }) {
  return { id, title, type, level, gear, minutes };
}

// В старой базе план состоял из id, а история не содержала длительности.
function migrate(db) {
  const { users, workouts } = db.getState();
  let changed = false;
  for (const user of users) {
    user.plan = user.plan.map(entry => {
      if (typeof entry !== 'string') return entry;
      changed = true;
      return { id: entry, date: today() };
    });
    for (const event of user.history) {
      if (event.eventId) continue;
      const item = workouts.find(w => w.id === event.id);
      event.eventId = randomUUID();
      event.title = event.title ?? item?.title ?? 'Архивная тренировка';
      event.minutes = event.minutes ?? item?.minutes ?? null;
      event.legacy = true;
      changed = true;
    }
  }
  if (changed) db.write();
}

function createApp(file = path.join(__dirname, 'db.json')) {
  if (!fs.existsSync(file)) fs.copyFileSync(path.join(__dirname, 'db.seed.json'), file);

  const app = jsonServer.create();
  const router = jsonServer.router(file);
  app.db = router.db;
  app.use(jsonServer.defaults({ static: path.join(__dirname, 'public'), noCors: true, logger: false }));
  app.use(jsonServer.bodyParser);


  migrate(app.db);
  const collection = name => app.db.get(name).value();
  const workout = id => collection('workouts').find(w => w.id === id);
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/workouts/filters', (req, res) => {
    const values = key => [...new Set(collection('workouts').map(item => item[key]))]
      .map(value => ({ value, label: value }));
    res.json({
      type: values('type'), level: values('level'),
      duration: durations.map(({ value, label }) => ({ value, label }))
    });
  });

  app.get('/api/workouts', (req, res) => {
    const allowed = ['q', 'type', 'level', 'duration', 'page'];
    for (const [key, value] of Object.entries(req.query)) {
      if (!allowed.includes(key) || typeof value !== 'string' || value.length > 120) {
        return res.status(400).json('Проверь параметры поиска');
      }
    }
    const { q = '', type, level, duration, page } = req.query;
    const range = durations.find(d => d.value === duration);
    if ((duration && !range) || (page !== undefined && !/^[1-9]\d{0,7}$/.test(page))) {
      return res.status(400).json('Проверь длительность и номер страницы');
    }
    const normalize = text => text.trim().toLowerCase().replaceAll('ё', 'е');
    const query = normalize(q);
    const matches = collection('workouts').filter(item => {
      if (type && item.type !== type) return false;
      if (level && item.level !== level) return false;
      if (range && !range.matches(item.minutes)) return false;
      return !query || normalize([item.title, item.type, item.gear].join(' ')).includes(query);
    });
    if (!page) return res.json(matches.map(brief));
    const size = 3;
    const pages = Math.max(1, Math.ceil(matches.length / size));
    const current = Math.min(Number(page), pages);
    const offset = (current - 1) * size;
    const items = matches.slice(offset, offset + size).map(brief);
    res.json({ items, total: matches.length, page: current, pages });
  });

  app.get('/api/articles', (req, res) => {
    res.json(collection('articles').map(({ paragraphs, ...item }) => ({ ...item, lead: paragraphs[0] })));
  });
  app.get('/api/:kind(workouts|articles)/:id', (req, res) => {
    const item = collection(req.params.kind).find(row => String(row.id) === req.params.id);
    if (!item) return res.sendStatus(404);
    res.json(item);
  });

  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' && ['/login', '/register'].includes(req.path)) {
      const { name, email, password } = req.body;
      if (typeof email !== 'string' || typeof password !== 'string' ||
          !password.trim() || password.length < 6 || Buffer.byteLength(password) > 72) {
        return res.status(400).json('Проверь почту и длину пароля (от 6 символов до 72 байт)');
      }
      req.body = { email: email.trim().toLowerCase(), password };
      if (req.path === '/register') {
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 30) {
          return res.status(400).json('Укажи имя длиной до 30 символов');
        }
        Object.assign(req.body, { name: name.trim(), saved: [], plan: [], history: [] });
      }
      return next();
    }
    if (req.path === '/me' || req.path.startsWith('/me/')) return next();
    res.sendStatus(404);
  });

  // Правило 660 проверяет Bearer-токен до обращения к данным профиля.
  app.use('/api', auth.rewriter({ me: 660 }), auth);
  app.use('/api/me', (req, res, next) => {
    const id = Number(req.claims?.sub);
    const account = app.db.get('users').find({ id, email: req.claims?.email });
    if (!id || !account.value()) return res.sendStatus(401);
    req.account = account;
    next();
  });


  function readProfile(req) {
    const { id, name, email, saved, plan, history } = req.account.value();
    const available = new Map(collection('workouts').map(w => [w.id, brief(w)]));
    const cards = saved.filter(key => available.has(key)).map(key => available.get(key));
    const schedule = plan.filter(slot => available.has(slot.id))
      .map(slot => ({ ...available.get(slot.id), date: slot.date }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const stats = {
      completed: history.length,
      minutes: history.reduce((sum, event) => sum + (event.minutes ?? 0), 0),
      planned: schedule.length
    };
    return { id, name, email, saved: cards, plan: schedule, stats,
      history: history.map(event => ({ ...event, available: available.has(event.id) })) };
  }

  function profile(req, res) {
    res.json(readProfile(req));
  }

  app.get('/api/me', profile);
  app.get('/api/me/:section(plan|saved|history|stats)', (req, res) => {
    res.json(readProfile(req)[req.params.section]);
  });
  app.put('/api/me/:list/:id', changeList);
  app.delete('/api/me/:list/:id', changeList);

  function changeList(req, res) {
    const { list, id } = req.params;
    if (!['saved', 'plan'].includes(list) || !workout(id)) {
      return res.status(404).json('Тренировка или список не найдены');
    }
    const add = req.method === 'PUT';
    const { plan, saved } = req.account.value();
    if (list === 'plan') {
      const date = req.body?.date;
      if (!validDate(date) || (add && date < today())) {
        return res.status(400).json('Проверь дату тренировки по московскому времени');
      }
      const updated = plan.filter(slot => slot.id !== id || slot.date !== date);
      if (add) updated.push({ id, date });
      req.account.assign({ plan: updated }).write();
    } else {
      const updated = add ? [...new Set([...saved, id])] : saved.filter(key => key !== id);
      req.account.assign({ saved: updated }).write();
    }
    profile(req, res);
  }

  app.post('/api/me/history/:id', (req, res) => {
    const { id } = req.params;
    const { operationId, date = null } = req.body || {};
    if (typeof operationId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(operationId) ||
        (date !== null && !validDate(date))) {
      return res.status(400).json('Проверь номер операции и дату');
    }
    const { plan, history } = req.account.value();
    const previous = history.find(event => event.operationId === operationId);
    if (previous) {
      if (previous.id !== id || previous.planDate !== date) return res.sendStatus(409);
      return profile(req, res);
    }
    const item = workout(id);
    if (!item) return res.status(404).json('Тренировка не найдена');
    const remaining = plan.filter(slot => slot.id !== id || slot.date !== date);
    if (date && remaining.length === plan.length) return res.status(409).json('План изменился. Обнови страницу.');
    const event = {
      eventId: randomUUID(), operationId, id, date: Date.now(), planDate: date,
      title: item.title, minutes: item.minutes
    };
    req.account.assign({ plan: remaining, history: [event, ...history] }).write();
    profile(req, res);
  });
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4182);
  createApp().listen(port, '127.0.0.1', () => console.log('Пульс — http://127.0.0.1:' + port));
}
module.exports = createApp;
