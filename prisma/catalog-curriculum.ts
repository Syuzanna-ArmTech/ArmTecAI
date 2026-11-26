// Authored, versioned curriculum. Seed only creates missing records; staff edits survive reruns.
export const L = (hy: string, en: string, ru: string) => ({ hy, en, ru });
export type Localized = ReturnType<typeof L>;
type Unit = {
  slug: string;
  title: Localized;
  theory: Localized;
  example: Localized;
  code?: string;
  task: Localized;
  question: Localized;
  choices: Localized[];
  minutes: number;
};
const unit = (
  slug: string,
  title: Localized,
  theory: Localized,
  example: Localized,
  task: Localized,
  question: Localized,
  choices: Localized[],
  code?: string,
  minutes = 45,
): Unit => ({
  slug,
  title,
  theory,
  example,
  task,
  question,
  choices,
  code,
  minutes,
});
export const newCurriculum = [
  {
    slug: 'nodejs',
    category: 'backend',
    kind: 'CODE' as const,
    symbol: 'N',
    title: L(
      'Node.js ծրագրավորում',
      'Node.js Programming',
      'Программирование на Node.js',
    ),
    description: L(
      'Ստեղծիր սերվերային ծրագրեր՝ մոդուլներից և ֆայլերից մինչև REST API, PostgreSQL և անվտանգ նույնականացում։ Յուրաքանչյուր փուլում նախագծիր, բացատրիր և ներկայացրու աշխատող կոդ՝ ուսուցչի գնահատման համար։',
      'Build server applications from modules and files to REST APIs, PostgreSQL and secure authentication. Design, explain and submit working code for teacher review at every stage.',
      'Создавайте серверные приложения: от модулей и файлов до REST API, PostgreSQL и безопасной аутентификации. Проектируйте, объясняйте и сдавайте код на проверку преподавателю.',
    ),
    prerequisite: L(
      'Խորհուրդ է տրվում JavaScript-ի փոփոխականների, ֆունկցիաների և Promise-ի իմացություն։',
      'Recommended: JavaScript variables, functions and promises.',
      'Рекомендуется знание переменных, функций и Promise в JavaScript.',
    ),
    sources: [
      'https://nodejs.org/en/learn',
      'https://expressjs.com/en/guide/routing.html',
      'https://www.postgresql.org/docs/current/tutorial.html',
    ],
    lessons: [
      unit(
        'introduction',
        L(
          'Ներածություն Node.js-ին',
          'Introduction to Node.js',
          'Введение в Node.js',
        ),
        L(
          'Node.js-ը JavaScript-ի գործարկման միջավայր է դիտարկիչից դուրս։ Այն հարմար է ցանցային և ֆայլային մուտք/ելք ունեցող ծառայությունների համար։ Այստեղ window կամ document չկան. սերվերի կարգավորումները հասանելի են process.env-ի միջոցով։ Իրադարձությունների օղակը կազմակերպում է ասինխրոն գործողությունների ավարտը, իսկ երկար հաշվարկը կարող է արգելափակել հարցումների սպասարկումը։ Կարգավորումները և գաղտնիքները մի պահիր կոդի մեջ։',
          'Node.js runs JavaScript outside the browser. It suits network and file I/O services. There is no window or document; server configuration comes from process.env. The event loop schedules asynchronous completion, while long computations can block request handling. Keep secrets outside source code.',
          'Node.js выполняет JavaScript вне браузера и подходит для сетевых сервисов и работы с файлами. window и document отсутствуют; настройки доступны через process.env. Цикл событий организует завершение асинхронных операций, но длительные вычисления блокируют обработку запросов. Не храните секреты в исходном коде.',
        ),
        L(
          'Օրինակը կարդում է միջավայրը և տպում այն։ Առանց փոփոխականի ստացվում է development։ Սա կարգավորման ընթերցում է, ոչ գաղտնիքի հրապարակման թույլտվություն։',
          'The example reads the environment and prints it, defaulting to development. Reading configuration does not justify printing secrets.',
          'Пример читает окружение и выводит development по умолчанию. Чтение настроек не означает, что секреты можно выводить в журнал.',
        ),
        L(
          'Ստեղծիր app.mjs, որը ստանում է APP_NAME-ը միջավայրից և տպում ողջույն։ Ներկայացրու բացակայող փոփոխականի մշակումը և բացատրիր, թե ինչու այստեղ document չկա։',
          'Create app.mjs that reads APP_NAME and prints a greeting. Handle a missing value and explain why document is unavailable.',
          'Создайте app.mjs, читающий APP_NAME и выводящий приветствие. Обработайте отсутствие значения и объясните, почему document недоступен.',
        ),
        L(
          'Ո՞ր օբյեկտն է տալիս սերվերի միջավայրի փոփոխականները։',
          'Which object exposes server environment variables?',
          'Какой объект предоставляет переменные окружения сервера?',
        ),
        [
          L('process.env', 'process.env', 'process.env'),
          L('document.env', 'document.env', 'document.env'),
          L('window.storage', 'window.storage', 'window.storage'),
        ],
        "const mode = process.env.NODE_ENV ?? 'development';\nconsole.log(mode);",
      ),
      unit(
        'modules-npm',
        L('Մոդուլներ և npm', 'Modules and npm', 'Модули и npm'),
        L(
          'Մոդուլը մեկ պատասխանատվությամբ ֆայլ է, որը export-ով բացում է անհրաժեշտ արժեքները։ import-ը միացնում է կախվածությունները։ ES մոդուլների համար օգտագործիր .mjs կամ package.json-ում type: module։ npm-ը կառավարում է փաթեթները, իսկ lock ֆայլը գրանցում է լուծված տարբերակները։ npm ci-ն վերարտադրում է lock ֆայլի տեղադրումը։ Ստուգիր փաթեթի աղբյուրը և սպասարկումը, մի ավելացրու գաղտնիքներ package.json-ում։',
          'A module is a file with one responsibility and explicit exports. Imports connect dependencies. Use .mjs or type: module for ES modules. npm manages packages; the lockfile records resolved versions. npm ci reproduces that installation. Review package provenance and maintenance; package.json must not contain secrets.',
          'Модуль — файл с одной ответственностью и явными экспортами. import связывает зависимости. Для ES-модулей используйте .mjs или type: module. npm управляет пакетами, lock-файл фиксирует версии, npm ci воспроизводит установку. Проверяйте происхождение и поддержку пакетов; не помещайте секреты в package.json.',
        ),
        L(
          'math.mjs-ը արտահանում է ֆունկցիա, իսկ app.mjs-ը այն ներմուծում է հարաբերական ուղով՝ ընդլայնումը ներառելով։',
          'math.mjs exports a function; app.mjs imports it using a relative path including the extension.',
          'math.mjs экспортирует функцию, а app.mjs импортирует её по относительному пути с расширением.',
        ),
        L(
          'Բաժանիր գնի հաշվարկը երկու մոդուլի։ Կցիր package.json-ը, նշիր npm ci-ի նպատակը և բացատրիր named export-ը։',
          'Split a price calculation into two modules. Include package.json, explain npm ci and a named export.',
          'Разделите расчёт цены на два модуля. Приложите package.json, объясните npm ci и именованный экспорт.',
        ),
        L(
          'Ո՞ր ֆայլն է գրանցում կախվածությունների լուծված տարբերակները։',
          'Which file records resolved dependency versions?',
          'Какой файл фиксирует разрешённые версии зависимостей?',
        ),
        [
          L('package-lock.json', 'package-lock.json', 'package-lock.json'),
          L('README.md', 'README.md', 'README.md'),
          L('.env', '.env', '.env'),
        ],
        "// math.mjs\nexport const total = (price, count) => price * count;\n// app.mjs\nimport { total } from './math.mjs';\nconsole.log(total(500, 3));",
      ),
      unit(
        'files-path',
        L(
          'Ֆայլային համակարգ և Path',
          'File System and Path',
          'Файловая система и Path',
        ),
        L(
          'node:fs/promises-ը տալիս է Promise վերադարձնող ֆայլային գործողություններ։ readFile-ի համար նշիր utf8, եթե պետք է տեքստ։ node:path-ը միացնում և նորմալացնում է ուղիները։ path.join-ը ինքնուրույն անվտանգության սահման չէ. օգտատիրոջ ուղին կարող է պարունակել ../։ Թույլատրիր միայն հայտնի ֆայլեր և ստուգիր վերջնական ուղու պատկանելությունը պահեստին։ Մշակիր ENOENT-ը, մի վերադարձիր սերվերի ներքին ուղիները օգտատիրոջը։',
          'node:fs/promises offers promise-based file operations. Specify utf8 when reading text. node:path joins and normalizes paths, but path.join alone is not a security boundary: user input may contain ../. Allow known files and verify resolved paths stay inside storage. Handle ENOENT without exposing internal server paths.',
          'node:fs/promises предоставляет файловые операции на Promise. Для текста задайте utf8. node:path соединяет и нормализует пути, но path.join не защищает от ../. Разрешайте известные файлы и проверяйте, что итоговый путь остаётся внутри хранилища. Обрабатывайте ENOENT без раскрытия внутренних путей.',
        ),
        L(
          'Օրինակը կարդում է նախապես հայտնի notes.txt-ը։ Չի ընդունում կամայական ուղի ցանցային հարցումից։',
          'The example reads a predefined notes.txt rather than accepting an arbitrary network-supplied path.',
          'Пример читает заранее известный notes.txt, а не произвольный путь из сетевого запроса.',
        ),
        L(
          'Գրիր ֆիքսված data/notes.txt-ը կարդացող ծրագիր։ Մշակիր բացակայող ֆայլը, բացատրիր encoding-ը և նկարագրիր ../ մուտքի կանխումը։',
          'Read a fixed data/notes.txt. Handle a missing file, explain encoding and describe how to prevent ../ traversal.',
          'Прочитайте фиксированный data/notes.txt. Обработайте отсутствие файла, объясните кодировку и предотвращение обхода через ../.',
        ),
        L(
          'Ի՞նչ է վերադարձնում readFile(path, "utf8")-ը await-ից հետո։',
          'What does readFile(path, "utf8") yield after await?',
          'Что возвращает readFile(path, "utf8") после await?',
        ),
        [
          L('Տեքստային տող', 'A text string', 'Текстовую строку'),
          L('HTTP սերվեր', 'An HTTP server', 'HTTP-сервер'),
          L('Միշտ թիվ', 'Always a number', 'Всегда число'),
        ],
        "import { readFile } from 'node:fs/promises';\nimport { resolve } from 'node:path';\ntry {\n  console.log(await readFile(resolve('data', 'notes.txt'), 'utf8'));\n} catch (error) {\n  console.error(error.code === 'ENOENT' ? 'Missing file' : 'Read failed');\n}",
      ),
      unit(
        'async',
        L(
          'Ասինխրոն ծրագրավորում',
          'Asynchronous Programming',
          'Асинхронное программирование',
        ),
        L(
          'Promise-ը ներկայացնում է գործողության ապագա արդյունքը։ await-ը դադարեցնում է ընթացիկ async ֆունկցիան, ոչ ամբողջ սերվերը։ Անկախ գործողությունները կարելի է սկսել միասին Promise.all-ով, բայց դրա մերժումը չի չեղարկում մյուս գործողությունները։ Օգտագործիր try/catch և անհրաժեշտության դեպքում AbortController։ CPU-ի ծանր ցիկլը չի դառնում անվտանգ՝ պարզապես async բառ ավելացնելով։',
          'A Promise represents a future result. await pauses the current async function, not the whole server. Start independent work together with Promise.all, but rejection does not cancel the other operations. Use try/catch and AbortController where appropriate. Adding async does not make a CPU-heavy loop nonblocking.',
          'Promise представляет будущий результат. await приостанавливает текущую async-функцию, а не весь сервер. Независимые операции можно запустить через Promise.all, но отказ одной не отменяет остальные. Используйте try/catch и при необходимости AbortController. Слово async не делает тяжёлый цикл неблокирующим.',
        ),
        L(
          'Երկու անկախ ֆայլի ընթերցումը սկսվում է մինչև ընդհանուր await-ը։ Արդյունքների հերթականությունը համապատասխանում է մուտքային զանգվածին։',
          'Both independent reads begin before the shared await. Results preserve the input array order.',
          'Оба независимых чтения начинаются до общего await. Порядок результатов соответствует входному массиву.',
        ),
        L(
          'Կարդա երկու ֆայլ զուգահեռ, համեմատի՛ր հաջորդական ընթերցման հետ և ներկայացրու սխալի մշակման տարբերակը։ Չափումները նշիր միայն իրական փորձարկումից հետո։',
          'Read two files concurrently, compare sequential reading, and handle errors. Report timings only if actually measured.',
          'Прочитайте два файла параллельно, сравните с последовательным чтением и обработайте ошибки. Указывайте время только при реальном измерении.',
        ),
        L(
          'Ի՞նչ է դադարեցնում await-ը։',
          'What does await pause?',
          'Что приостанавливает await?',
        ),
        [
          L(
            'Ընթացիկ async ֆունկցիան',
            'The current async function',
            'Текущую async-функцию',
          ),
          L(
            'Բոլոր ցանցային հարցումները',
            'All network requests',
            'Все сетевые запросы',
          ),
          L(
            'Ամբողջ օպերացիոն համակարգը',
            'The whole operating system',
            'Всю операционную систему',
          ),
        ],
        "const [first, second] = await Promise.all([\n  readFile('a.txt', 'utf8'),\n  readFile('b.txt', 'utf8')\n]);\nconsole.log(first.length + second.length);",
      ),
      unit(
        'http-express',
        L(
          'HTTP սերվեր և Express.js',
          'HTTP Server and Express.js',
          'HTTP-сервер и Express.js',
        ),
        L(
          'HTTP հարցումն ունի մեթոդ, ուղի, վերնագրեր և երբեմն մարմին։ Պատասխանը պետք է ուղարկվի մեկ անգամ՝ հստակ կարգավիճակով։ Express-ը երթուղավորում է հարցումները և middleware-ով մշակում ընդհանուր քայլերը։ Սահմանիր JSON մարմնի չափի սահման, ստուգիր մուտքը և մշակիր անհայտ ուղիները։ Արտադրական սխալը չպետք է բացահայտի stack trace կամ գաղտնի կարգավորում։',
          'An HTTP request has a method, path, headers and sometimes a body. Send one response with a clear status. Express routes requests and uses middleware for shared processing. Bound JSON body size, validate inputs and handle unknown routes. Production errors must not reveal stack traces or secrets.',
          'HTTP-запрос содержит метод, путь, заголовки и иногда тело. Отправляйте один ответ с понятным статусом. Express маршрутизирует запросы и использует middleware для общих шагов. Ограничивайте размер JSON, проверяйте входные данные и неизвестные пути. Не раскрывайте stack trace и секреты в производственных ошибках.',
        ),
        L(
          'GET /health-ը վերադարձնում է JSON։ Օրինակում չկա տվյալների փոփոխություն կամ նույնականացում։',
          'GET /health returns JSON. This example neither changes data nor implements authentication.',
          'GET /health возвращает JSON. Пример не изменяет данные и не реализует аутентификацию.',
        ),
        L(
          'Ստեղծիր /health և /hello/:name երթուղիներ։ Անվան երկարությունը սահմանափակիր, ավելացրու 404 պատասխան և նկարագրիր մեկ պատասխանի կանոնը։',
          'Build /health and /hello/:name routes. Limit name length, add a 404 response and explain the one-response rule.',
          'Создайте /health и /hello/:name. Ограничьте длину имени, добавьте 404 и объясните правило одного ответа.',
        ),
        L(
          'Ո՞ր մեթոդն է նախատեսված տվյալ կարդալու համար։',
          'Which method is intended to read data?',
          'Какой метод предназначен для чтения данных?',
        ),
        [
          L('GET', 'GET', 'GET'),
          L('DELETE', 'DELETE', 'DELETE'),
          L('PATCH', 'PATCH', 'PATCH'),
        ],
        "import express from 'express';\nconst app = express();\napp.use(express.json({ limit: '16kb' }));\napp.get('/health', (_req, res) => res.json({ ok: true }));\napp.listen(3001);",
      ),
      unit(
        'rest',
        L('REST API-ի մշակում', 'REST API Development', 'Разработка REST API'),
        L(
          'REST API-ում ռեսուրսը ներկայացվում է URL-ով, իսկ գործողությունը՝ HTTP մեթոդով։ GET-ը կարդում է, POST-ը ստեղծում է, PATCH-ը մասնակի թարմացնում է, DELETE-ը ջնջում է։ Ստեղծման համար սովորաբար վերադարձվում է 201։ Սերվերը ստուգում է տվյալների կառուցվածքը և իրավունքը, անկախ ձևի ստուգումից։ Սահմանափակիր էջի չափը, մի ընդունիր օգտատիրոջ ուղարկած role-ը որպես իրավունք։',
          'A REST API identifies resources by URL and operations by HTTP method. GET reads, POST creates, PATCH partially updates and DELETE removes. Creation commonly returns 201. Validate shape and authorization on the server independently of form checks. Bound pagination and never treat a submitted role as authority.',
          'REST API обозначает ресурс URL-адресом, действие — HTTP-методом. GET читает, POST создаёт, PATCH частично обновляет, DELETE удаляет. При создании обычно возвращают 201. Сервер проверяет структуру и права независимо от формы. Ограничивайте пагинацию и не доверяйте роли из запроса.',
        ),
        L(
          'Նոր գրառման պատասխանը ներառում է միայն հանրային դաշտերը։ Սխալ վերնագրի համար վերադարձվում է 400, ոչ հաջողության կեղծ պատասխան։',
          'A created record returns only public fields. An invalid title produces 400 rather than a fabricated success.',
          'Ответ на создание содержит только публичные поля. Неверный заголовок даёт 400, а не ложный успешный ответ.',
        ),
        L(
          'Նախագծիր նշումների API՝ ստեղծում, ցուցակ, թարմացում և ջնջում։ Ներկայացրու հարցում/պատասխան օրինակներ, կարգավիճակներ և սեփականատիրոջ ստուգում։',
          'Design a notes API with create, list, update and delete. Provide request/response examples, status codes and ownership checks.',
          'Спроектируйте API заметок: создание, список, изменение и удаление. Приведите запросы, ответы, коды статуса и проверки владельца.',
        ),
        L(
          'Ո՞ր կարգավիճակն է համապատասխանում հաջող ստեղծմանը։',
          'Which status matches successful creation?',
          'Какой статус соответствует успешному созданию?',
        ),
        [
          L('201', '201', '201'),
          L('401', '401', '401'),
          L('500', '500', '500'),
        ],
        "app.post('/notes', (req, res) => {\n  if (typeof req.body.title !== 'string' || !req.body.title.trim())\n    return res.status(400).json({ error: 'Invalid title' });\n  // Persist and check ownership in the real implementation.\n  return res.status(201).json({ title: req.body.title.trim() });\n});",
      ),
      unit(
        'postgresql',
        L(
          'PostgreSQL և տվյալների բազա',
          'PostgreSQL Integration',
          'Интеграция PostgreSQL',
        ),
        L(
          'Հարաբերական բազայում աղյուսակները պահում են տողեր, բանալիները՝ ինքնություն և կապեր։ UNIQUE սահմանափակումը կանխում է կրկնությունը նույնիսկ զուգահեռ հարցումների դեպքում։ Օգտագործիր պարամետրավորված SQL կամ ORM, ոչ տողերի միացում։ Տրանզակցիան պահում է փոխկապակցված փոփոխությունները միասին։ Միգրացիաներով զարգացրու սխեման՝ նախ պահպանելով տվյալները։ Կապի URL-ը պահիր միայն սերվերի միջավայրում։',
          'Relational tables store rows, while keys define identity and relationships. A UNIQUE constraint prevents duplicates even under concurrent requests. Use parameterized SQL or an ORM, not string concatenation. Transactions keep related changes together. Evolve the schema through migrations while preserving data. Keep connection URLs server-side.',
          'Таблицы хранят строки, ключи задают идентичность и связи. UNIQUE предотвращает дубликаты даже при параллельных запросах. Используйте параметризованный SQL или ORM вместо конкатенации. Транзакции объединяют связанные изменения. Развивайте схему миграциями с сохранением данных. URL подключения храните на сервере.',
        ),
        L(
          '$1-ը պարամետրի տեղապահ է։ Էլ․ փոստի արժեքը փոխանցվում է առանձին զանգվածով և չի դառնում SQL հրահանգ։',
          '$1 is a parameter placeholder. The email is supplied separately and does not become an SQL instruction.',
          '$1 — параметр. Email передаётся отдельно и не становится SQL-инструкцией.',
        ),
        L(
          'Նախագծիր users և notes աղյուսակներ՝ արտաքին բանալիով։ Ներկայացրու պարամետրավորված սեփական նշումների հարցում և կրկնվող email-ի մշակումը։',
          'Design users and notes tables with a foreign key. Submit a parameterized own-notes query and duplicate-email handling.',
          'Спроектируйте users и notes с внешним ключом. Представьте параметризованный запрос своих заметок и обработку дубликата email.',
        ),
        L(
          'Ո՞րն է նվազեցնում SQL injection-ի վտանգը։',
          'What reduces SQL injection risk?',
          'Что снижает риск SQL-инъекции?',
        ),
        [
          L(
            'Պարամետրավորված հարցում',
            'A parameterized query',
            'Параметризованный запрос',
          ),
          L(
            'Մուտքը SQL-ին միացնելը',
            'Concatenating input into SQL',
            'Конкатенация ввода с SQL',
          ),
          L(
            'Միայն կոճակը թաքցնելը',
            'Only hiding a button',
            'Только скрытие кнопки',
          ),
        ],
        "const result = await pool.query(\n  'SELECT id, email FROM users WHERE email = $1',\n  [email]\n);",
      ),
      unit(
        'security',
        L(
          'Նույնականացում և սերվերի անվտանգություն',
          'Authentication and Backend Security',
          'Аутентификация и безопасность сервера',
        ),
        L(
          'Նույնականացումը պարզում է՝ ով է օգտատերը, իսկ լիազորումը՝ ինչ կարող է անել։ Գաղտնաբառը պահիր հուսալի հեշով, ոչ պարզ տեքստով կամ վերադարձելի գաղտնագրմամբ։ Նիստի պատահական տոկենը ուղարկիր HttpOnly, Secure cookie-ով և սահմանիր ժամկետ։ Յուրաքանչյուր մասնավոր հարցման մեջ ստուգիր սեփականատիրոջը։ Սահմանափակիր մուտքի փորձերը, պաշտպանիր փոփոխող հարցումները CSRF-ից և գրանցիր կարևոր վարչական գործողությունները առանց գաղտնիքների։',
          'Authentication establishes identity; authorization determines permitted actions. Store passwords with a strong password hash, never plaintext or reversible encryption. Put random session tokens in HttpOnly, Secure cookies with expiration. Check ownership on every private query. Rate-limit login attempts, protect mutations against CSRF and audit sensitive administrative actions without secrets.',
          'Аутентификация устанавливает личность, авторизация — разрешённые действия. Храните стойкий хеш пароля, не открытый текст и не обратимое шифрование. Случайный токен сессии передавайте в HttpOnly, Secure cookie с ограниченным сроком. Проверяйте владельца каждого частного запроса. Ограничивайте попытки входа, защищайте изменения от CSRF и ведите аудит без секретов.',
        ),
        L(
          'Հարցման մեջ միաժամանակ նշվում են գրառման id-ն և սերվերի նիստից ստացված userId-ն։ Մուտքային userId-ին վստահել չի կարելի։',
          'The query combines the record id and the userId derived from the server session. Never trust a userId supplied by the client.',
          'Запрос сочетает id записи и userId из серверной сессии. Нельзя доверять userId, присланному клиентом.',
        ),
        L(
          'Ներկայացրու նշումների հավելվածի սպառնալիքների ցանկ և նույնականացված թարմացման երթուղի։ Բացատրիր ուրիշի նշման փոփոխման, CSRF-ի և գաղտնաբառի արտահոսքի կանխումը։',
          'Submit a threat model and an authenticated note-update route. Explain prevention of cross-user edits, CSRF and password disclosure.',
          'Представьте модель угроз и защищённый маршрут обновления заметки. Объясните защиту от изменения чужих данных, CSRF и утечки паролей.',
        ),
        L(
          'Որտեղի՞ց պետք է վերցնել սեփականատիրոջ userId-ն։',
          'Where should the owner userId come from?',
          'Откуда брать userId владельца?',
        ),
        [
          L(
            'Ստուգված սերվերային նիստից',
            'A verified server session',
            'Из проверенной серверной сессии',
          ),
          L(
            'Ձևի թաքնված role դաշտից',
            'A hidden role form field',
            'Из скрытого поля role',
          ),
          L(
            'URL-ի ցանկացած userId-ից',
            'Any userId in the URL',
            'Из любого userId в URL',
          ),
        ],
        'const note = await db.note.findFirst({\n  where: { id: noteId, userId: session.user.id }\n});\nif (!note) return res.status(404).end();',
      ),
    ],
  },
  {
    slug: 'reactjs',
    category: 'frontend',
    kind: 'CODE' as const,
    symbol: '⚛',
    title: L(
      'React.js ծրագրավորում',
      'React.js Programming',
      'Программирование на React.js',
    ),
    description: L(
      'Կառուցիր բաղադրիչներով ինտերֆեյսներ՝ JSX, props, state և hooks։ Սովորիր ձևեր, երթուղավորում ու API տվյալներ և ավարտիր կիրառելի փոքր հավելվածով։ Կոդը ներկայացվում է ուսուցչի ստուգման, ոչ սերվերի վրա գործարկման համար։',
      'Build component-based interfaces with JSX, props, state and hooks. Learn forms, routing and API data, then assemble a small usable application. Code is submitted for teacher review, not execution on the server.',
      'Создавайте интерфейсы из компонентов с JSX, props, state и hooks. Освойте формы, маршрутизацию и API, затем соберите небольшое приложение. Код отправляется преподавателю, а не выполняется на сервере.',
    ),
    prerequisite: L(
      'JavaScript-ի ֆունկցիաներ, օբյեկտներ, զանգվածներ և HTML/CSS-ի հիմունքներ։',
      'JavaScript functions, objects, arrays and basic HTML/CSS.',
      'Функции, объекты и массивы JavaScript, основы HTML/CSS.',
    ),
    sources: [
      'https://react.dev/learn',
      'https://reactrouter.com/start/declarative/installation',
    ],
    lessons: [
      unit(
        'introduction',
        L('Ներածություն React-ին', 'Introduction to React', 'Введение в React'),
        L(
          'React-ը ինտերֆեյսների գրադարան է։ Բաղադրիչը ֆունկցիա է, որը նկարագրում է էկրանի մի մասը։ Նկարագրական մոտեցման դեպքում դու նշում ես՝ ինչ ցույց տալ տվյալ վիճակի համար, իսկ React-ը համադրում է արդյունքը։ Բաղադրիչները պետք է լինեն մաքուր render-ի ժամանակ. մի փոխիր արտաքին տվյալներ կամ DOM-ը render-ի ներսում։ Սկսիր փոքր, վերօգտագործելի մասերից և բարձրատառ անուններից։',
          'React is a UI library. A component is a function describing part of the screen. Declarative code specifies what to show for the current state, and React reconciles the result. Keep rendering pure: do not mutate external data or the DOM during render. Start with small reusable pieces and capitalized names.',
          'React — библиотека интерфейсов. Компонент — функция, описывающая часть экрана. Декларативный код задаёт, что показать для текущего состояния, а React согласует результат. Рендер должен быть чистым: не меняйте внешние данные и DOM во время рендера. Начинайте с небольших компонентов с заглавными именами.',
        ),
        L(
          'Welcome-ը վերադարձնում է վերնագիր։ Այն օգտագործվում է որպես JSX թեգ և չի պահանջում ձեռքով DOM ստեղծել։',
          'Welcome returns a heading and is used as a JSX tag, without manual DOM creation.',
          'Welcome возвращает заголовок и используется как JSX-тег без ручного создания DOM.',
        ),
        L(
          'Ստեղծիր Welcome և CourseIntro բաղադրիչներ։ Միացրու դրանք App-ում և բացատրիր յուրաքանչյուրի պատասխանատվությունը։',
          'Create Welcome and CourseIntro components. Compose them in App and explain each responsibility.',
          'Создайте Welcome и CourseIntro. Объедините их в App и объясните ответственность каждого.',
        ),
        L(
          'Ինչպե՞ս է կոչվում ինտերֆեյսի վերօգտագործելի մասը React-ում։',
          'What is a reusable UI piece called in React?',
          'Как называется повторно используемая часть интерфейса в React?',
        ),
        [
          L('Բաղադրիչ', 'Component', 'Компонент'),
          L('SQL աղյուսակ', 'SQL table', 'SQL-таблица'),
          L('Cookie', 'Cookie', 'Cookie'),
        ],
        'function Welcome() {\n  return <h1>ArmTec</h1>;\n}\nexport default function App() {\n  return <Welcome />;\n}',
      ),
      unit(
        'jsx-components',
        L('JSX և բաղադրիչներ', 'JSX and Components', 'JSX и компоненты'),
        L(
          'JSX-ը JavaScript-ի շարահյուսական ընդլայնում է, ոչ HTML տող։ Փակագծերը ներդնում են արտահայտություններ, իսկ className-ը սահմանում է CSS դասը։ Վերադարձրու մեկ արմատ կամ Fragment։ Թեգերը փակիր, նկարներին տուր alt, իսկ գործողություններին՝ կոճակ։ Տեքստային արժեքները React-ը escape է անում. մի կիրառիր չստուգված HTML ներմուծում։',
          'JSX is a JavaScript syntax extension, not an HTML string. Braces embed expressions; className sets a CSS class. Return one root or a Fragment. Close tags, provide image alt text and use buttons for actions. React escapes text values; avoid injecting untrusted HTML.',
          'JSX — расширение синтаксиса JavaScript, не HTML-строка. Фигурные скобки вставляют выражения, className задаёт CSS-класс. Возвращайте один корень или Fragment. Закрывайте теги, задавайте alt изображениям и используйте кнопки для действий. React экранирует текст; не вставляйте недоверенный HTML.',
        ),
        L(
          'Քարտը միացնում է վերնագիր և դասերի հաշվարկ։ {}-ում կարելի է գրել արտահայտություն, բայց ոչ if հրահանգ։',
          'The card combines a heading and lesson count. Braces accept expressions, not an if statement.',
          'Карточка объединяет заголовок и число уроков. В скобках допустимо выражение, но не инструкция if.',
        ),
        L(
          'Ստեղծիր հասանելի CourseCard՝ վերնագրով, նկարով, alt-ով և բացելու հղումով։ Բացատրիր className-ը և Fragment-ը։',
          'Build an accessible CourseCard with heading, image, alt text and an open link. Explain className and Fragments.',
          'Создайте доступный CourseCard с заголовком, изображением, alt и ссылкой. Объясните className и Fragment.',
        ),
        L(
          'Ի՞նչն է տեղադրում JavaScript արտահայտություն JSX-ում։',
          'What embeds a JavaScript expression in JSX?',
          'Что вставляет выражение JavaScript в JSX?',
        ),
        [
          L('{}', '{}', '{}'),
          L('<!-- -->', '<!-- -->', '<!-- -->'),
          L('SQL SELECT', 'SQL SELECT', 'SQL SELECT'),
        ],
        'const count = 8;\nfunction CourseCard() {\n  return <article className="card"><h2>React</h2><p>{count} lessons</p></article>;\n}',
      ),
      unit(
        'props',
        L('Props և տվյալների փոխանցում', 'Props', 'Props и передача данных'),
        L(
          'Props-ը ծնողից երեխային փոխանցվող տվյալներն են։ Դրանք կարդացվում են որպես անփոփոխ մուտք։ Destructuring-ը հարմար է անհրաժեշտ արժեքները ստանալու համար, իսկ լռելյայն արժեքը մշակում է բացակայող prop-ը։ Եթե երեխան պետք է ազդի ծնողի վրա, փոխանցիր callback։ Մի փոփոխիր prop-ի օբյեկտը տեղում. տվյալների հոսքը պահիր հստակ։',
          'Props are data passed from parent to child and treated as immutable input. Destructure needed values and use defaults for missing props. Pass a callback when a child needs to notify its parent. Do not mutate prop objects; keep the data flow explicit.',
          'Props — данные от родителя к ребёнку, которые следует считать неизменяемыми. Извлекайте нужные значения и задавайте значения по умолчанию. Чтобы ребёнок уведомлял родителя, передайте callback. Не изменяйте объекты props на месте; сохраняйте явный поток данных.',
        ),
        L(
          'Նույն Badge բաղադրիչը ստանում է տարբեր title-ներ։ Լռելյայն արժեքը գործածվում է undefined-ի դեպքում։',
          'The same Badge receives different titles. The default applies when the prop is undefined.',
          'Один Badge получает разные title. Значение по умолчанию применяется при undefined.',
        ),
        L(
          'Ներկայացրու CourseCard, որը ստանում է title, lessons և onOpen։ Ցույց տուր երկու տարբեր քարտի օգտագործումը՝ առանց props-ը փոխելու։',
          'Submit CourseCard accepting title, lessons and onOpen. Show two uses without mutating props.',
          'Представьте CourseCard с title, lessons и onOpen. Покажите два варианта без изменения props.',
        ),
        L(
          'Ինչպե՞ս պետք է վերաբերվել props-ին։',
          'How should props be treated?',
          'Как следует обращаться с props?',
        ),
        [
          L(
            'Որպես միայն կարդացվող մուտք',
            'As read-only input',
            'Как с входными данными только для чтения',
          ),
          L('Փոխել տեղում', 'Mutate them in place', 'Менять на месте'),
          L(
            'Պահել գաղտնիքներ դրանցում',
            'Store secrets in them',
            'Хранить в них секреты',
          ),
        ],
        'function Badge({ title = "Course" }) {\n  return <span>{title}</span>;\n}\n<Badge title="React" />',
      ),
      unit(
        'state',
        L('Վիճակ և useState', 'State and useState', 'Состояние и useState'),
        L(
          'State-ը պահում է բաղադրիչի հիշողությունը render-ների միջև։ useState-ը վերադարձնում է ընթացիկ արժեք և թարմացման ֆունկցիա։ Setter-ը պլանավորում է նոր render, բայց չի փոխում ընթացիկ ֆունկցիայի արժեքը։ Նախորդ վիճակից կախված թարմացման համար օգտագործիր functional updater։ Օբյեկտներն ու զանգվածները փոխարինիր նոր օրինակներով, ոչ տեղում մուտացիայով։ Hooks-ը կանչիր բաղադրիչի վերին մակարդակում։',
          'State preserves component memory between renders. useState returns the current value and a setter. A setter schedules another render without changing the current function’s snapshot. Use a functional updater when the next value depends on the previous one. Replace objects and arrays instead of mutating them. Call hooks at the component’s top level.',
          'State сохраняет память компонента между рендерами. useState возвращает значение и setter. Setter планирует новый рендер, не меняя снимок текущего вызова. Если новое значение зависит от предыдущего, используйте функциональное обновление. Заменяйте объекты и массивы вместо мутаций. Вызывайте hooks на верхнем уровне компонента.',
        ),
        L(
          'Երկու սեղմման համար updater-ը ամեն անգամ ստանում է վերջին արժեքը։ Սովորական փոփոխականի մեծացումը UI չի թարմացնում։',
          'The updater receives the latest value on each click. Incrementing an ordinary variable does not update the UI.',
          'Updater получает актуальное значение при каждом нажатии. Изменение обычной переменной не обновляет UI.',
        ),
        L(
          'Կառուցիր քանակի հաշվիչ՝ ավելացնել, նվազեցնել և զրոյացնել։ Կանխիր բացասական արժեքը և բացատրիր functional updater-ի դերը։',
          'Build a quantity counter with increment, decrement and reset. Prevent negative values and explain the functional updater.',
          'Создайте счётчик с увеличением, уменьшением и сбросом. Запретите отрицательные значения и объясните функциональный updater.',
        ),
        L(
          'Ո՞ր տարբերակն է անվտանգ նախորդ արժեքից թարմացման համար։',
          'Which update safely depends on the previous value?',
          'Какое обновление безопасно зависит от прошлого значения?',
        ),
        [
          L(
            'setCount(c => c + 1)',
            'setCount(c => c + 1)',
            'setCount(c => c + 1)',
          ),
          L('count++ միայն', 'Only count++', 'Только count++'),
          L('props.count = 1', 'props.count = 1', 'props.count = 1'),
        ],
        'const [count, setCount] = useState(0);\n<button onClick={() => setCount(c => c + 1)}>{count}</button>',
      ),
      unit(
        'events-forms',
        L('Իրադարձություններ և ձևեր', 'Events and Forms', 'События и формы'),
        L(
          'Event handler-ը ֆունկցիա է, ոչ render-ի ընթացքում դրա կանչը։ Controlled input-ի value-ն գալիս է state-ից, onChange-ը թարմացնում է այն։ Ձևի submit-ում կանխիր լռելյայն նավարկումը, եթե տվյալը ուղարկում ես fetch-ով։ Ցույց տուր դաշտին կապված սխալը և սպասման վիճակը։ Միայն հաճախորդի ստուգումը բավարար չէ. սերվերը կրկին ստուգում է բոլոր արժեքները։',
          'An event handler is a function, not a call during rendering. A controlled input takes its value from state and updates it in onChange. Prevent default form navigation when sending with fetch. Show field-associated errors and pending state. Client validation is not enough: the server must validate every value again.',
          'Обработчик события — функция, а не её вызов при рендере. Значение controlled input берётся из state и обновляется через onChange. При отправке fetch отменяйте стандартную навигацию формы. Показывайте связанные с полем ошибки и состояние ожидания. Сервер обязан повторно проверять все значения.',
        ),
        L(
          'onSubmit-ը ղեկավարում է նաև Enter-ով ուղարկումը։ label-ի htmlFor-ը կապում է անունը դաշտին։',
          'onSubmit also handles Enter submission. label htmlFor associates the field name with its input.',
          'onSubmit обрабатывает и отправку через Enter. htmlFor связывает подпись с полем.',
        ),
        L(
          'Ստեղծիր անուն և email ունեցող ձև՝ required, սխալի հաղորդագրություն և pending կոճակ։ Ցույց տուր դատարկ և վավեր մուտքի վարքը։',
          'Build a name/email form with required fields, errors and a pending button. Demonstrate empty and valid input behavior.',
          'Создайте форму имени и email с обязательными полями, ошибками и блокировкой при отправке. Покажите пустой и корректный ввод.',
        ),
        L(
          'Ո՞րն է controlled input-ի աղբյուրը։',
          'What is the source of a controlled input value?',
          'Откуда берётся значение controlled input?',
        ),
        [
          L('React state', 'React state', 'React state'),
          L(
            'Պատահական թիվ յուրաքանչյուր render-ում',
            'A random number each render',
            'Случайное число при каждом рендере',
          ),
          L('Միայն CSS', 'Only CSS', 'Только CSS'),
        ],
        '<form onSubmit={event => { event.preventDefault(); save(); }}>\n  <label htmlFor="name">Name</label>\n  <input id="name" value={name} onChange={e => setName(e.target.value)} required />\n  <button disabled={pending}>Save</button>\n</form>',
      ),
      unit(
        'effects',
        L(
          'useEffect և արտաքին համակարգեր',
          'useEffect',
          'useEffect и внешние системы',
        ),
        L(
          'Effect-ը համաժամացնում է բաղադրիչը արտաքին համակարգի հետ՝ ցանց, timer կամ բաժանորդագրություն։ Պարզ հաշվարկը սովորաբար կարելի է անել render-ում։ Կախվածությունների զանգվածում ներառիր օգտագործված ռեակտիվ արժեքները։ Cleanup-ը դադարեցնում է նախորդ բաժանորդագրությունը կամ հարցումը։ Զարգացման Strict Mode-ը կարող է կրկնել setup/cleanup-ը՝ սխալները բացահայտելու համար. սա լուծիր ճիշտ cleanup-ով, ոչ ստուգումը անջատելով։',
          'An Effect synchronizes with an external system such as a network, timer or subscription. Simple derived calculations usually belong in render. Include reactive values in the dependency array. Cleanup stops the previous subscription or request. Development Strict Mode may repeat setup/cleanup to reveal bugs; fix cleanup rather than disabling that check.',
          'Effect синхронизирует компонент с сетью, таймером или подпиской. Простые производные вычисления обычно выполняются при рендере. Включайте реактивные значения в зависимости. Cleanup останавливает прежнюю подписку или запрос. Strict Mode в разработке может повторять setup/cleanup для поиска ошибок; исправляйте cleanup, не отключайте проверку.',
        ),
        L(
          'Interval-ը մաքրվում է բաղադրիչի հեռացման պահին։ Առանց cleanup-ի կրկնվող տեղադրումները կստեղծեն ավելորդ timer-ներ։',
          'The interval is cleared on unmount. Without cleanup, repeated mounting creates extra timers.',
          'Интервал очищается при удалении компонента. Без cleanup повторное монтирование создаёт лишние таймеры.',
        ),
        L(
          'Գրիր timer բաղադրիչ՝ cleanup-ով։ Բացատրիր, թե ինչու լրիվ անունը firstName և lastName-ից հաշվելու համար Effect պետք չէ։',
          'Write a timer component with cleanup. Explain why calculating a full name from firstName and lastName does not need an Effect.',
          'Напишите таймер с cleanup. Объясните, почему вычисление полного имени из firstName и lastName не требует Effect.',
        ),
        L(
          'Ե՞րբ է անհրաժեշտ cleanup-ը։',
          'When is cleanup needed?',
          'Когда нужен cleanup?',
        ),
        [
          L(
            'Արտաքին բաժանորդագրությունը դադարեցնելու համար',
            'To stop an external subscription',
            'Для остановки внешней подписки',
          ),
          L(
            'Ամեն տեքստը մեծատառ դարձնելու համար',
            'To uppercase every string',
            'Для перевода каждой строки в верхний регистр',
          ),
          L('CSS-ը ներմուծելու համար', 'To import CSS', 'Для импорта CSS'),
        ],
        'useEffect(() => {\n  const id = setInterval(() => setSeconds(s => s + 1), 1000);\n  return () => clearInterval(id);\n}, []);',
      ),
      unit(
        'lists',
        L(
          'Ցանկեր և պայմանական արտապատկերում',
          'Lists and Conditional Rendering',
          'Списки и условный рендеринг',
        ),
        L(
          'map-ը տվյալները վերածում է բաղադրիչների ցանկի։ Յուրաքանչյուր հարևան տարրին տուր կայուն key՝ տվյալների id-ից։ Հերթականության փոփոխման դեպքում ինդեքսը կարող է սխալ state կապել տողին։ filter-ը ընտրում է տարրերը առանց սկզբնական զանգվածը փոխելու։ Պայմանական արդյունքի համար կիրառիր ternary կամ հստակ boolean ստուգում և նախատեսիր դատարկ ցանկի վիճակը։',
          'map turns data into a component list. Give siblings stable keys from data ids. An index key can attach state to the wrong row after reordering. filter selects items without mutating the original array. Use ternaries or explicit boolean conditions and provide an empty-list state.',
          'map преобразует данные в список компонентов. Задавайте соседним элементам стабильные key из id. Индекс может связать state не с той строкой после перестановки. filter выбирает элементы без изменения исходного массива. Используйте тернарные или явные логические условия и предусмотрите пустой список.',
        ),
        L(
          'Ցանկում key-ը id-ն է, ոչ վերնագիրը, որը կարող է կրկնվել։ Դատարկ արդյունքը ունի առանձին հաղորդագրություն։',
          'The list uses id as key, not a title that may repeat. Empty results have a separate message.',
          'Список использует id, а не заголовок, который может повториться. Для пустого результата есть отдельное сообщение.',
        ),
        L(
          'Կառուցիր որոնվող դասընթացների ցանկ։ Պահպանիր կայուն id-ները, ավելացրու դատարկ արդյունք և բացատրիր filter/map-ի հերթականությունը։',
          'Build a searchable course list with stable ids and an empty state. Explain the order of filter and map.',
          'Создайте поиск по курсам со стабильными id и пустым состоянием. Объясните порядок filter и map.',
        ),
        L(
          'Ո՞րն է լավագույն key-ը փոփոխվող ցանկի համար։',
          'Which key is best for a changing list?',
          'Какой key лучше для изменяемого списка?',
        ),
        [
          L('Տվյալի կայուն id-ն', 'The stable data id', 'Стабильный id данных'),
          L('Math.random()', 'Math.random()', 'Math.random()'),
          L(
            'Միշտ զանգվածի ինդեքսը',
            'Always the array index',
            'Всегда индекс массива',
          ),
        ],
        '{courses.length ? courses.map(course => (\n  <li key={course.id}>{course.title}</li>\n)) : <p>No courses</p>}',
      ),
      unit(
        'router',
        L('React Router', 'React Router', 'React Router'),
        L(
          'Հաճախորդային երթուղավորումը կապում է URL-ը համապատասխան էկրանին։ React Router-ի declarative ռեժիմում BrowserRouter-ը տալիս է պատմության համատեքստ, Routes-ը ընտրում է Route-ը, իսկ Link-ը փոխում է էջը առանց ամբողջական վերաբեռնման։ Դինամիկ պարամետրերը վավերացրու և նախատեսիր չգտնված էջ։ Հաճախորդային պաշտպանությունը սերվերի լիազորմանը փոխարինող չէ։ Next.js-ում գործածիր ներկառուցված երթուղավորումը՝ երկրորդ router չավելացնելով։',
          'Client routing maps URLs to screens. In React Router declarative mode, BrowserRouter provides history context, Routes selects a Route and Link navigates without a full reload. Validate dynamic parameters and provide a not-found page. Client guards do not replace server authorization. In Next.js use its built-in router rather than adding a second router.',
          'Клиентская маршрутизация связывает URL с экраном. В декларативном режиме React Router BrowserRouter даёт контекст истории, Routes выбирает Route, Link переходит без полной перезагрузки. Проверяйте динамические параметры и создайте страницу 404. Клиентские guards не заменяют серверные права. В Next.js используйте встроенный router.',
        ),
        L(
          'Օրինակը առանձին React SPA-ի համար է։ Այս ArmTec հավելվածում Next.js-ի երթուղավորումը չի փոխվում։',
          'The example targets a separate React SPA. This ArmTec app keeps its existing Next.js routing.',
          'Пример предназначен для отдельной React SPA. Маршрутизация Next.js в ArmTec не меняется.',
        ),
        L(
          'Նախագծիր առանձին SPA՝ գլխավոր, դասընթաց և 404 էջերով։ Ներկայացրու երթուղիները և բացատրիր ուղիղ URL բացելու սերվերային կարգավորումը։',
          'Design a separate SPA with home, course and 404 pages. Submit routes and explain server fallback for direct URL access.',
          'Спроектируйте отдельную SPA с главной, курсом и 404. Представьте маршруты и объясните серверный fallback при прямом открытии URL.',
        ),
        L(
          'Ո՞ր բաղադրիչն է նախատեսված SPA ներսում նավարկելու համար։',
          'Which component navigates inside a SPA?',
          'Какой компонент используется для навигации внутри SPA?',
        ),
        [
          L('Link', 'Link', 'Link'),
          L('SQL JOIN', 'SQL JOIN', 'SQL JOIN'),
          L('useState միայն', 'Only useState', 'Только useState'),
        ],
        '<BrowserRouter>\n  <Routes>\n    <Route path="/" element={<Home />} />\n    <Route path="/courses/:id" element={<Course />} />\n    <Route path="*" element={<NotFound />} />\n  </Routes>\n</BrowserRouter>',
      ),
      unit(
        'api',
        L('API-ի հետ ինտեգրում', 'API Integration', 'Интеграция API'),
        L(
          'fetch-ը չի մերժում Promise-ը պարզապես 404 կամ 500 պատասխանի պատճառով. ստուգիր response.ok-ը։ Պահիր loading, success, empty և error վիճակները առանձին։ Չեղարկիր հնացած հարցումը և մի թող, որ հին արդյունքը փոխարինի նորին։ Մուտքային JSON-ի կառուցվածքը ստուգիր։ Գաղտնի API բանալիները չեն պատկանում React-ի հաճախորդային փաթեթին։',
          'fetch does not reject merely because of a 404 or 500 response; check response.ok. Distinguish loading, success, empty and error states. Cancel stale requests and prevent older responses from replacing newer results. Validate incoming JSON. Secret API keys do not belong in the React client bundle.',
          'fetch не отклоняет Promise только из-за 404 или 500: проверяйте response.ok. Разделяйте loading, success, empty и error. Отменяйте устаревшие запросы и не позволяйте старому ответу заменить новый. Проверяйте структуру JSON. Секретные API-ключи не должны попадать в клиентский пакет React.',
        ),
        L(
          'AbortController-ը կապվում է fetch-ին։ Cleanup-ը չեղարկում է հարցումը, երբ ընտրված id-ն փոխվում է։',
          'AbortController is connected to fetch. Cleanup aborts the request when the selected id changes.',
          'AbortController передаётся в fetch. Cleanup отменяет запрос при изменении выбранного id.',
        ),
        L(
          'Ստեղծիր API ցանկ՝ loading, empty, error և retry վիճակներով։ Կիրառիր AbortController և բացատրիր HTTP սխալի ստուգումը։',
          'Build an API list with loading, empty, error and retry states. Use AbortController and explain HTTP error handling.',
          'Создайте список из API с loading, empty, error и retry. Используйте AbortController и объясните обработку HTTP-ошибок.',
        ),
        L(
          'Ի՞նչ պետք է ստուգել JSON կարդալուց առաջ։',
          'What should be checked before reading success JSON?',
          'Что проверить перед чтением успешного JSON?',
        ),
        [
          L('response.ok', 'response.ok', 'response.ok'),
          L('Միայն CSS դասը', 'Only the CSS class', 'Только CSS-класс'),
          L(
            'Միշտ ենթադրել հաջողություն',
            'Always assume success',
            'Всегда считать ответ успешным',
          ),
        ],
        "async function load(signal) {\n  const response = await fetch('/api/courses', { signal });\n  if (!response.ok) throw new Error('Request failed');\n  return response.json();\n}",
      ),
      unit(
        'project',
        L(
          'React հավելվածի կառուցում',
          'Building a React Application',
          'Создание React-приложения',
        ),
        L(
          'Ավարտական նախագիծը միավորում է բաղադրիչների բաժանումը, state-ի սեփականությունը, ձևերը և տվյալների բեռնումը։ Նախ նկարիր տվյալների հոսքը և որոշիր՝ որ բաղադրիչն է պահում յուրաքանչյուր state-ը։ Մի պահիր հաշվարկվող արժեքը կրկնակի state-ում։ Ստուգիր ստեղնաշարային նավարկումը, դատարկ տվյալները, դանդաղ ցանցը և փոքր էկրանը։ Հաջողության չափանիշը կանխատեսելի վարքն է, ոչ բաղադրիչների մեծ թիվը։',
          'A final project combines component boundaries, state ownership, forms and data loading. Sketch data flow and decide which component owns each state value. Avoid duplicating derived values in state. Test keyboard navigation, empty data, slow networks and small screens. Predictable behavior matters more than component count.',
          'Итоговый проект объединяет границы компонентов, владение state, формы и загрузку данных. Нарисуйте поток данных и определите владельца каждого состояния. Не дублируйте производные значения в state. Проверьте клавиатуру, пустые данные, медленную сеть и маленький экран. Предсказуемость важнее числа компонентов.',
        ),
        L(
          'Որոնման հարցումը պահվում է մեկ անգամ, իսկ տեսանելի ցանկը հաշվարկվում է դրանից։ Սա կանխում է երկու state-ների անհամաձայնությունը։',
          'The search query is stored once; the visible list is derived from it, avoiding inconsistent duplicated state.',
          'Поисковый запрос хранится один раз, видимый список вычисляется из него. Это предотвращает рассогласование состояний.',
        ),
        L(
          'Ներկայացրու փոքր դասընթացների հավելված՝ որոնում, ընտրյալներ, մանրամասներ և ձև։ Կցիր կոդը, բաղադրիչների քարտեզը և առնվազն հինգ ձեռքով ստուգման սցենար։',
          'Submit a small course app with search, favorites, details and a form. Include code, a component map and at least five manual test cases.',
          'Сдайте приложение курсов с поиском, избранным, деталями и формой. Приложите код, карту компонентов и минимум пять ручных проверок.',
        ),
        L(
          'Որտե՞ղ պահել մի քանի երեխաների ընդհանուր state-ը։',
          'Where should state shared by sibling components live?',
          'Где хранить общее состояние соседних компонентов?',
        ),
        [
          L(
            'Մոտակա ընդհանուր ծնողում',
            'In the nearest common parent',
            'В ближайшем общем родителе',
          ),
          L(
            'Ամեն երեխայում անկախ պատճենով',
            'In independent copies in each child',
            'В независимой копии каждого ребёнка',
          ),
          L('CSS ֆայլում', 'In a CSS file', 'В CSS-файле'),
        ],
        'const [query, setQuery] = useState("");\nconst visible = courses.filter(c =>\n  c.title.toLowerCase().includes(query.toLowerCase())\n);',
        60,
      ),
    ],
  },
  {
    slug: 'smm',
    category: 'marketing',
    kind: 'TEXT' as const,
    symbol: '↗',
    title: L(
      'Սոցիալական մեդիա մարքեթինգ',
      'Social Media Marketing',
      'Маркетинг в социальных сетях',
    ),
    description: L(
      'Կառուցիր չափելի մարքեթինգային ռազմավարություն՝ լսարանի հետազոտությունից մինչև բովանդակության օրացույց, գովազդ և արդյունքների վերլուծություն։ Ներկայացրու իրատեսական պլաններ ու հիմնավորումներ՝ ուսուցչի չափանիշներով գնահատման համար։',
      'Build a measurable marketing strategy from audience research to content calendars, advertising and analysis. Submit realistic plans and reasoning for rubric-based teacher assessment.',
      'Постройте измеримую маркетинговую стратегию: исследование аудитории, контент-календарь, реклама и анализ. Сдавайте реалистичные планы и обоснования для оценки по рубрике.',
    ),
    prerequisite: L(
      'Նախնական ծրագրավորման գիտելիք չի պահանջվում։ Պետք է գրավոր հաղորդակցման և աղյուսակների հիմնական հմտություն։',
      'No programming required. Basic writing and spreadsheet skills are useful.',
      'Программирование не требуется. Полезны навыки письма и работы с таблицами.',
    ),
    sources: [
      'https://www.facebook.com/business/learn',
      'https://www.facebook.com/business/help',
    ],
    lessons: [
      unit(
        'introduction',
        L('Ներածություն SMM-ին', 'Introduction to SMM', 'Введение в SMM'),
        L(
          'SMM-ը սոցիալական հարթակներում լսարանի հետ հարաբերությունների և բիզնես նպատակների համակարգված կառավարումն է։ Այն միայն հրապարակումներ կամ հավանումներ չէ։ Սկսիր բիզնես խնդրից, ընտրիր չափելի նպատակ և այն կապիր օգտատիրոջ գործողության հետ։ Օրգանական բովանդակությունը, համայնքի աշխատանքը և վճարովի տարածումը տարբեր գործիքներ են։ Առանձնացրու իրազեկումը, դիտարկումը և փոխակերպումը, որպեսզի նույն չափանիշով չգնահատես տարբեր խնդիրներ։',
          'SMM systematically manages audience relationships and business goals on social platforms. It is more than posting or collecting likes. Start with a business problem, choose a measurable goal and connect it to user action. Organic content, community work and paid distribution are distinct tools. Separate awareness, consideration and conversion when evaluating results.',
          'SMM системно управляет отношениями с аудиторией и бизнес-целями в социальных сетях. Это не только публикации и лайки. Начните с бизнес-задачи, выберите измеримую цель и действие пользователя. Органический контент, сообщество и платное распространение — разные инструменты. Разделяйте узнаваемость, рассмотрение и конверсию.',
        ),
        L(
          'Աշտարակի ուսումնական կենտրոնը կարող է նպատակադրել մեկ ամսում 20 որակավորված հարցում։ Հավանումը միայն միջանկյալ ազդանշան է, ոչ գրանցման ապացույց։ Թվերը ուսումնական սցենար են։',
          'An Ashtarak learning center might target 20 qualified inquiries in a month. A like is an intermediate signal, not proof of enrollment. These numbers are a teaching scenario.',
          'Учебный центр может поставить цель: 20 квалифицированных обращений за месяц. Лайк — промежуточный сигнал, не доказательство регистрации. Числа относятся к учебному сценарию.',
        ),
        L(
          'Ընտրիր փոքր բիզնես, ձևակերպիր մեկ ամսվա չափելի նպատակ, գործողություն և չափանիշ։ Բացատրիր՝ ինչու միայն հավանումները բավարար չեն։',
          'Choose a small business and define a monthly measurable goal, action and metric. Explain why likes alone are insufficient.',
          'Выберите малый бизнес, задайте измеримую цель на месяц, действие и метрику. Объясните, почему одних лайков недостаточно.',
        ),
        L(
          'Ո՞րն է բիզնեսին կապված նպատակը։',
          'Which goal connects to a business outcome?',
          'Какая цель связана с бизнес-результатом?',
        ),
        [
          L(
            '20 որակավորված հարցում մեկ ամսում',
            '20 qualified inquiries in one month',
            '20 квалифицированных обращений за месяц',
          ),
          L(
            'Պարզապես գեղեցիկ էջ',
            'Simply a beautiful page',
            'Просто красивая страница',
          ),
          L(
            'Ամեն օր պատահական նյութ',
            'Random daily posts',
            'Случайные ежедневные публикации',
          ),
        ],
      ),
      unit(
        'platforms',
        L(
          'Սոցիալական հարթակներ',
          'Social Media Platforms',
          'Социальные платформы',
        ),
        L(
          'Հարթակ ընտրիր լսարանի վարքից և նպատակից, ոչ միայն հայտնի լինելուց։ Համեմատի՛ր ձևաչափերը, դիտման համատեքստը, որոնելիությունը և հաղորդագրության երկարությունը։ Նույն նյութը բոլոր հարթակներում նույնությամբ տեղադրելը կարող է կորցնել իմաստը։ Հաշվի առ ստեղծման ռեսուրսը, մոդերացիան և հասանելիությունը։ Հարթակների գործիքներն ու սահմանափակումները փոխվում են, ուստի հրապարակումից առաջ ստուգիր պաշտոնական ընթացիկ պահանջները։',
          'Choose platforms by audience behavior and goals, not popularity alone. Compare formats, viewing context, discoverability and message length. Identical cross-posting can lose meaning. Consider production resources, moderation and accessibility. Tools and limits change, so check current official requirements before publishing.',
          'Выбирайте платформу по поведению аудитории и цели, а не только популярности. Сравнивайте форматы, контекст просмотра, поиск и длину сообщения. Одинаковый кросспостинг может потерять смысл. Учитывайте ресурсы, модерацию и доступность. Перед публикацией проверяйте актуальные официальные требования.',
        ),
        L(
          'Նույն սեմինարը կարելի է ներկայացնել կարճ տեսանյութով և մանրամասն իրադարձության էջով։ Երկուսն էլ ունեն նույն նպատակը, բայց տարբեր կառուցվածք։',
          'The same workshop can use a short video and a detailed event page: one goal, different structures.',
          'Один семинар можно представить коротким видео и подробной страницей события: цель одна, структура разная.',
        ),
        L(
          'Համեմատի՛ր երկու հարթակ ընտրված բիզնեսի համար՝ լսարան, ձևաչափ, ռեսուրս և չափանիշ։ Հիմնավորիր առաջնային հարթակի ընտրությունը։',
          'Compare two platforms for your business by audience, format, resources and metrics. Justify the primary choice.',
          'Сравните две платформы по аудитории, формату, ресурсам и метрикам. Обоснуйте основной выбор.',
        ),
        L(
          'Ի՞նչը պետք է առաջնորդի հարթակի ընտրությունը։',
          'What should guide platform choice?',
          'Что должно определять выбор платформы?',
        ),
        [
          L(
            'Լսարանի վարքը և նպատակը',
            'Audience behavior and the goal',
            'Поведение аудитории и цель',
          ),
          L(
            'Միայն մրցակցի գույնը',
            'Only a competitor’s color',
            'Только цвет конкурента',
          ),
          L('Պատահական ընտրությունը', 'Random choice', 'Случайный выбор'),
        ],
      ),
      unit(
        'audience',
        L(
          'Թիրախային լսարան և գնորդի կերպար',
          'Target Audience and Buyer Persona',
          'Целевая аудитория и персона покупателя',
        ),
        L(
          'Թիրախային լսարանը նկարագրում է ընդհանուր կարիք ունեցող խումբը։ Persona-ն հետազոտության վրա հիմնված աշխատանքային կերպար է, ոչ հորինված կենսագրություն։ Ուսումնասիրիր խնդիրը, գնման խոչընդոտները, որոշման չափանիշները և տեղեկատվության աղբյուրները։ Տարբերակիր փաստը ենթադրությունից, օգտագործիր համաձայնությամբ հարցազրույցներ և անանուն ամփոփումներ։ Մի հավաքիր ավելորդ անձնական տվյալներ կամ զգայուն հատկանիշների վրա անարդար ենթադրություններ։',
          'A target audience is a group with shared needs. A persona is a research-based working model, not an invented biography. Investigate problems, buying barriers, decision criteria and information sources. Separate facts from assumptions, use consent-based interviews and anonymized summaries. Avoid unnecessary personal data and unfair sensitive-attribute assumptions.',
          'Целевая аудитория — группа с общими потребностями. Persona — исследовательская рабочая модель, не вымышленная биография. Изучайте проблему, барьеры покупки, критерии решения и источники информации. Отделяйте факты от предположений, используйте интервью с согласием и анонимные сводки. Не собирайте лишние личные данные.',
        ),
        L(
          '«Աշխատող սկսնակ, որը երեկոյան դասի կարիք ունի» նկարագրությունը օգտակար է միայն եթե հաստատվել է հարցազրույցով կամ տվյալով։',
          '“Working beginner needing evening classes” is useful only if interviews or data support it.',
          '«Работающий новичок, которому нужны вечерние занятия» полезен, если подтверждён интервью или данными.',
        ),
        L(
          'Գրիր հինգ չուղղորդող հարց և կազմիր persona՝ փաստ/ենթադրություն բաժանումով։ Նշիր առաջարկ, խոչընդոտ և տվյալների ստուգման հաջորդ քայլ։',
          'Write five non-leading questions and a persona separating fact from assumption. Include offer, barrier and next validation step.',
          'Напишите пять ненаводящих вопросов и persona с разделением фактов и предположений. Укажите предложение, барьер и следующий шаг проверки.',
        ),
        L(
          'Ո՞ր persona-ն է վստահելի աշխատանքի հիմք։',
          'Which persona is a reliable working basis?',
          'Какая persona надёжна для работы?',
        ),
        [
          L(
            'Հետազոտությամբ հիմնավորվածը',
            'One supported by research',
            'Подтверждённая исследованием',
          ),
          L(
            'Միայն տարիքից հորինվածը',
            'One invented from age alone',
            'Выдуманная только по возрасту',
          ),
          L(
            'Բոլոր մարդիկ միաժամանակ',
            'Everyone at once',
            'Все люди одновременно',
          ),
        ],
      ),
      unit(
        'strategy',
        L(
          'Բովանդակության ռազմավարություն',
          'Content Strategy',
          'Контент-стратегия',
        ),
        L(
          'Ռազմավարությունը կապում է լսարանի խնդիրը, բրենդի խոստումը և հրապարակումների նպատակը։ Սահմանիր բովանդակության սյուներ՝ կրթական, վստահություն կառուցող և առաջարկ ներկայացնող։ Յուրաքանչյուր նյութ պետք է ունենա մեկ հիմնական միտք և համապատասխան գործողության կոչ։ Ձայնի ոճը պահիր հետևողական, իսկ պնդումները՝ ստուգելի։ Չկա բոլոր բիզնեսների համար երաշխավորված հրապարակման հաճախականություն կամ բովանդակության տոկոսային բանաձև։',
          'Strategy connects audience problems, brand promise and publishing goals. Define pillars such as education, trust and offers. Each piece needs one main idea and an appropriate call to action. Keep voice consistent and claims verifiable. No posting frequency or content-percentage formula guarantees results for every business.',
          'Стратегия связывает проблему аудитории, обещание бренда и цель публикаций. Определите направления: обучение, доверие и предложение. У каждого материала должны быть главная мысль и подходящий призыв к действию. Сохраняйте единый голос и проверяемые утверждения. Универсальной гарантированной частоты или процентной формулы нет.',
        ),
        L(
          'Ուսումնական կենտրոնի երեք սյուներն են՝ փոքր բացատրություն, սովորողի թույլատրված պատմություն և դասի հստակ առաջարկ։',
          'A learning center’s pillars could be a short explanation, a consented learner story and a clear class offer.',
          'Направления учебного центра: короткое объяснение, история ученика с его согласия и ясное предложение занятия.',
        ),
        L(
          'Սահմանիր երեք սյուն, յուրաքանչյուրի համար երկու գաղափար և մեկ CTA։ Յուրաքանչյուր գաղափարը կապիր լսարանի կոնկրետ կարիքին։',
          'Define three pillars, two ideas per pillar and one CTA. Connect every idea to a specific audience need.',
          'Задайте три направления, по две идеи и CTA для каждого. Свяжите идеи с конкретной потребностью аудитории.',
        ),
        L(
          'Ի՞նչն է միավորում բովանդակության սյունը։',
          'What unifies a content pillar?',
          'Что объединяет контент-направление?',
        ),
        [
          L(
            'Կրկնվող թեման և լսարանի կարիքը',
            'A recurring theme and audience need',
            'Повторяющаяся тема и потребность аудитории',
          ),
          L(
            'Միայն նույն ֆայլի անունը',
            'Only the same filename',
            'Только одинаковое имя файла',
          ),
          L('Պատահական հեշթեգերը', 'Random hashtags', 'Случайные хештеги'),
        ],
      ),
      unit(
        'calendar',
        L(
          'Բովանդակության պլանավորում',
          'Content Planning',
          'Планирование контента',
        ),
        L(
          'Օրացույցը ռազմավարությունը վերածում է գործողությունների։ Յուրաքանչյուր տողի համար նշիր օր, նպատակ, լսարան, ձևաչափ, տեքստի պատասխանատու, նյութի վիճակ և չափանիշ։ Թող տեղ լինի վերանայման, հաստատման և հրատապ փոփոխության համար։ Պլանը չափելի փորձ է, ոչ անփոփոխ պայմանագիր։ Հրապարակումից առաջ ստուգիր հղումները, հեղինակային իրավունքները, alt տեքստը և մեկնաբանությունների սպասարկումը։',
          'A calendar turns strategy into actions. Record date, goal, audience, format, owner, production status and metric for each row. Allow time for review, approval and urgent changes. Treat the plan as a measurable experiment, not an immutable contract. Before publishing check links, rights, alt text and comment handling.',
          'Календарь превращает стратегию в действия. В строке укажите дату, цель, аудиторию, формат, ответственного, статус и метрику. Оставьте время на проверку, согласование и изменения. План — измеримый эксперимент, не неизменный договор. Проверьте ссылки, права, alt и обработку комментариев.',
        ),
        L(
          'Երկուշաբթի կրթական նյութը և ուրբաթ առաջարկը կարող են ունենալ տարբեր KPI-ներ։ Նյութի պատասխանատուն և հաստատողը պարտադիր չէ նույն մարդը լինեն։',
          'Monday education and Friday offers may use different KPIs. The creator and approver need not be the same person.',
          'Обучающий пост в понедельник и предложение в пятницу могут иметь разные KPI. Автор и согласующий не обязаны быть одним человеком.',
        ),
        L(
          'Ներկայացրու յոթօրյա օրացույց առնվազն հինգ նյութով՝ օր, նպատակ, ձևաչափ, CTA, պատասխանատու և KPI սյունակներով։ Ավելացրու հաստատման քայլ։',
          'Submit a seven-day calendar with at least five pieces: date, goal, format, CTA, owner and KPI. Add an approval step.',
          'Сдайте календарь на семь дней минимум с пятью материалами: дата, цель, формат, CTA, ответственный, KPI. Добавьте этап согласования.',
        ),
        L(
          'Ո՞ր տվյալն է օրացույցը դարձնում կառավարելի։',
          'What makes a calendar actionable?',
          'Что делает календарь управляемым?',
        ),
        [
          L(
            'Պատասխանատու և ժամկետ',
            'An owner and deadline',
            'Ответственный и срок',
          ),
          L(
            'Միայն զարդարող գույնը',
            'Only decorative color',
            'Только декоративный цвет',
          ),
          L('Չափման բացակայությունը', 'No measurement', 'Отсутствие измерений'),
        ],
      ),
      unit(
        'instagram-facebook',
        L(
          'Instagram և Facebook մարքեթինգ',
          'Instagram and Facebook Marketing',
          'Маркетинг Instagram и Facebook',
        ),
        L(
          'Պրոֆիլը պետք է հստակ բացատրի՝ ով եք, ում եք օգնում և ինչպես կապվել։ Տեսանյութը, carousel-ը, պատմությունը և իրադարձությունը ընտրիր հաղորդագրությանը համապատասխան։ Համայնքի կառավարումը ներառում է հարցերի պատասխան, մոդերացիա և բարդ իրավիճակի փոխանցում պատասխանատուին։ Մի գնիր կեղծ հետևորդներ կամ երաշխավորիր ալգորիթմի հաղթահարում։ Հարթակի ընթացիկ ձևաչափերն ու քաղաքականությունը ստուգիր պաշտոնական աղբյուրում։',
          'A profile should explain who you are, whom you help and how to contact you. Choose video, carousel, story or event to fit the message. Community work includes responses, moderation and escalation. Do not buy fake followers or promise to beat an algorithm. Check current formats and policies in official sources.',
          'Профиль должен объяснять, кто вы, кому помогаете и как связаться. Выбирайте видео, карусель, историю или событие по сообщению. Работа с сообществом включает ответы, модерацию и эскалацию. Не покупайте подписчиков и не обещайте обмануть алгоритм. Проверяйте форматы и правила в официальных источниках.',
        ),
        L(
          'Հարցին պատասխանը նախ հաստատում է խնդիրը, տալիս ստուգված տեղեկություն և անհրաժեշտության դեպքում տեղափոխում մասնավոր անվտանգ կապի։',
          'A reply acknowledges the concern, gives verified information and moves to a safe private channel if needed.',
          'Ответ признаёт проблему, даёт проверенную информацию и при необходимости переводит разговор в безопасный частный канал.',
        ),
        L(
          'Գրիր պրոֆիլի նկարագրություն, մեկ carousel-ի պլան և երեք պատասխան՝ հարցի, բողոքի և սպամի համար։ Նշիր մոդերացիայի սահմանները։',
          'Write a profile bio, a carousel outline and responses to a question, complaint and spam. Define moderation boundaries.',
          'Напишите описание профиля, план карусели и ответы на вопрос, жалобу и спам. Определите границы модерации.',
        ),
        L(
          'Ինչպե՞ս է պետք մշակել բողոքը։',
          'How should a complaint be handled?',
          'Как следует обрабатывать жалобу?',
        ),
        [
          L(
            'Լսել, ստուգել և պատասխանել հստակ',
            'Listen, verify and respond clearly',
            'Выслушать, проверить и ясно ответить',
          ),
          L('Միշտ ջնջել', 'Always delete it', 'Всегда удалять'),
          L(
            'Հրապարակել անձնական տվյալները',
            'Publish personal data',
            'Публиковать личные данные',
          ),
        ],
      ),
      unit(
        'advertising',
        L(
          'Սոցիալական մեդիայի գովազդ',
          'Social Media Advertising',
          'Реклама в социальных сетях',
        ),
        L(
          'Վճարովի արշավը սկսվում է նպատակից և հետագծվող գործողությունից։ Առանձնացրու լսարանը, առաջարկը, ստեղծագործական նյութը և վայրէջքի էջը։ Նախապես սահմանիր ուսումնական բյուջե, փորձարկման տևողություն և դադարեցման կանոն։ A/B փորձարկման մեջ փոխիր մեկ հիմնական փոփոխական՝ համեմատությունը հասկանալի պահելու համար։ Գովազդային պնդումները պետք է լինեն ճշմարիտ, տվյալների մշակումը՝ համաձայնությամբ, իսկ իրական գործարկումը՝ պատասխանատուի հաստատմամբ։',
          'Paid campaigns start with an objective and a trackable action. Separate audience, offer, creative and landing page. Define a test budget, duration and stopping rule beforehand. Change one main variable in an A/B test for interpretable comparison. Claims must be truthful, data use consent-based and real spending approved by the responsible owner.',
          'Платная кампания начинается с цели и отслеживаемого действия. Разделяйте аудиторию, предложение, креатив и посадочную страницу. Заранее задайте бюджет теста, срок и правило остановки. В A/B-тесте меняйте одну основную переменную. Утверждения должны быть правдивыми, обработка данных — с согласием, расходы — согласованными.',
        ),
        L(
          'Երկու վերնագրի համեմատման ժամանակ նույն լսարանն ու առաջարկը պահվում են։ Օրինակը իրական ծախս չի կատարում և արդյունք չի երաշխավորում։',
          'When comparing two headlines, keep audience and offer constant. This exercise spends no money and guarantees no result.',
          'При сравнении двух заголовков сохраняйте аудиторию и предложение. Упражнение не тратит деньги и не гарантирует результат.',
        ),
        L(
          'Նախագծիր երկու տարբեր վերնագրով A/B փորձ՝ նպատակ, պայմանական բյուջե, տևողություն և դադարեցման կանոն։ Իրական գովազդ մի գործարկիր այս առաջադրանքի համար։',
          'Plan a two-headline A/B test with objective, hypothetical budget, duration and stopping rule. Do not launch real advertising for this assignment.',
          'Спланируйте A/B-тест двух заголовков: цель, условный бюджет, срок и правило остановки. Не запускайте реальную рекламу для задания.',
        ),
        L(
          'Ինչո՞ւ փորձարկման մեջ փոխել մեկ հիմնական փոփոխական։',
          'Why change one main variable in a test?',
          'Зачем менять одну основную переменную в тесте?',
        ),
        [
          L(
            'Արդյունքի տարբերությունը մեկնաբանելու համար',
            'To interpret the difference in outcomes',
            'Чтобы интерпретировать различие результатов',
          ),
          L(
            'Հաջողությունը երաշխավորելու համար',
            'To guarantee success',
            'Чтобы гарантировать успех',
          ),
          L(
            'Չափումը բացառելու համար',
            'To eliminate measurement',
            'Чтобы исключить измерения',
          ),
        ],
      ),
      unit(
        'analytics',
        L('Վերլուծություն և KPI-ներ', 'Analytics and KPIs', 'Аналитика и KPI'),
        L(
          'KPI-ն նպատակի հետ կապված հիմնական չափանիշ է։ Reach-ը եզակի հասած հաշիվների գնահատականն է, impressions-ը՝ ցուցադրումների քանակը։ CTR-ը clicks/impressions հարաբերությունն է, CPA-ն՝ ծախսը բաժանած ընտրված գործողությունների թվին։ Նշիր ժամանակահատվածը, վերագրման կանոնը և հայտարարի զրոյական դեպքը։ Մի ներկայացրու փոքր ընտրանքի կամ տարբեր պայմանների տարբերությունը որպես պատճառահետևանքային ապացույց։',
          'A KPI is a key metric tied to a goal. Reach estimates unique accounts reached; impressions count displays. CTR is clicks divided by impressions; CPA is spend divided by chosen actions. Specify the period, attribution rule and zero-denominator case. Small samples or different conditions do not establish causation.',
          'KPI — ключевая метрика цели. Reach оценивает уникальные охваченные аккаунты, impressions — показы. CTR — клики/показы, CPA — расходы/число выбранных действий. Указывайте период, правило атрибуции и случай нулевого знаменателя. Малые выборки и разные условия не доказывают причинность.',
        ),
        L(
          'Ուսումնական տվյալներում 100 սեղմում / 5000 ցուցադրում = 2% CTR։ Սա եկամուտ կամ արդյունավետության համընդհանուր շեմ չէ։',
          'In teaching data, 100 clicks / 5,000 impressions gives 2% CTR. This is neither revenue nor a universal performance threshold.',
          'В учебных данных 100 кликов / 5000 показов дают CTR 2%. Это не доход и не универсальный порог эффективности.',
        ),
        L(
          '5000 ցուցադրման, 100 սեղմման, 10 հարցման և 20000 դրամ պայմանական ծախսի համար հաշվիր CTR և մեկ հարցման արժեք։ Նշիր երկու սահմանափակում։',
          'For 5,000 impressions, 100 clicks, 10 inquiries and hypothetical spend of 20,000 AMD, calculate CTR and cost per inquiry. State two limitations.',
          'Для 5000 показов, 100 кликов, 10 обращений и условных расходов 20000 драм вычислите CTR и стоимость обращения. Укажите два ограничения.',
        ),
        L(
          '100 / 5000 հարաբերության տոկոսը որքա՞ն է։',
          'What percentage is 100 / 5000?',
          'Сколько процентов составляет 100 / 5000?',
        ),
        [L('2%', '2%', '2%'), L('20%', '20%', '20%'), L('50%', '50%', '50%')],
      ),
      unit(
        'ai-tools',
        L(
          'AI գործիքներ SMM-ի համար',
          'AI Tools for SMM',
          'AI-инструменты для SMM',
        ),
        L(
          'AI-ը կարող է առաջարկել գաղափարներ, տեքստի տարբերակներ և խմբավորման ձևեր, բայց չի փոխարինում փաստերի ստուգմանը։ Հրահանգում նշիր լսարան, նպատակ, տոն և սահմանափակումներ։ Մի փոխանցիր հաճախորդի գաղտնի տվյալներ։ Ստուգիր պնդումները, հեղինակային իրավունքները և տարբեր լեզուների բնականությունը։ AI-ի առաջարկած վիճակագրությունը փաստ չէ, եթե աղբյուրն ու տվյալը չեն հաստատվել։ Վերջնական հրապարակման պատասխանատվությունը մնում է մարդուն։',
          'AI can suggest ideas, copy variants and grouping approaches, but cannot replace fact checking. Specify audience, goal, voice and constraints. Do not send confidential customer data. Review claims, rights and natural language quality. AI-generated statistics are not facts without verified sources and data. A person remains responsible for publishing.',
          'AI предлагает идеи, варианты текста и группировку, но не заменяет проверку фактов. Укажите аудиторию, цель, тон и ограничения. Не передавайте конфиденциальные данные клиентов. Проверяйте утверждения, права и качество языка. Статистика AI не является фактом без подтверждённых источников. За публикацию отвечает человек.',
        ),
        L(
          'Լավ հրահանգը պահանջում է երեք վերնագիր՝ առանց չստուգված արդյունքների խոստման, հետո մարդը ընտրում և խմբագրում է դրանք։',
          'A useful prompt requests three headlines without unverified outcome promises, followed by human selection and editing.',
          'Полезный запрос просит три заголовка без неподтверждённых обещаний результата; затем человек выбирает и редактирует.',
        ),
        L(
          'Գրիր AI հրահանգ, ներկայացրու երեք սեփական խմբագրված վերնագիր և փաստերի ստուգման ցանկ։ Նշիր՝ ինչ տվյալ չես փոխանցի գործիքին։',
          'Write an AI prompt, provide three personally edited headlines and a fact-check checklist. Specify data you would not send.',
          'Напишите запрос AI, три самостоятельно отредактированных заголовка и список проверки фактов. Укажите данные, которые не будете передавать.',
        ),
        L(
          'Ո՞վ է պատասխանատու վերջնական հրապարակման համար։',
          'Who is responsible for the final publication?',
          'Кто отвечает за итоговую публикацию?',
        ),
        [
          L(
            'Հրապարակող մարդը կամ թիմը',
            'The publishing person or team',
            'Публикующий человек или команда',
          ),
          L(
            'Միայն լեզվային մոդելը',
            'Only the language model',
            'Только языковая модель',
          ),
          L('Ոչ ոք', 'Nobody', 'Никто'),
        ],
      ),
      unit(
        'campaign',
        L(
          'Գործնական մարքեթինգային արշավ',
          'Practical Marketing Campaign',
          'Практическая маркетинговая кампания',
        ),
        L(
          'Արշավի պլանը միավորում է նպատակը, լսարանը, առաջարկը, հաղորդագրությունները, օրացույցը, պայմանական բյուջեն և գնահատման կանոնը։ Սահմանիր ենթադրությունները և ռիսկերը մինչև արդյունքը տեսնելը։ Յուրաքանչյուր գործողություն կապիր պատասխանատուի և չափման աղբյուրի հետ։ Ավարտին համեմատի՛ր պլանն ու դիտարկումը՝ առանձնացնելով իրական տվյալը սցենարից։ Չստացված արդյունքն էլ օգտակար է, եթե բացատրում է հաջորդ փորձը։',
          'A campaign plan combines goals, audience, offer, messages, calendar, hypothetical budget and evaluation rules. State assumptions and risks before seeing results. Give every action an owner and measurement source. Compare plans with observations, separating real data from scenarios. An unsuccessful result can still inform the next experiment.',
          'План кампании объединяет цель, аудиторию, предложение, сообщения, календарь, условный бюджет и оценку. Задайте предположения и риски заранее. У каждого действия должны быть ответственный и источник измерения. Сравнивайте план с наблюдениями, отделяя реальные данные от сценария. Неудачный результат тоже помогает следующему эксперименту.',
        ),
        L(
          'Երկշաբաթյա դասընթացի արշավի վերջում թիմը գնահատում է հարցումների որակը, ոչ միայն քանակը, և գրում հաջորդ փորձի հիպոթեզը։',
          'After a two-week class campaign, the team reviews inquiry quality as well as quantity and writes the next hypothesis.',
          'После двухнедельной кампании занятий команда оценивает качество и количество обращений и формулирует следующую гипотезу.',
        ),
        L(
          'Ներկայացրու երկշաբաթյա ամբողջական արշավ՝ persona, երեք նյութ, օրացույց, բյուջե, KPI, ռիսկ և հաշվետվության ձև։ Թվերը նշիր որպես պայմանական, եթե իրական տվյալ չունես։',
          'Submit a two-week campaign: persona, three pieces of content, calendar, budget, KPI, risk and reporting template. Label figures hypothetical unless backed by real data.',
          'Сдайте двухнедельную кампанию: persona, три материала, календарь, бюджет, KPI, риск и шаблон отчёта. Помечайте числа условными, если нет реальных данных.',
        ),
        L(
          'Ի՞նչը պետք է տարբերակել վերջնական հաշվետվությունում։',
          'What must a final report distinguish?',
          'Что нужно различать в итоговом отчёте?',
        ),
        [
          L(
            'Իրական տվյալն ու ենթադրությունը',
            'Observed data and assumptions',
            'Наблюдения и предположения',
          ),
          L('Միայն երկու տառատեսակ', 'Only two fonts', 'Только два шрифта'),
          L(
            'Միայն քարտի գույները',
            'Only card colors',
            'Только цвета карточек',
          ),
        ],
        undefined,
        75,
      ),
    ],
  },
  {
    slug: 'graphic-design',
    category: 'design',
    kind: 'DESIGN' as const,
    symbol: '◈',
    title: L('Գրաֆիկական դիզայն', 'Graphic Design', 'Графический дизайн'),
    description: L(
      'Սովորիր տեսողական հաղորդակցություն՝ գույն, տպագրություն, կոմպոզիցիա և բրենդինգ։ Ծանոթացիր Photoshop, Illustrator և Canva աշխատանքային մոտեցումներին, ստեղծիր նախագծեր և հավաքիր հիմնավորված պորտֆոլիո՝ ուսուցչի վերանայմամբ։',
      'Learn visual communication through color, typography, composition and branding. Explore Photoshop, Illustrator and Canva workflows, create projects and assemble a reasoned portfolio for teacher review.',
      'Освойте визуальную коммуникацию: цвет, типографику, композицию и брендинг. Изучите подходы Photoshop, Illustrator и Canva, создавайте проекты и обоснованное портфолио для проверки преподавателем.',
    ),
    prerequisite: L(
      'Ծրագրավորում չի պահանջվում։ Գործիքների լիցենզիաները դասընթացի մաս չեն. կարելի է կիրառել հասանելի համարժեք գործիք։',
      'No programming required. Tool licenses are not included; accessible equivalent tools may be used.',
      'Программирование не требуется. Лицензии инструментов не включены; можно использовать доступные аналоги.',
    ),
    sources: [
      'https://www.adobe.com/learn/illustrator',
      'https://www.adobe.com/learn/photoshop',
      'https://www.canva.com/designschool/',
    ],
    lessons: [
      unit(
        'introduction',
        L(
          'Ներածություն գրաֆիկական դիզայնին',
          'Introduction to Graphic Design',
          'Введение в графический дизайн',
        ),
        L(
          'Գրաֆիկական դիզայնը տեսողական հաղորդակցություն է՝ նպատակի, լսարանի և միջավայրի համար։ Գեղեցկությունը բավարար չէ, եթե հաղորդագրությունը չի հասկացվում։ Brief-ը նկարագրում է խնդիրը, պարտադիր նյութերը, չափերը, սահմանափակումներն ու հաջողության չափանիշները։ Սկսիր ուրվագծերից և ստուգիր՝ ինչն է առաջինը տեսնում դիտողը։ Տարբերակիր ոգեշնչումը պատճենումից և օգտագործիր միայն իրավունքով թույլատրված նյութեր։',
          'Graphic design is visual communication for a goal, audience and context. Beauty is insufficient if the message is unclear. A brief specifies the problem, required content, dimensions, constraints and success criteria. Start with sketches and check what viewers notice first. Distinguish inspiration from copying and use licensed materials.',
          'Графический дизайн — визуальная коммуникация для цели, аудитории и среды. Красоты недостаточно, если сообщение непонятно. Бриф задаёт задачу, материалы, размеры, ограничения и критерии успеха. Начинайте с эскизов и проверяйте первый акцент. Отличайте вдохновение от копирования и используйте материалы с разрешением.',
        ),
        L(
          'Սեմինարի պաստառի հիմնական խնդիրը թեման, օրը և գրանցման քայլը տեսանելի դարձնելն է, ոչ բոլոր ազատ տարածքները լցնելը։',
          'A workshop poster should clarify topic, date and registration, not fill every empty area.',
          'Плакат семинара должен ясно показывать тему, дату и регистрацию, а не заполнять всё пустое пространство.',
        ),
        L(
          'Կազմիր սեմինարի պաստառի brief և երկու ուրվագիծ։ Ներկայացրու PNG/JPEG/PDF և բացատրիր գլխավոր հաղորդագրությունն ու նյութերի իրավունքները։',
          'Create a workshop poster brief and two sketches. Submit PNG/JPEG/PDF and explain the main message and material rights.',
          'Составьте бриф плаката семинара и два эскиза. Сдайте PNG/JPEG/PDF, объясните главное сообщение и права на материалы.',
        ),
        L(
          'Ինչի՞ց է պետք սկսել դիզայնի աշխատանքը։',
          'Where should a design project begin?',
          'С чего начать дизайн-проект?',
        ),
        [
          L('Խնդրից և brief-ից', 'The problem and brief', 'С задачи и брифа'),
          L('Պատահական էֆեկտից', 'A random effect', 'Со случайного эффекта'),
          L(
            'Ուրիշի լոգոն պատճենելուց',
            'Copying another logo',
            'С копирования чужого логотипа',
          ),
        ],
      ),
      unit(
        'color',
        L('Գույների տեսություն', 'Color Theory', 'Теория цвета'),
        L(
          'Գույնը ունի երանգ, հագեցվածություն և լուսավորություն։ Սահմանափակ պալիտրան օգնում է պահպանել միասնությունը։ Հակադրությունը կարևոր է ընթերցման համար, իսկ միայն գույնով իմաստ փոխանցելը բացառում է որոշ դիտողների։ Էկրանի համար RGB-ն և տպագրության համար CMYK-ը տարբեր համակարգեր են. արտահանման պահանջները համաձայնեցրու տպարանի հետ։ Գույնի ընկալումը կախված է հարակից գույներից և մշակութային միջավայրից։',
          'Color has hue, saturation and lightness. A limited palette supports unity. Contrast matters for readability, and color alone excludes some viewers. RGB for screens and CMYK for print differ; agree export requirements with the printer. Perception depends on surrounding colors and cultural context.',
          'У цвета есть тон, насыщенность и светлота. Ограниченная палитра поддерживает единство. Контраст важен для чтения, а передача смысла только цветом исключает часть зрителей. RGB для экрана и CMYK для печати различаются; согласуйте экспорт с типографией. Восприятие зависит от соседних цветов и контекста.',
        ),
        L(
          'Մուգ կապույտ ֆոնի վրա սպիտակ տեքստը կարող է լինել հիմնական, իսկ նարնջագույնը՝ շեշտ։ Հղումը նաև ընդգծիր, ոչ միայն գույնով տարբերակիր։',
          'White text can be primary on navy, with orange as an accent. Also underline links rather than relying only on color.',
          'На тёмно-синем белый текст может быть основным, оранжевый — акцентом. Ссылки также подчёркивайте, не различайте их только цветом.',
        ),
        L(
          'Ստեղծիր երեք գույնով պալիտրա և կիրառիր պաստառում։ Ներկայացրու գունավոր ու մոխրագույն տարբերակներ և հիմնավորիր հակադրությունն ու շեշտը։',
          'Create a three-color palette and apply it to a poster. Submit color and grayscale versions; explain contrast and emphasis.',
          'Создайте палитру из трёх цветов для плаката. Сдайте цветную и серую версии, объясните контраст и акцент.',
        ),
        L(
          'Ո՞ր մոտեցումն է ավելի հասանելի։',
          'Which approach is more accessible?',
          'Какой подход доступнее?',
        ),
        [
          L(
            'Գույնին զուգահեռ նշան կամ տեքստ',
            'Color plus a symbol or text',
            'Цвет вместе с символом или текстом',
          ),
          L(
            'Միայն կարմիր/կանաչ տարբերություն',
            'Only red/green distinction',
            'Только различие красного и зелёного',
          ),
          L(
            'Շատ ցածր հակադրություն',
            'Very low contrast',
            'Очень низкий контраст',
          ),
        ],
      ),
      unit(
        'typography',
        L('Տպագրություն և տառատեսակ', 'Typography', 'Типографика'),
        L(
          'Տպագրությունը կազմակերպում է բառերի ընթերցումը և ձայնը։ Ընտրիր հայերեն, անգլերեն և ռուսերեն նշաններ ունեցող տառատեսակ, ստուգիր լիցենզիան։ Տարբերակիր վերնագիր, ենթավերնագիր և հիմնական տեքստ՝ չափով, քաշով ու բացատներով։ Չափազանց երկար տողն ու խիտ միջտողային տարածքը դժվարացնում են ընթերցումը։ Մի ձգիր տառերը ոչ համաչափ և մի փոխարինիր հիերարխիան բազմաթիվ տարբեր տառատեսակներով։',
          'Typography organizes reading and voice. Choose fonts supporting Armenian, English and Russian, and check licensing. Distinguish headings, subheadings and body with size, weight and spacing. Long lines and tight leading impede reading. Do not stretch letterforms disproportionately or replace hierarchy with many unrelated fonts.',
          'Типографика организует чтение и голос. Выбирайте шрифты с армянским, английским и русским и проверяйте лицензию. Различайте заголовок, подзаголовок и текст размером, весом и интервалами. Длинные строки и тесный интерлиньяж мешают чтению. Не растягивайте буквы непропорционально и не заменяйте иерархию множеством шрифтов.',
        ),
        L(
          'Պաստառում մեկ ընտանիքի երկու քաշը կարող է տալ հստակ հիերարխիա։ Հայերեն երկար բառերը ստուգիր իրական չափով։',
          'Two weights from one family can establish hierarchy. Check long Armenian words at actual size.',
          'Два начертания одного семейства могут создать иерархию. Проверяйте длинные армянские слова в реальном размере.',
        ),
        L(
          'Ձևավորիր նույն հայտարարությունը երեք լեզվով։ Նշիր տառատեսակը, չափերը և միջտողային տարածքը, կցիր ընթեռնելիության համեմատություն։',
          'Set the same announcement in three languages. Specify font, sizes and leading, and compare readability.',
          'Оформите одно объявление на трёх языках. Укажите шрифт, размеры, интерлиньяж и сравните читаемость.',
        ),
        L(
          'Ի՞նչը պետք է ստուգել հայերեն տառատեսակ ընտրելիս։',
          'What must be checked when choosing an Armenian font?',
          'Что проверить при выборе армянского шрифта?',
        ),
        [
          L(
            'Նշանների աջակցությունն ու լիցենզիան',
            'Glyph support and licensing',
            'Поддержку символов и лицензию',
          ),
          L('Միայն ֆայլի անունը', 'Only the filename', 'Только имя файла'),
          L(
            'Միայն ամենախոշոր չափը',
            'Only the largest size',
            'Только максимальный размер',
          ),
        ],
      ),
      unit(
        'composition',
        L(
          'Կոմպոզիցիա և տեսողական հիերարխիա',
          'Composition and Visual Hierarchy',
          'Композиция и визуальная иерархия',
        ),
        L(
          'Հիերարխիան ուղղորդում է դիտողի ուշադրությունը՝ հիմնականից դեպի մանրամասներ։ Չափը, հակադրությունը, դիրքը և բաց տարածքը համատեղ ստեղծում են շեշտ։ Ցանցը օգնում է հավասարեցնել տարրերը, մոտիկությունը կապում է իմաստային խմբերը, կրկնությունը՝ միավորում համակարգը։ Դատարկ տարածքը տեղեկատվության հակառակորդը չէ. այն կարող է հստակեցնել կապերը։ Ստուգիր կոմպոզիցիան փոքր չափով և առանց գույնի։',
          'Hierarchy guides attention from primary content to details. Size, contrast, position and whitespace create emphasis together. A grid aligns elements, proximity groups meaning and repetition unifies the system. Whitespace clarifies relationships rather than wasting room. Test compositions at small size and without color.',
          'Иерархия ведёт внимание от главного к деталям. Размер, контраст, положение и свободное пространство создают акцент. Сетка выравнивает, близость группирует, повторение объединяет. Пустое пространство проясняет связи, а не расходует место. Проверяйте композицию в малом размере и без цвета.',
        ),
        L(
          'Ամսաթիվը և վայրը մեկ խմբում պահելը հեշտացնում է իրադարձության տեղեկատվությունը գտնելը։ Յուրաքանչյուր տարրի միաժամանակ մեծացումը վերացնում է շեշտը։',
          'Grouping date and location makes event details easier to find. Enlarging everything removes emphasis.',
          'Группировка даты и места облегчает поиск деталей события. Увеличение всего уничтожает акцент.',
        ),
        L(
          'Ներկայացրու նույն նյութի երկու կոմպոզիցիա՝ ցանցի բացատրությամբ։ Նշիր առաջին, երկրորդ և երրորդ դիտվող տարրերը և ընտրության պատճառը։',
          'Submit two layouts of the same content with grid explanations. Identify the first three attention targets and justify your choice.',
          'Сдайте две композиции одного материала с объяснением сетки. Укажите первые три акцента и обоснуйте выбор.',
        ),
        L(
          'Ի՞նչ է անում իմաստային տարրերի մոտիկությունը։',
          'What does proximity of related elements do?',
          'Что даёт близость связанных элементов?',
        ),
        [
          L(
            'Ցույց է տալիս նրանց կապը',
            'Shows their relationship',
            'Показывает их связь',
          ),
          L(
            'Ավտոմատ մեծացնում է պատկերը',
            'Automatically enlarges an image',
            'Автоматически увеличивает изображение',
          ),
          L(
            'Փոխում է ֆայլի ձևաչափը',
            'Changes the file format',
            'Меняет формат файла',
          ),
        ],
      ),
      unit(
        'photoshop',
        L(
          'Adobe Photoshop-ի հիմունքներ',
          'Adobe Photoshop Fundamentals',
          'Основы Adobe Photoshop',
        ),
        L(
          'Photoshop-ը հիմնականում ռաստրային պատկերների խմբագրման գործիք է։ Պիքսելային չափը սահմանափակում է մեծացման որակը։ Շերտերը բաժանում են աշխատանքը, mask-ը թաքցնում է հատվածները առանց աղբյուրը ջնջելու, adjustment layer-ը պահում է գույնի փոփոխությունը առանձին։ Պահիր խմբագրվող սկզբնաղբյուրը և արտահանիր համապատասխան պատճեն։ Գործիքների կոնկրետ տեղադրությունը կարող է փոխվել տարբերակներով։',
          'Photoshop primarily edits raster images. Pixel dimensions limit enlargement quality. Layers separate work, masks hide areas without deleting source pixels, and adjustment layers separate tonal changes. Keep an editable master and export a suitable copy. Tool positions can change between versions.',
          'Photoshop в основном редактирует растровые изображения. Пиксельные размеры ограничивают увеличение. Слои разделяют работу, маски скрывают части без удаления, корректирующие слои отделяют цветовые изменения. Сохраняйте редактируемый оригинал и экспортируйте копию. Расположение инструментов меняется между версиями.',
        ),
        L(
          'Դիմանկարի ֆոնը կարելի է թաքցնել mask-ով և վերականգնել սպիտակ վրձնով։ Eraser-ով ջնջված աղբյուրը դժվար է վերականգնել հետագա փուլում։',
          'A portrait background can be hidden with a mask and restored with a white brush. Erased source pixels are harder to recover later.',
          'Фон портрета можно скрыть маской и восстановить белой кистью. Удалённые ластиком исходные пиксели сложнее восстановить.',
        ),
        L(
          'Կատարիր ոչ կործանարար լուսանկարի մշակում՝ crop, գույն և mask։ Կցիր մինչև/հետո արտահանում և շերտերի կառուցվածքի բացատրություն։ Օգտագործիր իրավունքով թույլատրված լուսանկար։',
          'Perform nondestructive photo editing with crop, color and a mask. Submit before/after exports and explain layer structure. Use a licensed photo.',
          'Выполните неразрушающую обработку: кадрирование, цвет и маска. Сдайте до/после и объясните слои. Используйте разрешённое фото.',
        ),
        L(
          'Ո՞րն է ոչ կործանարար թաքցնելու գործիքը։',
          'Which tool hides pixels nondestructively?',
          'Что скрывает пиксели неразрушающим способом?',
        ),
        [
          L('Layer mask', 'Layer mask', 'Маска слоя'),
          L('Աղբյուրի ջնջում', 'Deleting the source', 'Удаление исходника'),
          L(
            'Ֆայլը փակել առանց պահելու',
            'Closing without saving',
            'Закрытие без сохранения',
          ),
        ],
      ),
      unit(
        'illustrator',
        L(
          'Adobe Illustrator-ի հիմունքներ',
          'Adobe Illustrator Fundamentals',
          'Основы Adobe Illustrator',
        ),
        L(
          'Վեկտորային գրաֆիկան նկարագրում է ձևերը ուղիներով և հանգույցներով։ Այն լավ է լոգոների և պատկերակների մասշտաբման համար։ Fill-ը լցնում է ձևը, stroke-ը գծում է եզրը։ Սահուն կորի համար ավելորդ հանգույցները հաճախ խանգարում են։ Artboard-ը կազմակերպում է տարբեր արտահանումները։ Պահպանիր խմբագրվող սկզբնաղբյուրը և ստուգիր raster արտահանման փոքր չափի ընթեռնելիությունը։',
          'Vector graphics describe shapes using paths and anchors, making them suitable for scalable logos and icons. Fill colors the interior; stroke draws the edge. Excess anchors often make curves worse. Artboards organize outputs. Keep an editable master and inspect raster exports at small sizes.',
          'Вектор описывает формы контурами и опорными точками и подходит для масштабируемых логотипов и иконок. Fill задаёт заливку, stroke — обводку. Лишние точки ухудшают плавность кривых. Монтажные области организуют экспорт. Сохраняйте оригинал и проверяйте растровый экспорт в малом размере.',
        ),
        L(
          'Մի պարզ պատկերակ կառուցվում է երկրաչափական ձևերից։ Նույն stroke-ի հաստությունը պահում է ամբողջ հավաքածուի միասնականությունը։',
          'A simple icon is built from geometric shapes. Consistent stroke weight unifies a set.',
          'Простая иконка строится из геометрических форм. Единая толщина обводки объединяет набор.',
        ),
        L(
          'Ստեղծիր երեք համահունչ վեկտորային պատկերակ։ Կցիր PNG կամ PDF արտահանում, նկարագրիր ցանցը, հանգույցները և փոքր չափի ստուգումը։',
          'Create three consistent vector icons. Submit PNG or PDF exports and describe the grid, anchors and small-size check.',
          'Создайте три согласованные векторные иконки. Сдайте PNG или PDF, опишите сетку, точки и проверку малого размера.',
        ),
        L(
          'Ի՞նչն է նկարագրում վեկտորային ձևը։',
          'What describes a vector shape?',
          'Что описывает векторную форму?',
        ),
        [
          L(
            'Ուղիներ և հանգույցներ',
            'Paths and anchors',
            'Контуры и опорные точки',
          ),
          L(
            'Միայն ֆիքսված պիքսելներ',
            'Only fixed pixels',
            'Только фиксированные пиксели',
          ),
          L('Cookie-ներ', 'Cookies', 'Cookie'),
        ],
      ),
      unit(
        'canva',
        L(
          'Canva և թվային դիզայն',
          'Canva and Digital Design',
          'Canva и цифровой дизайн',
        ),
        L(
          'Ձևանմուշը արագացնում է աշխատանքը, բայց չի փոխարինում brief-ին։ Canva-ում կամ համարժեք գործիքում կարգավորիր չափը, ցանցը, գույներն ու տառատեսակները մինչև մանրամասները։ Պատրաստի նյութերի լիցենզիաները կարող են տարբերվել, ուստի ստուգիր տվյալ ակտիվի օգտագործման իրավունքը։ Արտահանման ձևաչափը ընտրիր տարածման միջավայրից և ստուգիր վերջնական ֆայլը, ոչ միայն խմբագրի նախադիտումը։',
          'A template accelerates work but does not replace a brief. In Canva or an equivalent tool, set dimensions, grid, colors and fonts before details. Stock asset licenses vary; verify rights for each asset. Choose export format for the delivery context and inspect the exported file, not just the editor preview.',
          'Шаблон ускоряет работу, но не заменяет бриф. В Canva или аналоге задайте размер, сетку, цвета и шрифты до деталей. Лицензии активов различаются; проверяйте права каждого. Выбирайте экспорт по среде распространения и проверяйте итоговый файл, не только предпросмотр редактора.',
        ),
        L(
          'Պատրաստի ձևանմուշը հարմարեցվում է բրենդի գույներին և իրական հայերեն տեքստի երկարությանը։ Նկարները չեն ձգվում ոչ համաչափ։',
          'A template is adapted to brand colors and actual Armenian text length. Images are not stretched disproportionately.',
          'Шаблон адаптируется к цветам бренда и длине армянского текста. Изображения не растягиваются непропорционально.',
        ),
        L(
          'Հարմարեցրու մեկ ձևանմուշ երկու թվային ձևաչափի համար։ Կցիր արտահանումները և բացատրիր լիցենզիայի, չափերի ու տեքստի փոփոխությունները։',
          'Adapt one template to two digital formats. Submit exports and explain licensing, size and text adjustments.',
          'Адаптируйте шаблон под два цифровых формата. Сдайте экспорт и объясните лицензию, размеры и изменения текста.',
        ),
        L(
          'Ի՞նչ պետք է ստուգել պատրաստի ակտիվը օգտագործելուց առաջ։',
          'What should be checked before using a stock asset?',
          'Что проверить перед использованием готового актива?',
        ),
        [
          L(
            'Օգտագործման լիցենզիան',
            'Its usage license',
            'Лицензию использования',
          ),
          L('Միայն գինը', 'Only the price', 'Только цену'),
          L(
            'Միայն ֆայլի երկարությունը',
            'Only filename length',
            'Только длину имени файла',
          ),
        ],
      ),
      unit(
        'branding',
        L(
          'Բրենդինգ և լոգոյի դիզայն',
          'Branding and Logo Design',
          'Брендинг и дизайн логотипа',
        ),
        L(
          'Բրենդը միայն լոգո չէ. այն խոստման, ձայնի և տեսողական համակարգի համադրություն է։ Լոգոն պետք է աշխատի տարբեր չափերով և միագույն տարբերակով։ Սահմանիր ազատ տարածք, նվազագույն չափ, գույներ և սխալ օգտագործման օրինակներ։ Հետազոտիր նմանությունները, բայց ապրանքային նշանի իրավական հաստատում մի պնդիր առանց մասնագիտական ստուգման։ Սկզբում մշակիր գաղափարը, հետո՝ էֆեկտները։',
          'A brand combines promise, voice and visual system, not just a logo. A logo should work at different sizes and in monochrome. Define clear space, minimum size, colors and misuse examples. Research similarities without claiming legal trademark clearance. Develop the concept before adding effects.',
          'Бренд объединяет обещание, голос и визуальную систему, не только логотип. Логотип должен работать в разных размерах и монохроме. Определите охранное поле, минимальный размер, цвета и ошибки использования. Исследуйте сходства, не заявляя юридическую чистоту знака. Сначала концепция, затем эффекты.',
        ),
        L(
          'Գրադիենտից անկախ պարզ ուրվագիծը օգնում է լոգոն օգտագործել փոքր պատկերակում կամ մեկ գույնով տպագրության մեջ։',
          'A simple silhouette independent of gradients helps a logo work as a small icon or one-color print.',
          'Простой силуэт, не зависящий от градиента, помогает знаку работать как маленькая иконка или одноцветная печать.',
        ),
        L(
          'Ստեղծիր հորինված ուսումնական բրենդի երկու լոգո գաղափար և ընտրած տարբերակի մեկ էջանոց ուղեցույց։ Ներառիր միագույն և փոքր տարբերակը։',
          'Create two logo concepts for a fictional education brand and a one-page guide for the chosen one. Include monochrome and small-size versions.',
          'Создайте два логотипа вымышленного учебного бренда и одностраничное руководство выбранного. Включите монохром и малый размер.',
        ),
        L(
          'Ո՞ր ստուգումն է կարևոր լոգոյի համար։',
          'Which test matters for a logo?',
          'Какая проверка важна для логотипа?',
        ),
        [
          L(
            'Փոքր չափով և միագույն ընթեռնելիություն',
            'Small-size and monochrome clarity',
            'Чёткость в малом размере и монохроме',
          ),
          L(
            'Միայն մեծ էկրանին փայլը',
            'Only glow on a large screen',
            'Только свечение на большом экране',
          ),
          L(
            'Միայն բազմաթիվ գույներ',
            'Only many colors',
            'Только множество цветов',
          ),
        ],
      ),
      unit(
        'social-post',
        L(
          'Սոցիալական մեդիայի գրառման դիզայն',
          'Social Media Post Design',
          'Дизайн публикаций для соцсетей',
        ),
        L(
          'Սոցիալական նյութը դիտվում է արագ և հաճախ փոքր էկրանով։ Հիմնական միտքը դարձրու ընթեռնելի մեկ հայացքով, մանրամասները տեղափոխիր նկարագրության մեջ։ Պահիր անվտանգ ներքին բացատներ, որպեսզի հարթակի ծածկույթները չփակեն կարևոր տեքստը։ Տեքստը մի տեղադրիր միայն պատկերի մեջ՝ տրամադրիր նաև հասանելի նկարագրություն։ Տարբեր հարաբերակցությունների համար նորից դասավորիր տարրերը, ոչ պարզապես կտրիր եզրերը։',
          'Social posts are viewed quickly, often on small screens. Make the main message readable at a glance and move details to the caption. Keep safe margins so platform overlays do not cover key text. Provide an accessible description instead of placing all information only in the image. Recompose for different aspect ratios rather than merely cropping edges.',
          'Социальные публикации смотрят быстро и на небольших экранах. Главная мысль должна читаться сразу, детали — в подписи. Оставляйте поля для интерфейсных наложений. Давайте доступное описание, не помещайте всю информацию только на картинку. Для разных пропорций перекомпонуйте, а не просто обрезайте края.',
        ),
        L(
          'Քառակուսի գրառումը և ուղղահայաց պատմությունը պահում են նույն վերնագիրը, բայց ամսաթիվն ու CTA-ն ունեն տարբեր դիրքեր։',
          'A square post and vertical story retain the same headline but place the date and CTA differently.',
          'Квадратный пост и вертикальная история сохраняют заголовок, но по-разному располагают дату и CTA.',
        ),
        L(
          'Ստեղծիր մեկ միջոցառման գրառում և պատմություն՝ միասնական համակարգով։ Ներկայացրու երկու արտահանում, alt նկարագրություն և փոքր էկրանի ստուգում։',
          'Create an event post and story as one system. Submit two exports, alt descriptions and a small-screen check.',
          'Создайте пост и историю события в единой системе. Сдайте два экспорта, alt-описания и проверку малого экрана.',
        ),
        L(
          'Ինչպե՞ս հարմարեցնել տարբեր հարաբերակցությանը։',
          'How should a design adapt to a different aspect ratio?',
          'Как адаптировать дизайн к другой пропорции?',
        ),
        [
          L(
            'Վերադասավորել՝ պահելով հիերարխիան',
            'Recompose while preserving hierarchy',
            'Перекомпоновать с сохранением иерархии',
          ),
          L(
            'Միշտ կտրել ամբողջ տեքստը',
            'Always crop all text',
            'Всегда обрезать весь текст',
          ),
          L(
            'Անհամաչափ ձգել',
            'Stretch disproportionately',
            'Растянуть непропорционально',
          ),
        ],
      ),
      unit(
        'portfolio',
        L(
          'Պորտֆոլիոյի զարգացում',
          'Portfolio Development',
          'Развитие портфолио',
        ),
        L(
          'Պորտֆոլիոն ցույց է տալիս ոչ միայն արդյունքը, այլ նաև խնդիրն ու որոշումների տրամաբանությունը։ Ընտրիր քիչ, բայց ամբողջական նախագծեր։ Յուրաքանչյուր case study-ում ներկայացրու brief, քո դերը, սահմանափակումները, փորձերը, վերջնական տարբերակը և ստացած արձագանքը։ Հաճախորդի աշխատանքը հրապարակիր թույլտվությամբ և մի վերագրիր քեզ ուրիշի մասը։ Իրական արդյունք չունենալու դեպքում նախագիծը հստակ նշիր որպես ուսումնական։',
          'A portfolio shows the problem and reasoning as well as the result. Choose a few complete projects. Each case study should include brief, your role, constraints, exploration, final work and feedback. Publish client work with permission and credit collaborators. Clearly label learning projects when no real-world result exists.',
          'Портфолио показывает задачу и логику решений, а не только итог. Выберите несколько полных проектов. В кейсе укажите бриф, роль, ограничения, поиски, финал и обратную связь. Публикуйте клиентскую работу с разрешения и указывайте соавторов. Учебные проекты без реального результата явно помечайте.',
        ),
        L(
          'Ուսումնական լոգոյի case study-ն կարող է ներկայացնել երեք ուրվագիծ, ընտրության հիմնավորում և վերջնական կիրառություն՝ առանց վաճառքի աճ հորինելու։',
          'A learning logo case study can show sketches, selection reasoning and application without inventing sales growth.',
          'Учебный кейс логотипа может показать эскизы, обоснование и применение без выдуманного роста продаж.',
        ),
        L(
          'Կազմիր երեք նախագծով PDF պորտֆոլիո՝ brief, դեր, ընթացք, արդյունք և ինքնավերլուծություն բաժիններով։ Նշիր նյութերի աղբյուրները և զարգացման հաջորդ նպատակը։',
          'Assemble a three-project PDF portfolio with brief, role, process, result and reflection. Credit sources and define a next learning goal.',
          'Соберите PDF-портфолио из трёх проектов: бриф, роль, процесс, результат и рефлексия. Укажите источники и следующую цель развития.',
        ),
        L(
          'Ի՞նչն է պարտադիր ուսումնական նախագծի ներկայացման մեջ։',
          'What is required when presenting a learning project?',
          'Что обязательно при представлении учебного проекта?',
        ),
        [
          L(
            'Ազնիվ նշում՝ ուսումնական է',
            'An honest learning-project label',
            'Честная отметка об учебном проекте',
          ),
          L('Հորինված հաճախորդներ', 'Invented clients', 'Выдуманные клиенты'),
          L(
            'Չստուգված վաճառքի թվեր',
            'Unverified sales figures',
            'Непроверенные цифры продаж',
          ),
        ],
        undefined,
        75,
      ),
    ],
  },
];
