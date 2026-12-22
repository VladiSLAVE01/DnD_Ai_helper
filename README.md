# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://github.com/vitejs/vite/tree/main/packages/typescript-eslint) in your project.

## Подключение к бэкенду

Фронтенд обращается к FastAPI-серверу (`app.py`) напрямую по адресу из `VITE_API_URL`.
По умолчанию используется `http://localhost:8000` (см. `src/utils/api.js`).

- Чтобы указать другой адрес, скопируйте `.env.example` в `.env.local` и измените `VITE_API_URL`.
  Переменные Vite встраиваются в сборку, поэтому после изменения адреса пересоберите проект (`npm run build`).
- Бэкенд должен разрешать CORS с адреса фронтенда (в `app.py` сейчас `allow_origins=["*"]`).
- Токен после входа/подтверждения почты хранится в `localStorage` (`cg.token`) и передаётся заголовком
  `Authorization: Bearer <token>`.

Используемые эндпоинты: `POST /auth/register`, `POST /auth/resend-code`, `POST /auth/verify-email`,
`POST /auth/login`, `GET /auth/me`, `GET /available`, `POST /generate`, `POST /generate/batch`,
`GET /heroes`, `GET /heroes/{id}`, `DELETE /heroes/{id}`.
