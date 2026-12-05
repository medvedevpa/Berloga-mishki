# Архитектура

Статический HTML/PWA без backend, БД-сервиса и регистрации. Авторские модули → esbuild → хэшированный ESM выпуск. Динамические сцены ленивые. HTML и CSS выпуска создаёт tools/build-release.cjs; cache list — tools/update-cache.py. Исходники не переносить в index.html.

| Зона | Файлы / контракт |
| --- | --- |
| Общее состояние и старые игры | app.js, *-data.js; localStorage speechplay.v3 |
| Общая речь | local-voice.js: say, stop, isSpeaking, whenIdle; matvey:speech |
| Студия взрослого | voice-studio.js, voice-processing.js; прежняя IndexedDB clips |
| Словарь и профиль | vocabulary.js: публичные стабильные ID + локальный профиль |
| Родительский интерфейс | speech-parent.js |
| Автобус V18 | bus-game.js / bus-scene.js; css/bus.css; tools/build-bus.py |
| Новые пузыри | bubble-game.js; ленивый bubble-scene.js / Three |
| Ввод аудио | audio-capture.js + speech-worklet-v17.js |
| ASR | speech-engine.js / Worker; speech-session.js / эпохи отмены |
| Наборы ресурсов | resource-manifest.js + resources.js, SHA-256 |
| Прежние 3D-миры | picnic-scene.js, world-games-scene.js, sculpted-models.js |
| PWA | pwa.js, sw.js; отдельный core и optional cache |

## Хранение

- `speechplay.v3`: прежний прогресс, reviewCards, семейные данные; добавлен speechProfile и speechRepeatPauseMs.
- `speechplay-voice` v1 / `clips`: прежние Blob взрослого, без миграции схемы.
- `speechplay.voice.library.v1`: текстовые списки студии V16.
- `matvey-v18-bus-1`: оболочка/обычные изображения/готовые модули/worklet.
- `matvey-optional-v1`: проверенные отдельные пакеты; сохранять при обновлении core.
- Vosk IDBFS `/vosk`: распакованные веса, не микрофонные записи.

## Жизненный цикл

Смена экрана закрывает студию/пузыри/автобус, останавливает речь и предыдущие микрофоны. 3D-миры освобождают GPU через прежний dispose. Голосовая сессия закрывает треки, узлы, порт и AudioContext, а при выходе — Worker/model. Асинхронный ответ с устаревшей эпохой не меняет игру.

Основной SW устанавливается целиком до активации, не очищает localStorage/IndexedDB. 3D GLB загружаются отдельно вручную или при первом сетевом входе; прежние assets/models после сетевого запроса сохраняются в optional. Новый bus pack для гарантированного офлайн взрослый скачивает отдельной кнопкой с SHA-256. Доступность модели для офлайн не приравнивается к проверке совместимости устройства.

Новые версии менять через package version, CACHE и сборку; для сырых worklet/vendor/model URL использовать новые неизменяемые имена при изменении содержимого. Не редактировать готовые bundle или читать мегабайтные vendor-файлы для обычной задачи.

## V20 — общая домашняя локация

Домик и телефон имеют один renderer, новые версионные GLB и прежнюю SpeechSession. Состояния и управление — house-game.js, контент — house-data.js, графика — house-scene.js/house-guests.js. Две игры используют прежний профиль, Vocabulary Engine, local-voice и optional cache. Сборка передаёт версию в URL регистрации SW. Подробности — [HOUSE_ARCHITECTURE.md](HOUSE_ARCHITECTURE.md).

## V21 — транспорт

Две лениво загружаемые сцены используют общий контроллер, настройки, синтез эффектов и управление GPU. Запускается один мир. Карта маршрутов, исходники моделей и границы модулей — [TRANSPORT_ARCHITECTURE.md](TRANSPORT_ARCHITECTURE.md).
