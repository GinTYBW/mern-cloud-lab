# MERN CLOUD

MERN-приложение с регистрацией, JWT-авторизацией и личным файловым диском. Клиент: React, Redux Toolkit, Vite. Сервер: Node.js, Express, Mongoose. Пользователи и метаданные файлов хранятся в MongoDB; бинарные файлы — в `server/storage` на сервере.

## Требования

- Node.js 20.19+ или 22.12+
- Доступная MongoDB, локально или MongoDB Atlas

## Настройка

Скопируйте `.env.example` в `.env`, укажите MongoDB URI и замените `JWT_SECRET` длинным случайным значением. В PowerShell:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

`npm run dev` запускает Vite на `http://localhost:5173` и Express API на `http://localhost:5000`. Vite проксирует `/api` на Express. `.env` и `server/storage/` исключены из Git.

## Возможности

- Регистрация с проверкой email и bcrypt-хешированием пароля.
- Вход с выдачей JWT на один час, проверка и восстановление сессии, выход.
- Создание папок и навигация по вложенным папкам.
- Загрузка нескольких файлов по очереди, индикатор прогресса, ограничение 1 ГБ на файл.
- Квота пользователя 10 ГБ с проверкой доступного места.
- Поиск по имени, сортировка, скачивание и удаление файлов.
- Режимы списка и плитки, загрузка перетаскиванием файлов в область диска.
- Профиль пользователя с загрузкой, заменой и удалением аватара (JPG, PNG, WebP до 5 МБ).
- Доступ к файлам только владельцу аккаунта; пустые папки можно удалить.

## API

Auth:

- `POST /api/auth/registration`
- `POST /api/auth/login`
- `GET /api/auth/me` (Bearer JWT)

Drive (все требуют Bearer JWT):

- `GET /api/files?parent=<folderId>&sort=name|type|date|size`
- `GET /api/files/search?q=<text>`
- `GET /api/files/quota`
- `POST /api/files/folders` с JSON `{ "name": "...", "parent": "..." }`
- `POST /api/files/upload` с multipart-полем `file` и необязательным `parent`
- `GET /api/files/download/:id`
- `DELETE /api/files/:id`

Profile (все требуют Bearer JWT):

- `GET /api/profile` — профиль и квота.
- `GET /api/profile/avatar` — получить аватар.
- `POST /api/profile/avatar` — загрузить или заменить аватар, multipart-поле `avatar`.
- `DELETE /api/profile/avatar` — удалить аватар.

## Проверки

```sh
npm run lint
npm run build
npm audit
```

Для production-хранилища бинарных данных рекомендуется подключить объектное хранилище (например, S3-compatible): сейчас загруженные файлы находятся на локальном диске сервера и не реплицируются между экземплярами.
