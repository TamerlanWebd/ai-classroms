# AI-Classroom

Образовательная платформа (LMS) в стиле Google Classroom с глубокой интеграцией ИИ.
Автоматизирует рутину преподавателей (генерация материалов, проверка работ, ревью кода)
и даёт студентам интерактивную среду обучения.

## Технологии

- **Next.js 15** (App Router, Server Actions, API Routes) + TypeScript
- **Tailwind CSS** — UI в стиле Material Design / Google Classroom
- **Prisma + SQLite** (локально; легко переключается на PostgreSQL)
- **NextAuth (Auth.js)** — Email/Password + Google OAuth, ролевая модель (STUDENT / TEACHER)
- **next-intl** — мультиязычность: **RU / KK / EN**
- **AI-провайдеры:** Gemini + Groq (ключ вводит преподаватель, хранится зашифрованным AES-256-GCM)
- **Monaco Editor** — встроенный редактор кода
- **Piston API** — безопасный запуск кода студентов

## Ключевая идея с AI-ключами

AI-функции работают на **личном API-ключе преподавателя**, который он вводит в настройках.

- **Ключ не введён →** платформа работает как обычный класс: материалы создаются вручную,
  оценивает преподаватель. Все AI-кнопки показывают сообщение «Требуется API-ключ».
- **Ключ введён →** разблокируются: генерация материалов, AI-оценка текста, AI-ревью кода,
  авто-квизы, тьютор-чат, детектор AI-генерации, аналитика.

## Возможности

**Студент:** регистрация/вход, присоединение к курсу по коду, лента курса, сдача заданий
(текст / файл / код), Monaco-редактор с запуском кода, просмотр оценок и AI-фидбека,
тьютор-чат, прохождение тестов.

**Учитель:** управление курсами, создание материалов/заданий/тестов, рубрики оценивания,
ручное и AI-оценивание, журнал оценок, дашборд аналитики, настройка AI-ключей с онбордингом.

**AI-функции:** генерация учебных материалов · оценка эссе по рубрике · ревью кода
(чистота, Big O, уязвимости) · авто-генерация квизов · тьютор по материалам курса ·
детектор AI-генерации · аналитика сложных тем · голосовой ввод и структурирование надиктованного.

## Запуск (локально)

База — **PostgreSQL** (та же, что и в проде). Заведи бесплатную базу на
[neon.tech](https://neon.tech) (или Vercel Postgres / Supabase), скопируй её
connection string.

```bash
npm install
cp .env.example .env        # затем впиши DATABASE_URL и секреты
npx prisma db push          # создаёт таблицы
npm run db:seed             # демо-данные
npm run dev                 # http://localhost:3000
```

### Демо-аккаунты

| Роль    | Email             | Пароль       |
|---------|-------------------|--------------|
| Учитель | teacher@demo.com  | password123  |
| Студент | student@demo.com  | password123  |

Код для присоединения к демо-курсу «Основы React»: **`react7`**

## Переменные окружения (`.env`)

```
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/aiclassroom?sslmode=require"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<случайная строка>"
ENCRYPTION_KEY="<64 hex-символа = 32 байта>"   # для шифрования AI-ключей
BLOB_READ_WRITE_TOKEN=""                        # Vercel Blob (только прод)
GOOGLE_CLIENT_ID=""                             # опционально
GOOGLE_CLIENT_SECRET=""                         # опционально
PISTON_API_URL="https://emkc.org/api/v2/piston"
```

> Полный шаблон — в `.env.example`.

Сгенерировать `ENCRYPTION_KEY`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Деплой на Vercel

1. **База данных.** Создай Postgres (Neon / Vercel Postgres / Supabase) — получишь `DATABASE_URL`.
2. **Запушь репозиторий** на GitHub и импортируй его в Vercel (New Project → Import).
3. **Переменные окружения** в Vercel (Settings → Environment Variables):
   - `DATABASE_URL` — строка подключения к Postgres
   - `NEXTAUTH_URL` — адрес твоего деплоя, напр. `https://your-app.vercel.app`
   - `NEXTAUTH_SECRET` — `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `ENCRYPTION_KEY` — ещё одна такая же 64-символьная hex-строка
   - `BLOB_READ_WRITE_TOKEN` — токен из Vercel Blob (Storage → Create → Blob), нужен для загрузки файлов
   - `PISTON_API_URL` — `https://emkc.org/api/v2/piston`
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — опционально, для входа через Google
4. **Создай таблицы** (один раз). Локально с прод-URL в `.env`:
   ```bash
   npx prisma db push
   npm run db:seed   # опционально — демо-данные
   ```
   (или подключись к проду через Neon SQL editor).
5. **Deploy.** Vercel сам выполнит `npm run build` (там `prisma generate`).

### Хранилище файлов
Загрузка документов в проде идёт в **Vercel Blob** (если задан `BLOB_READ_WRITE_TOKEN`),
локально — в `/public/uploads`. Извлечение текста из PDF/DOCX/TXT для AI-проверки
работает в обоих случаях.
