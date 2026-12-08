# AGENTS.md — Guía de Arquitectura, Desarrollo y Estándares del Ecosistema

Este documento establece las reglas obligatorias de diseño, arquitectura, estilo de código, reglas de negocio, pruebas, seguridad y gobernanza de agentes para el **Ecosistema inteligente para la gestión de repuestos automotrices — Karsys Motriz** (*"Su aliado en repuestos y soluciones"*, Equipo Promo 70 · UCLA SI-10254). Todo agente de IA o desarrollador que contribuya a cualquiera de los repositorios debe cumplir estrictamente estas directrices.

---

## 1. Visión General y Arquitectura ("Un ecosistema, tres puertas")

La solución articula la operación de una casa de repuestos automotrices al detal mediante **tres interfaces cliente ("puertas")** conectadas a un único núcleo de servicios y base de datos, desplegados en contenedores aislados en un servidor propio ($4\text{ vCPU}$, $8\text{ GB RAM}$) gestionado con **Docker, Coolify y Traefik**.

### Repositorios de la Organización (`Promo-70`)
* **`promo70-backend`**: API única GraphQL (`/graphql`) en **Node.js 24 LTS, TypeScript 5 (modo estricto), NestJS, Prisma ORM, Zod y BullMQ sobre Redis (`@nestjs/bullmq`)**. Es el **único propietario del esquema y el único servicio con acceso directo a PostgreSQL 18 + `pgvector`**.
* **`promo70-web`**: Plataforma web pública y portal de clientes en **React 19, TypeScript, Vite, React Router, TanStack Query, GraphQL Code Generator, React Hook Form + Zod, Tailwind CSS y shadcn/ui**.
* **`promo70-backoffice`**: Entorno administrativo web (mismo stack que `promo70-web` + **TanStack Table**), diseñado como **PWA (*Progressive Web App*) con Service Worker e IndexedDB** para garantizar continuidad operativa en mostrador sin conexión.
* **`promo70-mobile`**: Aplicación nativa multiplataforma en **Kotlin Multiplatform (KMP) y Compose Multiplatform**, **Apollo Kotlin**, **SQLDelight** (cola local offline), **CameraX/ML Kit + AVFoundation**, **Android Keystore + Jetpack DataStore** (y Keychain en iOS) y **Firebase Cloud Messaging**.
* **`promo70-ai`**: Servicio interno del asistente y Pasarela de IA (*AI Gateway*) en **Python 3.12, FastAPI, MarkItDown** y **Ollama (`EmbeddingGemma`)**. **No tiene acceso directo a PostgreSQL**; se comunica exclusivamente con `promo70-backend` mediante un contrato interno autenticado y versionado.

### Restricciones Arquitectónicas Explícitas (Anti-Sobreingeniería)
* **Prohibido TimescaleDB:** Se utiliza **PostgreSQL 18 puro** con índices estándar (B-tree, GIN y HNSW de `pgvector`) administrado íntegramente por **Prisma Migrate**.
* **Prohibido NATS JetStream y `LISTEN/NOTIFY`:** Todas las colas de trabajos, eventos asíncronos, reintentos y tareas programadas se gestionan exclusivamente con **BullMQ sobre Redis**.
* **Prohibido acceso directo de `promo70-ai` a PostgreSQL:** Para evitar desincronizaciones con Prisma Migrate y proteger la frontera de datos, `promo70-ai` nunca ejecuta SQL ni se conecta a la base de datos; envía vectores y filtros estructurados a `promo70-backend` para que este resuelva la consulta híbrida y devuelva los candidatos autorizados.
* **Prohibidas librerías deprecadas en móvil:** En Android está prohibido el uso de `EncryptedSharedPreferences`; las credenciales y tokens se cifran con **Android Keystore** y se persisten en **Jetpack DataStore** (y en **Keychain** para iOS).

---
## 2. Identidad Visual, Diseño UI y Canales de Atención

### Tipografía
- **Fuente principal:** `gg sans`
- Toda la interfaz de usuario (web, entorno administrativo y móvil) debe utilizar la familia tipográfica **`gg sans`** con sus variantes de peso (`Regular`, `Medium`, `SemiBold`, `Bold`).

### Paleta de Colores Oficial
Los colores de marca de **Karsys Motriz** deben definirse como *tokens* centrales en el tema de cada aplicación (prohibido usar valores hexadecimales dispersos en los componentes):

| Nombre | Código HEX | Token Kotlin / Compose | Uso Sugerido |
| :--- | :--- | :--- | :--- |
| **Vinotinto** | `#6B0F1A` | `Color(0xFF6B0F1A)` | Color primario de marca, botones principales, encabezados, estados activos y acentos clave. |
| **Turquesa** | `#007A93` | `Color(0xFF007A93)` | Color secundario/complementario, indicadores informativos, badges de tasa BCV y acentos de soporte. |
| **Gris Plateado** | `#9BA3AB` | `Color(0xFF9BA3AB)` | Bordes, divisores, textos secundarios, iconos inactivos y superficies sutiles. |
| **Blanco** | `#FFFFFF` | `Color(0xFFFFFFFF)` | Fondos principales (modo claro), texto sobre fondos oscuros o de color primario/secundario. |
| **Negro** | `#0A0A0A` | `Color(0xFF0A0A0A)` | Texto principal de alto contraste, fondos en modo oscuro y encabezados. |

### Principios de Usabilidad y Canal WhatsApp (RNF-05)
- **Diseño adaptable (*Responsive*):** Las interfaces web deben funcionar sin desbordamiento horizontal desde `$360\text{ px}$` de ancho.
- **Mensajes homogéneos:** Los mensajes de error, estado pendiente y confirmación deben ser idénticos en web, móvil y entorno administrativo, consumiendo el catálogo único de códigos de QA.
- **Eficiencia en mostrador:** El flujo de registro de una venta de mostrador debe completarse en **5 pasos o menos**.
- **Integración con WhatsApp (Canal Complementario):** El operador puede generar cotizaciones en PDF y compartirlas con un clic mediante el mecanismo nativo de compartir del dispositivo o enlaces directos de atención (`wa.me`), conservando siempre el registro comercial en el ERP. El operador elige el destinatario y confirma explícitamente el envío (sin bots automáticos ni aprobación de pagos por chat).
---

## 3. Convenciones de Código, API y Base de Datos

### Idioma del Código y Textos
* **Código, entidades, tablas, columnas y esquema GraphQL:** Estrictamente en **inglés**.
* **Textos visibles al usuario y mensajes de error:** **Español** neutro.
* **Comentarios y documentación en código:** **Español** (`KDoc` en Kotlin, `TSDoc` en TypeScript, `docstrings` en Python).

### Convenciones por Lenguaje y Herramientas de Análisis
1. **Kotlin (`promo70-mobile`):**
   * Variables y funciones: `camelCase` (`val totalFacturaUsd = 0.0`, `fun calcularConversionVes()`)
   * Clases, interfaces, objetos y `@Composable`: `PascalCase` (`class PedidoRapido`, `@Composable fun TarjetaRepuesto()`)
   * Constantes: `UPPER_SNAKE_CASE` (`const val MAX_INTENTOS_LOGIN = 5`)
   * Calidad y formato: **`ktlint`** y **`detekt`**.
2. **TypeScript (`promo70-backend`, `promo70-web`, `promo70-backoffice`):**
   * Modo estricto (`strict: true`).
   * Variables y funciones: `camelCase`; Clases, tipos, interfaces y componentes React: `PascalCase`; Constantes: `UPPER_SNAKE_CASE`; Nombres de archivo: `kebab-case`.
   * Calidad y formato: **`Prettier`** y **`ESLint`**.
3. **Python (`promo70-ai`):**
   * Estándar **PEP 8**: `snake_case` para variables y funciones, `PascalCase` para clases, anotaciones de tipos obligatorias (`type hints`).
   * Calidad y formato: **`Ruff`**.

### Estándares de API GraphQL y Manejo de Errores
* **Endpoint único:** `/graphql` sobre JSON. Consultas y campos en `camelCase` (`salesOrders`), tipos en `PascalCase` (`SalesOrder`).
* **Escalares obligatorios:** Fechas en formato ISO 8601 UTC mediante el escalar `DateTime`; **montos monetarios serializados como texto** mediante el escalar `Decimal` para evitar pérdida de precisión en punto flotante.
* **Estructura de errores:** Arreglo `errors` de GraphQL incluyendo `extensions { code, details, traceId }`. Todo error de negocio o validación debe usar el formato normalizado **`ÁREA-NNN`** (ej. `VAL-001`, `AUTH-403`, `GC-001`, `SE-002`, `SC-001`, `PL-001`, `IA-001`).

### Estándares de Base de Datos (PostgreSQL 18 + Prisma)
* **Nomenclatura:** Tablas en inglés, singular y `PascalCase` (`Sale`, `StockMove`, `StockQuant`); columnas en `snake_case` (`order_number`, `created_at`); claves foráneas con sufijo `_id` (`customer_id`) o rol (`approved_by`).
* **Identificadores duales:** Toda tabla tiene un `id` (`bigint` autoincremental) interno que **nunca se expone**, y un `public_id` (**`UUIDv7`**) único expuesto en la API. En operaciones críticas (`Sale`, `Payment`, `StockPicking`, `SyncQueueLog`), el `public_id` lo genera el cliente y actúa como clave de idempotencia (`Idempotency-Key`, RNF-01).
* **Tipos numéricos:** Montos en `decimal(18,2)` con sufijo de moneda (`_usd`, `_ves`); cantidades en `decimal(18,3)`; tasas de cambio en `decimal(18,6)`; fechas en `timestamptz` (UTC); embeddings en `vector(768)`.
* **Inmutabilidad y borrado lógico:** Usar `is_active` para desactivar registros maestros; nunca eliminar físicamente registros con historial. Toda operación sensible debe escribir en `AuditLog` (tabla *append-only*, sin `UPDATE` ni `DELETE`) dentro de la **misma transacción ACID** (RNF-02).

---

## 4. Reglas de Negocio Inquebrantables

Cualquier lógica generada debe respetar el modelo de dominio y las reglas del Manual del Sistema:

1. **Economía Bimonetaria (RN-04, RN-05):** El **dólar estadounidense (USD)** es la moneda base del sistema. Los bolívares (VES) se calculan exclusivamente con la **tasa oficial del BCV** vigente registrada en el sistema. Al confirmar una venta o emitir una nota de crédito, el precio, moneda y tasa fechada quedan **congelados** y no cambian ante futuras actualizaciones de tasa.
2. **Inventario, Reservas y Ventas (RN-06, RN-07, RN-14, RN-21):**
   * La existencia vendible es estrictamente: $\text{Vendible} = \text{Existencia} - \text{Reservado} - \text{Dañado} - \text{En custodia}$ (nunca negativa).
   * La salida definitiva de inventario ocurre **una sola vez** al confirmar la orden de venta.
   * En pagos mixtos, la suma debe igualar el total de la orden y todo pago electrónico exige número de referencia. Un pago reportado por el cliente **no reduce saldo** ni se considera cobrado hasta ser verificado por administración.
   * El sistema **no emite facturas fiscales** ni lleva contabilidad; emite comprobantes internos de soporte.
3. **Compatibilidad Técnica y Control Humano (RN-01, RN-02, RN-03):**
   * Cuando un vehículo admite múltiples variantes, se debe exigir la **variable técnica determinante** (motorización, medida, caja, etc.).
   * Toda compatibilidad o equivalencia debe citar una **fuente técnica documentada**.
   * **La IA propone y las personas deciden:** El asistente nunca escribe, modifica ni aprueba registros operativos de forma autónoma.
4. **Operación Sin Conexión en Móvil y Backoffice (RN-17, RNF-04):**
   * Ante cortes eléctricos o caídas de internet, tanto `promo70-mobile` (**SQLDelight**) como `promo70-backoffice` (**PWA con Service Worker + IndexedDB**) deben permitir consultar el catálogo local fechado (mostrando estado de conexión y antigüedad de los datos) y encolar operaciones locales con un `UUIDv7`.
   * Al reconectar, el backend revalida permisos, inventario, precio y tasa antes de confirmar de forma idempotente; cualquier discrepancia pasa a estado `PENDING_CONFLICT` para conciliación humana.
5. **Visibilidad por Rol (RN-19, RN-24):** Visitantes y clientes externos jamás reciben costos, márgenes ni ubicaciones físicas de almacén.

---

## 5. Arquitectura y Frontera de Privacidad de IA (`promo70-ai`)

* **Desacoplamiento Estricto del Motor:** `promo70-ai` ejecuta en local la vectorización (`EmbeddingGemma` en Ollama, vectores de 768 dimensiones) y la conversión documental (`MarkItDown`), y delega tareas cognitivas externas mediante interfaces desacopladas (`LLMProvider`, `ImageProvider`, `AudioProvider`). Para búsquedas e ingestión, `promo70-ai` invoca el contrato interno autenticado de `promo70-backend`, que es quien ejecuta la consulta híbrida (`pgvector` + texto completo en español) y persiste los fragmentos en PostgreSQL.
* **Clasificación de Datos (Frontera de Privacidad):**
  * *Permitido hacia proveedores externos:* Descripciones públicas de repuestos, catálogos técnicos y fragmentos de procedimientos minimizados.
  * *Prohibido hacia proveedores externos:* Costos, márgenes, existencias exactas, precios internos, datos personales de clientes, saldos, credenciales o llaves. Antes de enviar imágenes de comprobantes para OCR, se deben **eliminar todos los metadatos EXIF**.
* **Contrato de Respuesta del Asistente:** Siempre retorna `{ status, question, candidates[], interpretation, traceId }`, donde `status` es `ANSWER`, `CLARIFY` o `ABSTAIN`.
  * Si la confianza es $< 0.50$, el asistente debe responder `ABSTAIN` (nunca inventar piezas).
  * Si la confianza está entre $0.50$ y $0.70$, devuelve candidatos con advertencia preventiva.
  * El $100\%$ de las respuestas debe citar su fuente (título, versión, página/sección). Si el servicio de IA tarda $> 10\text{ s}$ o falla, la búsqueda convencional debe permanecer operativa sin interrupciones (RNF-09).

---

## 6. Aseguramiento de Calidad y Pruebas (QA)

* **Cobertura mínima:** Toda lógica de negocio nueva o modificada debe contar con al menos **$\ge 70\%$ de cobertura en pruebas unitarias**.
* **Herramientas por nivel:**
  * *Unitarias:* `Jest` (backend), `Vitest` (web/backoffice), `kotlin.test` + `JUnit` (móvil), `pytest` (IA).
  * *Integración:* `Supertest` contra contenedor aislado de PostgreSQL 18 + `pgvector`; colecciones de `Bruno` versionadas en `promo70-backend`.
  * *Interfaz (E2E):* `Playwright` (web/backoffice) y `Maestro` (móvil).
  * *Rendimiento:* `k6` (búsqueda por código p95 $\le 2\text{ s}$, por vehículo/venta p95 $\le 3\text{ s}$, asistente p95 $\le 10\text{ s}$).
* **Aislamiento de pruebas:** Prohibido ejecutar pruebas automatizadas contra el entorno `main`. En CI/CD y PRs se utilizan los conjuntos de datos sintéticos (`CAT`, `COM`, `VEN`, `ACC`) y dobles de prueba (*mocks* con respuestas grabadas) para los proveedores externos de IA.

---

## 7. Flujo de Trabajo Git, Versionado y Despliegue (CI/CD)

### Estructura de Ramas
* `main`: Rama protegida de **producción y demostración**.
* `dev`: Rama de **integración y pruebas**.
* **Ramas de trabajo:** Nacen desde `dev` y deben incluir obligatoriamente el identificador de **Taiga**:
  * Funcionalidades: `feature/TG-<ref>-<descripción>` (ej. `feature/TG-71-pagos-mixtos`)
  * Correcciones: `fix/TG-<ref>-<descripción>` (ej. `fix/TG-84-calculo-inventario`)

### Mensajes de Commit
Se utiliza **Conventional Commits en español** con alcance y referencia de Taiga al final:
* **Formato:** `<tipo>(<alcance>): <descripción en minúsculas> TG-<ref>`
* **Tipos permitidos:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.
* **Ejemplo:** `feat(ventas): registrar pagos mixtos TG-71`

### Pull Requests (PR) y Despliegue sin Compilación en el VPS
1. **Plantilla obligatoria:** Descripción del cambio, enlace al ticket de Taiga (`TG-<ref>`), evidencia de pruebas (capturas, logs o resultados de ejecución) y *checklist* de Definition of Done.
2. **Aprobaciones requeridas:**
   * Fusión hacia `dev`: **Mínimo 1 aprobación**.
   * Fusión hacia `main`: **Mínimo 2 aprobaciones**.
3. **Compilación externa en CI (Prohibido compilar en el VPS):** Debido al presupuesto ajustado de $8\text{ GB RAM}$ del servidor (que aloja simultáneamente `main` y `dev`), **Coolify nunca debe compilar imágenes Docker dentro del VPS**.
   * Todo PR valida análisis estático (`ESLint`/`ktlint`/`detekt`/`Ruff`), pruebas unitarias y compilación en **GitHub Actions**.
   * Al fusionar en `dev` o `main`, **GitHub Actions construye la imagen Docker**, la publica en **GHCR (*GitHub Container Registry*)** etiquetada con el SHA del commit y dispara el webhook de **Coolify**, el cual únicamente descarga la imagen preconstruida, verifica el *health check* y conserva la revisión anterior para reversión rápida.

### Versionado y Entregas (*Releases*)
* **Versionado Semántico (`MAYOR.MENOR.PARCHE`):** Al cierre de cada sprint se crea una etiqueta (*tag*) en `main` (ej. `1.2.0`).
* **Aplicación móvil:** En cada versión etiquetada en `main`, GitHub Actions compila y publica el archivo instalable (`.apk`) correspondiente para QA y distribución.

---

## 8. Seguridad, Secretos y Gobernanza de Coding Agents, Skills y MCPs

* **Cero secretos en el código:** Nunca subir credenciales, tokens JWT, llaves de API, certificados ni archivos `.env` con valores reales al repositorio.
* **Gestión en servidor:** Las variables de entorno son independientes para `dev` y `main` y se administran exclusivamente en **Coolify**. Todo repositorio debe mantener actualizado su archivo `.env.example` con las claves requeridas sin valores asignados.
* **Estandarización de Coding Agents y Skills:**
  * Cada uno de los 5 repositorios mantiene su copia sincronizada de `AGENTS.md` y referencia las **Skills compartidas** del equipo para garantizar cumplimiento uniforme de nomenclatura, `UUIDv7`, códigos `ÁREA-NNN`, serialización de `Decimal` como texto y generación de pruebas unitarias/integración.
* **Uso obligatorio de MCPs (Context7, Playwright, GitHub, PostgreSQL):**
  * **Context7 (o equivalente):** Todo agente debe consultar la documentación oficial en tiempo real de las versiones fijadas en el proyecto (**Node 24 LTS, React 19, NestJS, Prisma, Kotlin Multiplatform, Jetpack DataStore, FastAPI**) antes de proponer dependencias o implementar APIs, evitando sugerencias basadas en librerías deprecadas.
  * **Privilegios mínimos y aislamiento:** Las herramientas MCP de **PostgreSQL**, **Playwright** y **GitHub** deben configurarse con privilegios mínimos y conectarse **exclusivamente al entorno `dev`** utilizando los datos sintéticos (`CAT`, `COM`, `VEN`, `ACC`).
  * **Supervisión humana:** Ningún código o caso de prueba generado por un agente puede fusionarse sin superar las comprobaciones automáticas de GitHub Actions y la revisión humana correspondiente.
### Gobernanza Estricta de Agentes de Código (Integridad de Tests y Git)
* **Prohibido alterar pruebas para forzar aprobación:** Si una prueba unitaria (`Vitest`) o E2E (`Playwright`) falla, el agente **nunca debe modificar las aserciones, eliminar casos de prueba ni suavizar validaciones** para hacer que el test pase. Debe corregir la lógica de negocio del código fuente o detenerse y reportar la discrepancia al desarrollador.
* **Prohibido ejecutar operaciones Git autónomas o firmar como colaborador:** El agente **no debe ejecutar `git commit`, `git push`, `git merge` ni crear Pull Requests** por iniciativa propia. Asimismo, queda estrictamente prohibido incluir trailers de coautoría (`Co-authored-by: ...`) o atribuirse autoría en los commits; la autoría y el control de versiones corresponden exclusivamente al desarrollador humano.

---

---

## 9. Directrices Específicas de Desarrollo Web (`Web Cliente` + `Backoffice`)

Cuando operes en los repositorios web (`promo70-web` y `promo70-backoffice`), prioriza estas reglas de implementación frontend por encima de los ejemplos de otros stacks (Kotlin/Python/NestJS):

### Stack y TypeScript Estricto
* **Core:** React 19 + TypeScript 5 (`strict: true`, `noImplicitAny: true`) + Vite. Prohibido el uso de `any` o supresiones `@ts-ignore`; toda entidad, respuesta GraphQL y prop debe estar estrictamente tipada.
* **Enrutamiento y Estado Remoto:** React Router + TanStack Query + GraphQL Code Generator (`/graphql`).
* **Formularios y Validación:** React Hook Form + Zod.
* **Backoffice (`promo70-backoffice`):** Suma **TanStack Table** y capacidades **PWA (Service Worker + IndexedDB)** para operación offline en mostrador (`RN-17`, `RNF-04`).
* **UI y Estilos:** Tailwind CSS + `shadcn/ui`, usando exclusivamente los tokens de marca de **Karsys Motriz** definidos en `src/index.css` (`--brand-primary: #6B0F1A` Vinotinto como primario, `--brand-secondary: #007A93` Turquesa como secundario, `--brand-silver: #9BA3AB`, `--brand-black: #0A0A0A`, `--brand-white: #FFFFFF`) y la tipografía local `gg sans` (`public/fonts/`).

### Estructura de Carpetas y Nomenclatura (`kebab-case`)
* Todos los archivos y carpetas dentro de `src/` deben nombrarse en **`kebab-case`** (ej. `part-search-bar.tsx`, `currency-amount.tsx`, `mock-data.ts`).
* Los componentes React exportados usan **`PascalCase`** (`export function PartSearchBar()`).
* **Arquitectura de carpetas:**
  * `src/shared/`: Código reutilizable entre Web Cliente y Backoffice (`components/`, `types/`, `data/`, `utils/`).
  * `src/web/`: Vistas, páginas y componentes exclusivos del portal público de clientes (`promo70-web`).
  * `src/backoffice/`: Vistas, páginas y componentes exclusivos de administración y mostrador (`promo70-backoffice`).

### Reglas de Negocio Críticas en Interfaz Web (Cliente y Backoffice)
1. **Desempate por Variable Determinante (`RN-01`):** Si una búsqueda por vehículo arroja repuestos con distinta especificación técnica (diámetro de disco, motorización, con/sin ABS), la interfaz debe destacar visualmente `determinantVariableName` y `determinantVariableValue` antes de permitir agregar el ítem a una cotización o venta.
2. **Privacidad de Portal Público (`RN-19`):** En las vistas de **Web Cliente**, queda estrictamente prohibido renderizar costos de compra, márgenes de ganancia, ubicaciones físicas de almacén (pasillo/estante) o cantidades exactas reservadas; solo se muestra el estado de disponibilidad autorizado (`DISPONIBLE`, `POCAS_UNIDADES`, `AGOTADO`) y el precio de venta en USD con su conversión en VES según la tasa BCV vigente. Esta información interna es exclusiva de **Backoffice**.
3. **Eficiencia y Continuidad en Backoffice (`RNF-04`, `RNF-05`):** El flujo de registro de venta de mostrador debe completarse en **5 pasos o menos**, indicar claramente el estado de conexión/antigüedad del catálogo local en modo offline y permitir compartir cotizaciones en PDF vía WhatsApp (`wa.me`) con confirmación manual del operador.
4. **Montos como Texto (`Decimal`):** Al consumir o simular respuestas de `/graphql`, tratar los precios y tasas como `string` o convertirlos de forma controlada al formatear (`$XX.XX` / `Bs. XX,XX`), evitando aritmética flotante sin redondeo.
5. **Diseño Adaptable (`RNF-05`):** Toda pantalla (tanto de Web Cliente como de Backoffice) debe renderizar sin desbordamiento horizontal desde `360px` de ancho.
6. **Pruebas:** Todo componente con lógica de negocio o validación debe contar con pruebas unitarias en **Vitest** (`*.test.tsx`) y flujos críticos cubiertos en **Playwright** apuntando únicamente al entorno `dev`.

## Reglas de Arquitectura UI (`promo70-web` y `promo70-backoffice`)
- Antes de crear o modificar cualquier pantalla, ruta o componente, lee `docs/architecture/ui-architecture.md`.
- Ubica las vistas públicas/B2B (`WEB-01` a `WEB-09`) en `src/web`, las administrativas (`BO-01` a `BO-12`) en `src/backoffice` y los componentes compartidos en `src/common`.
- Cumple estrictamente las reglas: ocultar costos y ubicaciones físicas al público (`RN-19`), distinguir pagos reportados vs verificados (`RN-07`), etiquetar sugerencias de IA (`RN-18`), mostrar precios duales USD/VES con tasa BCV y usar `UUIDv7` para idempotencia.