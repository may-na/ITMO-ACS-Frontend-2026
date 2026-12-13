const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const jsonServer = require('json-server');
const auth = require('json-server-auth');

// У версии 2.1.0 общий ключ по умолчанию. При перезапуске начинаем новый сеанс.
require('json-server-auth/dist/constants').JWT_SECRET_KEY = randomBytes(32).toString('hex');

function createApp(file = path.join(__dirname, 'db.json')) {
  if (!fs.existsSync(file)) fs.copyFileSync(path.join(__dirname, 'db.seed.json'), file);

  const app = jsonServer.create();
  const router = jsonServer.router(file);
  app.db = router.db;
  app.use(jsonServer.defaults({ static: path.join(__dirname, 'public'), noCors: true, logger: false }));
  app.use(jsonServer.bodyParser);

  // Разрешаем только чтение каталога и журнала. База и список пользователей закрыты.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET' && /^\/(workouts|articles)(\/[a-z0-9-]+)?$/.test(req.path)) {
      req.url = req.path;
      req.query = {};
      return router(req, res, next);
    }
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

  function profile(req, res) {
    const { id, name, email, saved, plan, history } = req.account.value();
    res.json({ id, name, email, saved, plan, history });
  }

  app.get('/api/me', profile);
  app.put('/api/me/:list/:id', changeList);
  app.delete('/api/me/:list/:id', changeList);

  function changeList(req, res) {
    const { list, id } = req.params;
    if (!['saved', 'plan'].includes(list) || !app.db.get('workouts').find({ id }).value()) {
      return res.status(404).json('Тренировка или список не найдены');
    }
    const items = req.account.value()[list];
    const updated = req.method === 'PUT' ? [...new Set([...items, id])] : items.filter(x => x !== id);
    req.account.assign({ [list]: updated }).write();
    profile(req, res);
  }

  app.post('/api/me/history/:id', (req, res) => {
    const { id } = req.params;
    if (!app.db.get('workouts').find({ id }).value()) return res.status(404).json('Тренировка не найдена');
    const { plan, history } = req.account.value();
    req.account.assign({
      plan: plan.filter(item => item !== id),
      history: [{ id, date: Date.now() }, ...history]
    }).write();
    profile(req, res);
  });
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4193);
  createApp().listen(port, '127.0.0.1', () => console.log('Пульс — http://127.0.0.1:' + port));
}
module.exports = createApp;
