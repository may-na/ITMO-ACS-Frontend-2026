# Пульс · Vue 3

Лабораторная работа № 3. Майстренко Анастасия Николаевна, К3441.

## Запуск

В папке `lab3` выполните команды (проверено на Node.js 24 и npm).

```sh
npm ci
npm start
```

Откройте [Пульс](http://127.0.0.1:4183/). Один процесс обслуживает сайт и API. Если порт занят, в macOS или Linux можно указать другой с помощью `PORT=4283 npm start` и открыть http://127.0.0.1:4283/.

При первом запуске сервер создаёт локальную базу `db.json` из `db.seed.json`. В ней изначально нет пользователей. Личные данные остаются в локальной базе, которая исключена из Git. После перезапуска сервера нужно снова войти в аккаунт.

Команда `npm start` выполняет сборку Vite и запускает JSON Server. Для разработки оставьте сервер на порту 4183 и выполните `npm run dev` во втором терминале. Vite перенаправляет запросы `/api` на этот сервер. В браузере откройте адрес из вывода Vite. Для повторной сборки без запуска используйте `npm run build`.

## Структура приложения

- [Vue Router](src/router/index.js) загружает страницы по требованию. Для профиля, плана и избранного проверяется `meta.private`. После авторизации пользователь возвращается на выбранную страницу.
- [Страницы](src/views) используют [общие компоненты](src/components) для карточки занятия, закладки, описания, статистики и прогноза.
- [useCatalog](src/composables/useCatalog.js) объединяет поиск и фильтрацию. [usePulse](src/composables/usePulse.js) хранит профиль, обрабатывает запросы и пересчитывает прогресс. [useTheme](src/composables/useTheme.js) учитывает системную тему и запоминает ручной выбор.
- [Клиент API](src/api/index.js) использует Axios. Токен передаётся только локальному серверу при обращениях к личным данным. Для прогноза используется отдельный запрос без токена.
- [Сервер](server.cjs) отдаёт собранный сайт из `dist`. Данные пользователей и исходная база находятся вне этой директории.

## Как проверить

1. В каталоге выберите тренировку и откройте её программу. Каталог и журнал доступны без входа.
2. Нажмите «Добавить в план», затем «Регистрация». Используйте вымышленные имя, почту и тестовый пароль от 6 символов.
3. После регистрации снова откроется выбранная тренировка. Добавьте её в план и нажмите на закладку. Обновите страницу и проверьте «Избранное» и «Мой план».
4. В «Моём плане» смените город в прогнозе. Откройте запланированную тренировку, нажмите «Завершить тренировку» и подтвердите действие. Занятие переместится в историю, счётчик минут обновится.
5. Выйдите из личного кабинета и войдите повторно. История сохранится. У нового пользователя будут свои списки и статистика.

Команда `npm test` запускает тесты API на временной базе, независимо от работающего сервера.

## API

Клиент обращается к JSON Server через Axios. За регистрацию и вход отвечает `json-server-auth`. Браузер хранит токен в `sessionStorage` и отправляет его с запросами к `/api/me` в заголовке `Authorization: Bearer <токен>`.

| Метод | Путь | Назначение |
| --- | --- | --- |
| GET | `/api/workouts`, `/api/articles` | Каталог и журнал |
| POST | `/api/register`, `/api/login` | Регистрация и вход |
| GET | `/api/me` | Профиль, план, избранное и история |
| PUT, DELETE | `/api/me/saved/:id`, `/api/me/plan/:id` | Добавление тренировки в список и удаление из него |
| POST | `/api/me/history/:id` | Завершение тренировки |

В разделе «Мой план» браузер запрашивает у [Open-Meteo](https://open-meteo.com/en/docs) температуру и вероятность осадков на три дня. По умолчанию выбран Санкт-Петербург. Доступны также Москва и Казань. Выбор сохраняется в текущей вкладке. Геолокация и ключ API не нужны. При отсутствии интернета можно повторить загрузку прогноза позднее. Остальные функции работают с локальным сервером.

## Видеоматериалы

Продолжительность в каталоге относится ко всем этапам занятия. Видео показывают отдельные упражнения. Исходники с Wikimedia Commons перекодированы в MP4 без звука, использованы фрагменты. Лицензия [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) применяется к указанным ниже роликам.

- [Shoulder press - exercise demonstration video.webm](https://commons.wikimedia.org/wiki/File:Shoulder_press_-_exercise_demonstration_video.webm) — FitnessScape, CC BY 3.0. Файл `public/video/strength.mp4`.
- [Pull-ups - exercise demonstration video.webm](https://commons.wikimedia.org/wiki/File:Pull-ups_-_exercise_demonstration_video.webm) — FitnessScape, CC BY 3.0. Файл `public/video/back.mp4`.
- [Jumping Jacks-GcfADxQr0kI.webm](https://commons.wikimedia.org/wiki/File:Jumping_Jacks-GcfADxQr0kI.webm) — Paul Sandburg Fitness, CC BY 3.0. Файл `public/video/cardio.mp4`.
- [Muscle Strengthening at Home - Push-ups.webm](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Push-ups.webm) — Centers for Disease Control and Prevention, public domain. Файл `public/video/start.mp4`.
- [매일 아침 8분 스트레칭 l 8minutes morning full body stretch.webm](https://commons.wikimedia.org/wiki/File:%EB%A7%A4%EC%9D%BC_%EC%95%84%EC%B9%A8_8%EB%B6%84_%EC%8A%A4%ED%8A%B8%EB%A0%88%EC%B9%AD_l_8minutes_morning_full_body_stretch.webm) — 심으뜸의 마이너스 라이프, CC BY 3.0. Файл `public/video/stretch.mp4`.

## Интерфейс

Bootstrap 5.3.8, Bootstrap Icons 1.13.1, шрифты Manrope и Montserrat. Тексты лицензий приложены в `public/vendor`.
