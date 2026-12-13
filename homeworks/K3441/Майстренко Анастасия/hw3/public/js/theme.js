const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
const key = 'pulse-theme';
let preference = localStorage.getItem(key);

function applyTheme() {
  const dark = preference ? preference === 'dark' : systemTheme.matches;
  root.dataset.bsTheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#090909' : '#f7f8f4';
  const button = document.querySelector('#theme');
  if (button) {
    button.setAttribute('aria-pressed', String(dark));
    button.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
    button.innerHTML = icon(dark ? 'sun' : 'moon');
  }
}

applyTheme();
systemTheme.addEventListener('change', applyTheme);
document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  document.querySelector('#theme').onclick = () => {
    preference = root.dataset.bsTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(key, preference);
    applyTheme();
  };
});
