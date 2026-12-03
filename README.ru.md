# VediSMM SDK для TypeScript и JavaScript

Официальный TypeScript/JavaScript-клиент без runtime-зависимостей для
[пользовательского API VediSMM v1](https://vedismm.ru/docs/api). Клиент покрывает
все 108 публичные пользовательские операции. Административных методов намеренно
нет.

> Ветка `0.1.x` предназначена для проверки интерфейса до 1.0. Исходный код и
> неизменяемый Git-тег уже публичны; публикация в npm будет включена после первой
> внешней интеграции.

[English](README.md) · [Полное руководство](docs/ru/guide.md) ·
[OpenAPI-контракт](https://github.com/VediSMM/api-contract)

## Установка

До публикации в npm устанавливайте неизменяемый Git-тег:

```bash
npm install github:VediSMM/sdk-typescript#v0.3.0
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

Контракт `1.5.0`, 108 операции, SHA-256
`c058b133b3ce1176c383038729c818d482610b80ac715b209cd5571176b24b53`.

Лицензия MIT. Сообщение об уязвимости: [SECURITY.md](SECURITY.md).
