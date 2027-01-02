# Руководство TypeScript SDK

## Настройка и authentication

По умолчанию `VediSMM` использует `https://vedismm.ru/api/v1`. Передайте токен
строкой либо async-provider; SDK никогда не сохраняет токен на диск. Provider
вызывается один раз на логический авторизованный запрос и не вызывается для
публичных операций.

Авторизованные запросы передают один credential одновременно в стандартном
`Authorization: Bearer` и резервном заголовке VediSMM `X-API-Token`. Это
сохраняет авторизацию за proxy, удаляющими `Authorization`; API отдаёт приоритет
стандартному заголовку. Оба заголовка управляются SDK и не должны логироваться.

```ts
const sdk = new VediSMM({
  accessToken: () => tokenVault.read(),
  timeoutMs: 30_000,
  maxRetries: 2,
});
```

Пользовательский `baseUrl` должен использовать HTTPS; HTTP разрешён только для
localhost-тестов. Запросы с токеном выполняются с `redirect: "manual"`, поэтому
Bearer credential не уйдёт на другой origin.

## Вызов операций

Каждая из 126 OpenAPI-операций находится в своём предметном сервисе:

```ts
await sdk.posts.createPostDraft({
  idempotencyKey: createIdempotencyKey(),
  body: { title: "Запуск", content: "Текст", account_ids: [42] },
});

await sdk.posts.updatePostDraft({
  path: { id: 101 },
  ifMatch: '"3"',
  body: { title: "Новая версия" },
});
```

Path-параметры кодируются, массивы query становятся повторяющимися ключами.
Пользовательские заголовки не могут подменить `Authorization`, `Host`,
`Content-Length`, `Idempotency-Key` или `If-Match`.

## Errors и диагностика

Доступны отдельные классы `RateLimitError`, `PreconditionFailedError`,
`TimeoutError`, `CancelledError`, `DecodeError`, `RedirectError`,
`TransportError` и общий `ApiError`. API-ошибка сохраняет `status`, стабильный
`code`, безопасный `detail`, validation `errors`, `requestId` и ограниченный
`retryAfterMs`. Секреты скрываются в сообщениях, вложенных ошибках и causes.

## Idempotency и повторы

Создавайте `createIdempotencyKey()` один раз на логическую изменяющую операцию.
SDK сохраняет этот ключ между ограниченными попытками. Небезопасный запрос без
ключа не повторяется. Для допустимых повторов учитываются только временные
ошибки, ограниченный `Retry-After` и exponential backoff с jitter.

## ETag и конкуренция

Сохраните `result.etag` и передайте как `ifMatch`. Ответ `412` становится
`PreconditionFailedError`: перечитайте ресурс и только затем принимайте решение
о новом изменении.

## Раскладка фотографий в сообществе ВКонтакте

Для обычной записи с 2–10 фотографиями без других медиа передайте `vk_photo_layout` на одном уровне с `media_ids`. Значение `"grid"` включает сетку, `"carousel"` — карусель по умолчанию. Если пропустить поле в PATCH, сохранится прежний выбор. Настройка не влияет на истории, личные страницы и другие соцсети.

Подставьте ID подключённого сообщества и двух загруженных фотографий. Пример проверяет ограничения и сохраняет черновик без публикации.

```ts
import { createIdempotencyKey, type PostConstraintRequest } from "@vedismm/sdk";

const body: PostConstraintRequest = {
  account_ids: [42], media_ids: [31, 32], vk_photo_layout: "grid",
};
await sdk.posts.checkPostConstraints({ body });
const saved = await sdk.posts.createPostDraft({ body, idempotencyKey: createIdempotencyKey() });
console.log(saved.data.data.options.vk_photo_layout);
```

Чтобы вернуть карусель, вызовите `updatePostDraft` с актуальным ETag и телом `{"vk_photo_layout": "carousel"}`. Для `createPluginPublicationDraft` добавьте в запрос `project_id`. В сохранённой записи раскладка доступна в `data.options.vk_photo_layout`. Перед подтверждением публикации проверьте поле `data.vk_photo_layout` в ответе `preflightPluginPublication`.

## Трекинговые ссылки и аналитика кликов

`trackingLinks` покрывает полный immutable lifecycle. Для создания обязателен
стабильный idempotency key. `disable` и `archive` требуют последний сильный
ETag, возвращённый create/get. Отключение прекращает redirect, а архив скрывает
ссылку из списка, не меняя redirect. Метода обновления destination намеренно
нет: для другого адреса создайте новую ссылку.

```ts
const created = await sdk.trackingLinks.create(
  { destination_url: "https://example.com/article?campaign=launch#details" },
  { idempotencyKey: createIdempotencyKey() },
);

const link = created.data.data;
await sdk.trackingLinks.archive(link.id, { ifMatch: created.etag! });

for await (const active of sdk.trackingLinks.iterate({ limit: 50 })) {
  console.log(active.short_url);
}
```

В `trackingAnalytics` есть шесть typed endpoint-ов: `summary`, `timeseries`,
`links`, `posts`, `sources` и `geo`. Каждый запрос требует включительный
UTC-диапазон не более 366 дней; дополнительно доступны `link_id`, `post_id` и
точный network filter. Три list endpoint-а имеют typed cursor-итераторы
`iterateLinks`, `iteratePosts` и `iterateSources`: они сохраняют полный фильтр и
следуют только opaque cursor, полученному от сервера.

```ts
const filter = {
  from: "2026-08-01",
  to: "2026-08-13",
  network: "telegram",
} as const;

const summary = await sdk.trackingAnalytics.summary(filter);
const geo = await sdk.trackingAnalytics.geo(filter);
console.log(summary.data.data.unique_visitors, geo.data.data.countries);
```

Города представлены локальной GeoJSON `FeatureCollection` с coarse-точками
`[longitude, latitude]`. API возвращает только privacy-safe агрегаты — без raw
IP, User-Agent, fingerprint, ciphertext, полного referer path и внешних tile
URL.

Сокращение ссылок публикации и добавление источника включаются явно.
`TrackingSettings` всегда содержит оба boolean; frozen-константа
`DEFAULT_TRACKING_SETTINGS` равна
`{ shorten_links: false, add_source: false }`.

```ts
await sdk.posts.createPostDraft({
  idempotencyKey: createIdempotencyKey(),
  body: {
    title: "Запуск",
    content: "Читайте https://example.com/article",
    account_ids: [42],
    options: {
      tracking: { shorten_links: true, add_source: true },
    },
  },
});
```

## Pagination

`paginate` следует только серверному `meta.next_cursor`, обнаруживает зацикленный
cursor и поддерживает отмену через `AbortSignal`.

## Media

Для upload передайте `FormData` в `uploadMedia`; boundary задаст runtime. Не
устанавливайте multipart `Content-Type` вручную. Binary download возвращает
`ReadableStream<Uint8Array>`, поэтому файл не обязан целиком находиться в памяти.

## Jobs

`waitForJob` опрашивает `getPublicationJob` с конечным timeout и отменой.
`succeeded` и `partially_succeeded` возвращаются вызывающему коду; `failed` и
`cancelled` создают `JobFailedError` с финальным объектом задания.

## Webhooks

В `verifyWebhookSignature` передавайте исходные bytes тела до JSON parsing.
Helper проверяет `v1=` HMAC-SHA256 constant-time сравнением и контролирует окно
timestamp. Для replay-защиты передайте атомарный `ReplayStore.claim(eventId)` из
БД или кэша: `true` разрешён только при первом захвате ID.

## Пользовательский transport

Свой `fetch` можно передать для proxy, observability и тестов. Он получает уже
подготовленные URL и безопасные параметры. Не журналируйте `Authorization` и
webhook secret внутри пользовательского транспорта.


## Проверка расписания, импорт CSV и восстановление публикаций

| Операция | SDK |
| --- | --- |
| Проверка расписания | `sdk.calendar.getCalendarReadiness` |
| Предпросмотр импорта | `sdk.calendar.previewCalendarImport` |
| Запись импорта | `sdk.calendar.commitCalendarImport` |
| Восстановление копии | `sdk.jobs.recoverPostTarget` |

Проверка календаря за ближайшие семь дней показывает конкретные публикации под риском и действие по каждому подключению. Проверяйте состояние и данные восстановления каждой копии в постах с несколькими целями. Успешные и неопределённые отправки исключаются из восстановления.

Для импорта CSV сначала загрузите изображения в медиатеку. Передайте текст CSV и соответствие имён файлов ID загруженных изображений. Проверьте строки предпросмотра и исправьте блокирующие ошибки. Для записи в расписание передайте те же входные данные, `preview_hash` и новый `Idempotency-Key`. Изменившийся предпросмотр требует повторной проверки. Сохраняйте ключ для точного повтора запроса после обрыва связи.

Переподключение выполняется через штатный сценарий авторизации. После восстановления передайте точный `target_id` пропущенной копии. Необязательная версия поста `version` защищает от устаревшего выбора. Для отправки позже укажите будущее `scheduled_at` в формате RFC 3339. Проверяйте статус задания перед тем, как считать копию опубликованной. [Документация REST API](https://vedismm.ru/docs/api).

## История к записи сообщества ВК

Перед созданием черновика передайте `{"account_ids":[42],"content":"Новости","vk_story":true}` в `POST /posts/constraints`. Замените 42 на ID подключения сообщества. Поле `vk_story` верхнего уровня также принимают создание и изменение записи и создание черновика плагина. По умолчанию оно выключено. В PATCH пропуск сохраняет выбор, false отключает историю. Проверьте `options.vk_story` в записи и `vk_story` при предварительной проверке публикации.

После успешной публикации на стене каждого сообщества, в том числе по расписанию, отдельно выходит история со ссылкой на запись. Она использует первое вложение (фото или MP4), без вложений — карточку с началом текста. При ошибке проверьте статус истории отдельно. Повторять публикацию на стене не нужно. Опция недоступна для личных страниц и самостоятельных историй.

Передайте `comments_disabled_for` со значением `["vk","ok"]`, чтобы закрыть комментарии в выбранных сетях. Не добавляйте туда первый комментарий. В карусели ВК задайте по одному кадру на выбранное фото в `vk_photo_crops`, например `[{"media_id":31,"x":0,"y":0,"width":10000,"height":8000}]`. Координаты отсчитываются от левого верхнего угла в десятитысячных долях ширины и высоты исходника. Для сброса любого из списков передайте [] в PATCH.

[Справочник всех 126 методов с параметрами, правами и ответами](https://vedismm.ru/docs/api) включает аналитику записей ВК, мобильную активность, список комментариев, просмотр ветки и ответ.

## Кнопка под фото ВКонтакте

Передайте `"vk_message_button": true` на верхнем уровне запроса проверки или создания черновика. Выберите сообщество с включёнными сообщениями, подключённое через VK ID, и приложите от 1 до 10 фото без видео. Кнопка «Написать сообществу» открывает чат с группой, в которой опубликован пост. В ответе проверьте `options.vk_message_button`, при проверке перед публикацией — `vk_message_button`. В PATCH пропуск поля сохраняет выбор, `false` отключает кнопку. После изменения подтвердите публикацию заново.

## Аудитория

Метод `getAnalyticsAudienceReport` в разделе аналитики вызывает `GET /api/v1/analytics/audience-report?days=30&limit=20&page=1` с правом `analytics:read`. Можно указать `network` и `account_id`. В `data.overview` и `groups` — итоги за сегодня по UTC, в `rows` — аккаунты и последние замеры, в `series` — история за 7, 30 или 90 дней с обеими границами. При `has_more=true` запросите следующую страницу аккаунтов. Не складывайте сводки страниц. `null` означает отсутствие замера. Изменения за 1, 7 и 30 дней учитывают только объекты с замерами на обе даты.

Для пользовательских интеграций выбирайте `/analytics/audience-report`. Маршрут `/mobile/audience` предназначен для сессии мобильного приложения.

<!-- vedismm:begin -->
## Только аналитика одного сообщества ВК

В сессии владельца вызовите `createPersonalToken`. Передайте `vk_account_id` из `listAccounts` и единственное право `analytics:read` в `scopes`. Доступны `getAnalyticsAudienceReport` и `listAnalyticsVkPosts` только для этого подключения. Пропустите `account_id` и `group_id`. Для автопостинга создайте отдельный токен. [Примеры REST](https://vedismm.ru/docs/api#vk-analytics-token)

## Сайт клиента агентства

Попросите владельца включить «Разрешить ChatGPT и API» в разделе «Доступ агентств». В списке клиентов выберите «Токен для сайта». Укажите его как Bearer-токен только на сервере этого сайта. Для каждого клиента используйте отдельную конфигурацию. Проверьте список площадок и начните с черновика. При смене клиента сбросьте сохранённые ID площадок, проектов и постов. После отзыва разрешения остановите очередь и запросите новый токен. Не передавайте ключ в чат или браузер.

## Подключение ВК и доступ к одному сообществу

Для ручного подключения через `startAccountConnection` используйте право `accounts:write`, новый `Idempotency-Key` и тело `{"network":"vk","mode":"manual","credentials":{"access_token":"<ключ сообщества>","community":"club123"}}`. Сервер проверяет владельца ключа и доступ к стене. Без поля `community` сервер определяет адресата по ключу. Для видео используйте VK ID.

Для приложения, которому нужно одно сообщество, создайте отдельный токен ВедиSMM. В `createPersonalToken` передайте `vk_account_id` из `listAccounts`. Это ID подключения ВедиSMM. Пример тела запроса для `createPostDraft` с таким токеном — `{"account_ids":[42],"content":"Черновик"}`. Замените 42 на свой ID. При 403 `community_token_restricted` проверьте адресата и принадлежность файлов этому токену. [Проверка без публикации](https://vedismm.ru/docs/api#vk-community-token)

Лимит кабинета для всех интеграций составляет 120 запросов в минуту и 3000 в час. При HTTP 429 дождитесь срока из `Retry-After`.

## Threads

Если доступно подключение Threads, используйте OAuth. Через `listAccounts` проверьте `token_expires_at` и `recommended_action`. При `reconnect` попросите владельца войти заново. Проверьте результат задания и конкретного адресата. ID контейнера ещё не подтверждает публикацию. Если результат неизвестен, сверьте профиль перед повтором.

## RSS и Atom

Используйте токен владельца. С правом `posts:read` вызовите `POST /api/v1/rss/preview` и покажите примеры, режим, расписание и площадки владельцу. Для изменения передайте ID источника и текущую версию. После подтверждения отправьте те же настройки с одноразовым `preview_token` в течение 15 минут через `POST /api/v1/rss/sources` или `PUT /api/v1/rss/sources/{id}`. Существующие записи пропускаются. Для записи нужны `posts:write`, `posts:publish` и новый Idempotency-Key на каждое действие. Повторяйте тот же запрос с тем же ключом только при сбое связи. Для паузы отправьте JSON с полем `version` в `POST /api/v1/rss/sources/{id}/pause`. При конфликте заново прочитайте настройки и согласуйте изменения.
<!-- vedismm:end -->
