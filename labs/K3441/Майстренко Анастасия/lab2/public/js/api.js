const api = {
  async request(path, method = 'GET', body, signal) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    const token = sessionStorage.getItem('pulse-token');
    if (token && path.startsWith('/me')) headers.Authorization = 'Bearer ' + token;

    const timeout = AbortSignal.timeout(10000);
    let response;
    try {
      response = await fetch('/api' + path, {
        method, headers, body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      });
    } catch {
      throw new Error('Сервер недоступен. Проверь подключение и повтори попытку.');
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const messages = {
        'Email already exists': 'Этот адрес уже зарегистрирован',
        'Email format is invalid': 'Проверь формат почты',
        'Cannot find user': 'Проверь почту и пароль',
        'Incorrect password': 'Проверь почту и пароль'
      };
      const error = new Error(messages[data] || ([400, 409].includes(response.status) && typeof data === 'string'
        ? data : 'Не удалось выполнить запрос. Попробуй ещё раз.'));
      error.status = response.status;
      throw error;
    }
    return data;
  },

  async signIn(register, fields) {
    const result = await this.request(register ? '/register' : '/login', 'POST', fields);
    sessionStorage.setItem('pulse-token', result.accessToken);
    return this.request('/me');
  },

  async restore() {
    if (!sessionStorage.getItem('pulse-token')) return null;
    try {
      return await this.request('/me');
    } catch (error) {
      if (error.status !== 401) throw error;
      this.signOut();
      return null;
    }
  },

  signOut() {
    sessionStorage.removeItem('pulse-token');
  }
};
