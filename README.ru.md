# VediSMM SDK для TypeScript и JavaScript

Официальный TypeScript/JavaScript-клиент без runtime-зависимостей для
[пользовательского API VediSMM v1](https://vedismm.ru/docs/api). Клиент покрывает
все 112 пользовательских операций. Административных методов намеренно
нет.

> Ветка `0.6.x` предназначена для проверки интерфейса до 1.0. Исходный код и
> неизменяемый Git-тег уже публичны; публикация в npm будет включена после первой
> внешней интеграции.

[English](README.md) · [Полное руководство](docs/ru/guide.md) ·
[OpenAPI-контракт](https://github.com/VediSMM/api-contract)

## Установка

До публикации в npm устанавливайте неизменяемый Git-тег:

```bash
npm install github:VediSMM/sdk-typescript#v0.6.0
```

Поддерживается Node.js 20+ и современные браузеры со стандартным `fetch`.

## Быстрый старт

```ts
import { VediSMM, type ApiEnvelope } from "@vedismm/sdk";

interface Profile { id: number; email: string }

const sdk = new VediSMM({ accessToken: process.env.VEDISMM_TOKEN });
const response = await sdk.profile.getMe<ApiEnvelope<Profile>>();
console.log(response.data.data.id, response.requestId);
```

API разделён на предметные сервисы: `auth`, `profile`, `accounts`, `groups`,
`media`, `posts`, `jobs`, `analytics`, `trackingLinks`, `trackingAnalytics`,
`webhooks` и остальные области. Существующие OpenAPI-операции сохраняют
именованные camelCase-методы, а tracking использует более строгий сценарный API.
Низкоуровневый `sdk.call(operationId, options)` остаётся доступен и выводит типы
tracking-ответов.

```ts
const created = await sdk.trackingLinks.create(
  { destination_url: "https://example.com/article" },
  { idempotencyKey: createIdempotencyKey() },
);

const summary = await sdk.trackingAnalytics.summary({
  from: "2026-08-01",
  to: "2026-08-13",
});
console.log(created.data.data.short_url, summary.data.data.human_clicks);
```

Destination неизменяем: существующую ссылку можно отключить или архивировать,
а для другого адреса нужно создать новую. Tracking публикаций включается через
`options.tracking`; `shorten_links` и `add_source` по умолчанию равны `false`.

Безопасные настройки включены по умолчанию: запрет credential-redirect,
ограниченные повторы только для идемпотентных запросов, отдельные типы ошибок,
рекурсивное скрытие секретов, streaming download и проверка webhook по исходным
байтам.

Подробности и примеры: [docs/ru/guide.md](docs/ru/guide.md). Проверка проекта:

```bash
npm ci
npm run verify
```

Контракт `1.9.0`, 112 операций, SHA-256
`a55c63465d4fbaa18432c188ee9d64e99e82217df4e209b05216a00f736afb85`.

Лицензия MIT. Сообщение об уязвимости: [SECURITY.md](SECURITY.md).

## Раскладка фотографий в сообществе ВКонтакте

Для обычной записи с 2–10 фотографиями без других медиа передайте `vk_photo_layout` на одном уровне с `media_ids`. Значение `"grid"` включает сетку, `"carousel"` — карусель по умолчанию. Если пропустить поле в PATCH, сохранится прежний выбор. Настройка не влияет на истории, личные страницы и другие соцсети.

## Фото в первом комментарии ВКонтакте

Загрузите JPEG или PNG методом загрузки медиа. При создании или редактировании черновика передайте до десяти ID через `first_comment_media_ids` в теле JSON. Поле `media_ids` относится к самой записи. Выберите хотя бы одну цель ВКонтакте с доступом к загрузке фото и при необходимости добавьте текст в `first_comment`. ВКонтакте может обработать фото при загрузке. Другие цели получают текст комментария, если поддерживают его. При редактировании пустой массив удаляет фото комментария, отсутствие поля сохраняет их.

Чтобы сохранить исходные байты и метаданные в медиатеке ВедиSMM, укажите текстовое поле `preserve_original=true` в multipart-запросе.

Добавьте поле через `form.append("preserve_original", "true")` в тот же `FormData`, что и файл.

## Агентские клиенты

Операции `listAgencyClients`, `inviteAgencyClient` и `revokeAgencyClient` входят в сервис агентства и работают с `agency:read` / `agency:write`. Клиент подтверждает приглашение в веб-кабинете.
