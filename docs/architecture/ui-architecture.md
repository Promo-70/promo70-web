# Manual de Arquitectura de Vistas e Interfaces (Web y Backoffice) v1.0

- **Proyecto:** Ecosistema Inteligente de Gestión de Repuestos Automotrices (Promo70)
- **Repositorios cubiertos:** `promo70-web` (Plataforma Web Pública y Portal B2B) y `promo70-backoffice` (Entorno Administrativo y Operativo)
- **Alcance:** Especificación funcional y estructural de interfaces, control de acceso (RBAC), esquemas de formularios (Zod/React Hook Form), flujos operativos, bimonetariedad (`USD`/`VES`), reglas de negocio (`RN-xx`) e interacciones con IA. *(Excluye la aplicación móvil `promo70-mobile`)*.

---

## 1. Índice Maestro de Pantallas

Este inventario consolida todas las vistas requeridas para cubrir los casos de uso (`CU-xx`), requisitos funcionales (`RF-xx`) y reglas de negocio (`RN-xx`) del entorno Web y Backoffice.

### 1.1 Bloque A: Plataforma Web (`promo70-web`) — Clientes, Talleres y Flotas

| Código | Nombre de Pantalla | Ruta Sugerida | Actores Autorizados | Trazabilidad (`CU` / `RF` / `RN`) |
| :--- | :--- | :--- | :--- | :--- |
| `WEB-01` | Inicio y Buscador Inteligente | `/` | Visitante, Cliente, Taller/Flota | `CU-01`, `CU-02`, `RF-01`..`RF-05`, `RN-01`, `RNF-04` |
| `WEB-02` | Resultados de Búsqueda y Comparador de Equivalencias | `/buscar` | Visitante, Cliente, Taller/Flota | `CU-01`, `CU-02`, `CU-03`, `RF-03`..`RF-08`, `RN-01`, `RN-02`, `RN-19` |
| `WEB-03` | Ficha Técnica de Repuesto | `/repuesto/:slug` | Visitante, Cliente, Taller/Flota | `CU-03`, `RF-04`, `RF-06`..`RF-08`, `RN-01`, `RN-02`, `RN-19` |
| `WEB-04` | Asistente IA de Diagnóstico y Cotización Multimodal | `/asistente` *(y Drawer global)* | Visitante, Cliente, Taller/Flota | `CU-02`, `CU-07`, `CU-36`, `RF-05`, `RF-13`, `RN-01`, `RN-18` |
| `WEB-05` | Registro, Inicio de Sesión y Perfil de Cuenta / Vehículos | `/auth/*`, `/cuenta` | Visitante, Cliente, Taller/Flota | `CU-04`, `CU-05`, `CU-06`, `RF-09`..`RF-12` |
| `WEB-06` | Carrito Bimonetario y Checkout (Reserva / Pedido) | `/checkout` | Cliente, Taller/Flota | `CU-08`, `CU-09`, `CU-10`, `RF-14`..`RF-17`, `RN-03`..`RN-07` |
| `WEB-07` | Mis Pedidos, Reservas y Reporte de Pago | `/cuenta/pedidos` | Cliente, Taller/Flota | `CU-10`, `CU-11`, `CU-12`, `RF-17`..`RF-21`, `RN-04`, `RN-06`, `RN-07` |
| `WEB-08` | Portal B2B: Cotizaciones, Listas Masivas y Crédito | `/b2b` | Taller / Flota aprobado | `CU-07`, `CU-12`, `CU-20`, `RF-13`, `RF-31`, `RN-08` |
| `WEB-09` | Garantías, Devoluciones y Postventa | `/cuenta/garantias` | Cliente, Taller/Flota | `CU-13`, `CU-14`, `RF-22`..`RF-25`, `RN-14` |

### 1.2 Bloque B: Backoffice Administrativo (`promo70-backoffice`) — Operación Interna

| Código | Nombre de Pantalla | Ruta Sugerida | Actores Autorizados | Trazabilidad (`CU` / `RF` / `RN`) |
| :--- | :--- | :--- | :--- | :--- |
| `BO-01` | Login Administrativo y Dashboard Ejecutivo / Operativo | `/admin`, `/admin/login` | Todos los roles internos | `CU-33`, `CU-34`, `RF-50`..`RF-53`, `RNF-04` |
| `BO-02` | Gestión de Catálogo Maestro, Kits y Equivalencias | `/admin/catalogo` | Gestor Catálogo, Admin Sistema | `CU-24`, `CU-25`, `CU-26`, `RF-37`..`RF-41`, `RN-01`, `RN-02` |
| `BO-03` | Mostrador / POS Web (Cotización y Venta Asistida) | `/admin/ventas/pos` | Vendedor Mostrador/Remoto, Cajero | `CU-15`, `CU-16`, `CU-17`, `RF-26`..`RF-29`, `RN-03`..`RN-06` |
| `BO-04` | Bandeja de Pedidos Web, Reservas y Despacho | `/admin/ventas/pedidos` | Vendedor, Almacenista | `CU-10`, `CU-18`, `CU-19`, `RF-17`, `RF-30`, `RN-04`, `RN-05` |
| `BO-05` | Caja, Conciliación de Pagos y Tasas de Cambio (BCV) | `/admin/finanzas/caja` | Cajero, Supervisor Finanzas | `CU-11`, `CU-17`, `CU-31`, `RF-19`, `RF-47`, `RN-06`, `RN-07` |
| `BO-06` | Facturación Fiscal y Notas de Crédito/Débito | `/admin/finanzas/facturacion` | Cajero, Supervisor Finanzas | `CU-17`, `CU-22`, `RF-29`, `RF-34`, `RN-09`, `RN-10` |
| `BO-07` | Cuentas por Cobrar, Crédito B2B y Cobranzas | `/admin/finanzas/cxc` | Supervisor Finanzas, Gerencia | `CU-20`, `CU-21`, `RF-31`..`RF-33`, `RN-08` |
| `BO-08` | Inventario Multi-Ubicación, Kardex y Conteo Cíclico | `/admin/inventario` | Almacenista, Supervisor Inventario | `CU-27`, `CU-28`, `RF-42`..`RF-44`, `RN-11`, `RN-12` |
| `BO-09` | Recepción de Mercancía, Ajustes y Transferencias | `/admin/inventario/movimientos` | Almacenista, Supervisor Inventario | `CU-27`, `CU-29`, `RF-42`, `RF-45`, `RN-11`, `RN-12` |
| `BO-10` | Compras, Proveedores, Costos y Reposición Sugerida (IA) | `/admin/compras` | Comprador, Gerencia | `CU-30`, `CU-32`, `CU-37`, `RF-46`, `RF-48`, `RN-13`, `RN-18` |
| `BO-11` | Gestión de Garantías, RMA y Devoluciones | `/admin/postventa/garantias` | Vendedor, Supervisor Inv., Finanzas | `CU-14`, `CU-23`, `RF-24`, `RF-35`, `RN-14`, `RN-15` |
| `BO-12` | Gobernanza IA, Auditoría (`AuditLog`), Usuarios y Config. | `/admin/sistema` | Admin Sistema, Auditor | `CU-35`, `CU-36`, `CU-38`, `RF-54`..`RF-62`, `RN-16`..`RN-20` |

---

## 2. Especificación Detallada — Bloque A: Plataforma Web (`promo70-web`)

### `WEB-01`: Inicio y Buscador Inteligente
- **Ruta:** `/`
- **Actores y Permisos:** Visitante público (acceso abierto de lectura), Cliente registrado, Taller/Flota. Oculta costos internos, márgenes y ubicaciones físicas de almacén (`RN-19`).
- **Trazabilidad:** `CU-01`, `CU-02`, `RF-01`, `RF-02`, `RF-03`, `RF-05`, `RN-01`, `RNF-04`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Barra superior bimonetaria con la tasa BCV oficial vigente, fecha/hora de actualización, selector de visualización de moneda (`USD`, `VES` o `Dual USD/VES`) y badge de frescura de datos (`En vivo` vs `Caché local — actualizado hace X min`, `RNF-04`).
  - Widget **"Mi Garaje Rápido"** (visible si el usuario está autenticado): muestra el vehículo predeterminado activo (ej. *Toyota Corolla 2012 1.8L Automático*) con opción de cambiar o limpiar filtro.
  - Accesos directos por sistemas del vehículo: *Motor*, *Frenos*, *Suspensión y Dirección*, *Sistema Eléctrico*, *Filtros y Lubricantes*, *Kits de Mantenimiento*.
- **Campos Editables y Acciones:**
  - **Omnibox de Búsqueda Inteligente:** campo de texto libre (soporta nombre común, término regional venezolano, código OEM, código de fabricante o descripción de falla), botón de carga de imagen/foto de repuesto o etiqueta (`CU-02`) y botón de captura de voz.
  - **Selector Estructurado de Vehículo en Cascada:** `Marca` -> `Modelo` -> `Año` -> `Motor / Cilindrada` -> `Transmisión / Versión` (ej. *Sincrónico vs Automático*, *4x2 vs 4x4*).
- **Flujo Esperado y Estados Límite:**
  - **Camino feliz:** Al enviar consulta o completar vehículo, ejecuta búsqueda semántica + estructurada y redirige a `WEB-02`.
  - **Variable técnica determinante (`RN-01`):** Si el vehículo seleccionado tiene variantes mecánicas críticas para la pieza buscada, despliega alerta destacando el atributo físico que debe confirmarse antes de garantizar compatibilidad.
  - **Degradación / Offline (`RNF-04`):** Si la API no responde, consulta catálogo cacheado en `IndexedDB`, muestra banner de precios referenciales y deshabilita reservas en firme.

### `WEB-02`: Resultados de Búsqueda y Comparador de Equivalencias
- **Ruta:** `/buscar?q=...&vehiculo=...`
- **Actores y Permisos:** Visitante, Cliente, Taller/Flota. Restricción estricta `RN-19` (solo disponibilidad agregada, nunca ubicaciones internas ni costos).
- **Trazabilidad:** `CU-01`, `CU-02`, `CU-03`, `RF-03`..`RF-08`, `RN-01`, `RN-02`, `RN-19`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Banner de interpretación semántica de IA (cuando la búsqueda fue lenguaje natural o imagen): muestra los parámetros extraídos con etiqueta `Interpretado por IA` y botón para editar filtros.
  - Tarjetas de producto con: foto principal, nombre estandarizado, `SKU`, código `OEM`, código de fabricante, badge de compatibilidad (`Exacta para tu vehículo`, `Requiere validar variable técnica` según `RN-01`, o `Equivalente directo`), etiqueta de gama (`Original OEM`, `Aftermarket Premium`, `Económico`), precio unitario dual (`USD` y `VES` a tasa BCV) y estado agregado de stock (`Disponible`, `Pocas unidades`, `Agotado`, `Bajo pedido`).
- **Campos Editables y Acciones:**
  - Panel lateral de filtros: Marca de repuesto, Gama/Calidad, Rango de precio en `USD`, Disponibilidad (`Solo en stock`) y switch `Solo compatibilidad exacta verificada`.
  - Checkbox `Comparar` (permite seleccionar hasta 4 ítems para abrir drawer comparativo lado a lado de OEM vs Aftermarket: marca, garantía, dimensiones críticas y precio `USD`/`VES`).
  - Selector de cantidad y botón `Agregar al carrito` (o `Agregar a lista B2B` para talleres).
- **Flujo Esperado y Estados Límite:**
  - **Cero resultados / Abstención (`ABSTAIN`):** Si no existen coincidencias confiables, nunca sugiere piezas incompatibles; muestra botón directo `Solicitar búsqueda asistida a un asesor` (envía solicitud a `BO-03`) o abrir `WEB-04`.

### `WEB-03`: Ficha Técnica de Repuesto
- **Ruta:** `/repuesto/:slug`
- **Actores y Permisos:** Visitante, Cliente, Taller/Flota (`RN-19`).
- **Trazabilidad:** `CU-03`, `RF-04`, `RF-06`..`RF-08`, `RN-01`, `RN-02`, `RN-19`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Galería de imágenes de alta resolución (pieza, conectores, medidas, empaque).
  - Ficha de atributos técnicos (dimensiones, número de pines, diámetro, lado de montaje: *Piloto/Izquierdo* vs *Copiloto/Derecho*).
  - Alerta destacada de variable técnica determinante (`RN-01`) cuando aplica.
  - Tabla filtrable de aplicaciones vehiculares (`Marca`, `Modelo`, `Rango de años`, `Motor`).
  - Pestaña **Equivalencias y Reemplazos:** listado de otras marcas en inventario que comparten código OEM con comparativa de precio y garantía.
  - Bloque de **Kits relacionados (`CU-25`):** muestra si la pieza forma parte de un kit de mantenimiento con ahorro frente a compra individual.
  - Condiciones explícitas de garantía y devolución del rubro (`RN-14`).
- **Campos Editables y Acciones:**
  - Comprobador puntual de compatibilidad contra vehículos guardados en *Mi Garaje*.
  - Control numérico de cantidad (topado al máximo disponible).
  - Botones: `Agregar al carrito`, `Añadir a cotización B2B`, `Consultar esta pieza con IA` (abre `WEB-04` con el SKU precargado).
- **Flujo Esperado y Estados Límite:**
  - **Ítem agotado:** Deshabilita compra y ofrece botón `Avisarme cuando vuelva a entrar` (registra señal de demanda insatisfecha visible en `BO-10`).

### `WEB-04`: Asistente IA de Diagnóstico y Cotización Multimodal
- **Ruta:** `/asistente` *(también disponible como panel deslizable global)*
- **Actores y Permisos:** Visitante, Cliente, Taller/Flota.
- **Trazabilidad:** `CU-02`, `CU-07`, `CU-36`, `RF-05`, `RF-13`, `RN-01`, `RN-18`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Hilo conversacional con separación visual explícita (`RN-18`): cada recomendación muestra badge `Sugerencia IA` con nivel de confianza y tarjetas de repuestos reales del inventario (`SKU`, compatibilidad, precio `USD`/`VES` y stock).
  - Panel lateral **Lista de Piezas de la Sesión:** distingue entre piezas `Sugeridas por IA` y piezas `Confirmadas por el usuario`, con subtotal acumulado en `USD` y `VES`.
- **Campos Editables y Acciones:**
  - Entrada multimodal: texto libre, carga de imágenes/PDF (fotos de pieza averiada, placa VIN, presupuesto manuscrito o lista de taller) y grabación de nota de voz.
  - Botones por tarjeta sugerida: `Confirmar pieza`, `Ver alternativas`, `Enviar lista al carrito` o `Descargar cotización preliminar`.
  - Botón `Transferir conversación a un asesor humano`: escala el historial y archivos adjuntos a la bandeja de ventas asistidas en `BO-03`.
- **Flujo Esperado y Estados Límite:**
  - **Protocolo `CLARIFY`:** Ante ambigüedad (ej. falta año, motor o versión del vehículo), la IA formula una pregunta puntual de desambiguación antes de listar SKUs.
  - **Protocolo `ABSTAIN`:** Si la pieza no existe en catálogo o requiere diagnóstico mecánico presencial, se abstiene de afirmar compatibilidad y ofrece derivación humana.

### `WEB-05`: Registro, Inicio de Sesión y Perfil de Cuenta / Vehículos
- **Ruta:** `/auth/login`, `/auth/registro`, `/cuenta`
- **Actores y Permisos:** Visitante (acceso a auth), Cliente particular, Taller/Flota.
- **Trazabilidad:** `CU-04`, `CU-05`, `CU-06`, `RF-09`..`RF-12`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Información fiscal y de contacto del perfil (`C.I.`/`RIF`, nombre/razón social, correo, teléfono).
  - Si es cuenta Taller/Flota: estado de solicitud B2B (`En revisión`, `Aprobado`, `Suspendido`), línea de crédito aprobada, saldo disponible y plazo en días.
  - Tarjetas de *Mi Garaje* con acceso al historial de compras asociadas a cada vehículo.
- **Campos Editables y Acciones:**
  - **Formulario de registro/edición (validado con Zod):** tipo de persona (`Natural` vs `Jurídica / Taller`), selector de prefijo (`V`, `E`, `J`, `G`) + número de documento, nombre/razón social, correo electrónico, teléfono WhatsApp y contraseña.
  - **Sección opcional Solicitar perfil Taller / Flota B2B:** nombre comercial, dirección operativa y carga opcional de RIF digitalizado.
  - **CRUD de Vehículos (*Mi Garaje*):** alias, marca, modelo, año, motor, transmisión, placa (opcional) y últimos 8 dígitos del serial VIN (opcional).
  - **CRUD de Direcciones de entrega:** estado, municipio, parroquia, dirección exacta y punto de referencia.
- **Flujo Esperado y Estados Límite:**
  - **Alta progresiva B2B:** Al registrarse como taller, el usuario puede operar de inmediato como cliente de contado mientras Finanzas (`BO-07`) aprueba sus condiciones de crédito y tarifa preferencial.

### `WEB-06`: Carrito Bimonetario y Checkout (Reserva / Pedido)
- **Ruta:** `/checkout`
- **Actores y Permisos:** Cliente autenticado, Taller/Flota autenticado.
- **Trazabilidad:** `CU-08`, `CU-09`, `CU-10`, `RF-14`..`RF-17`, `RN-03`..`RN-07`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Detalle de líneas del carrito, base imponible, IVA y **Total Dual (`USD` y `VES` exactos)** con sello de la tasa BCV aplicada y ventana de validez.
  - Temporizador visible de reserva temporal de inventario (`RN-04`): indica el tiempo restante para completar la orden y el plazo máximo posterior para reportar el pago antes de la liberación automática del stock.
- **Campos Editables y Acciones:**
  - **Paso 1 — Entrega:** selección entre `Retiro en Tienda`, `Delivery Local` o `Envío Nacional (Zoom / MRW / Tealca)`, dirección de destino y notas de entrega.
  - **Paso 2 — Facturación:** confirmación de datos fiscales del titular o registro de RIF alternativo de facturación.
  - **Paso 3 — Método de Pago (`RN-06`):** `Pago Móvil (Bs.)`, `Transferencia Bancaria Nacional (Bs.)`, `Zelle / Transferencia USD`, `Efectivo Divisas en Tienda` (solo pickup), `Pago Mixto` (combinación de dos instrumentos) o `Crédito Corporativo B2B` (habilitado solo si posee cupo disponible sin mora).
  - Botón `Confirmar Pedido y Reservar Stock` (envía clave de idempotencia `UUIDv7`).
- **Flujo Esperado y Estados Límite:**
  - **Concurrencia de inventario (`RN-03`):** Si otro canal agota el stock mientras el usuario completa el checkout, el sistema detiene la confirmación, señala el ítem afectado y ofrece ajustar cantidad o reemplazar por equivalente disponible.
  - **Bifurcación post-confirmación:** Pedidos con Crédito B2B pasan directo a `Aprobado para Preparación` (`BO-04`); pedidos prepago pasan a `Reservado — Pendiente por Reportar Pago` y redirigen a `WEB-07`.

### `WEB-07`: Mis Pedidos, Reservas y Reporte de Pago
- **Ruta:** `/cuenta/pedidos` y `/cuenta/pedidos/:id`
- **Actores y Permisos:** Cliente, Taller/Flota (solo visualiza sus propios pedidos).
- **Trazabilidad:** `CU-10`, `CU-11`, `CU-12`, `RF-17`..`RF-21`, `RN-04`, `RN-06`, `RN-07`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Listado y detalle de pedidos con barra de progreso de estados:
    1. `Reservado (Pendiente por reportar pago)` — con cuenta regresiva activa (`RN-04`).
    2. `Pago Reportado (En verificación por Finanzas)` — indica explícitamente que el abono está reportado por el cliente y pendiente de conciliación bancaria (`RN-07`).
    3. `Pago Verificado / En Preparación`.
    4. `Listo para Retiro / Despachado` (muestra número de guía de encomienda).
    5. `Entregado` / `Cancelado` / `Reserva Expirada`.
  - Datos bancarios receptores de la empresa según método seleccionado con botones de copiado rápido.
  - Botón de descarga de Factura Fiscal / Nota de Entrega PDF una vez emitida en `BO-06`.
- **Campos Editables y Acciones:**
  - **Formulario de Reporte de Pago (admite múltiples abonos para pago mixto):** método de pago, banco emisor, titular de cuenta origen, número de referencia bancaria, fecha/hora del pago, monto pagado y carga de comprobante (imagen o PDF).
  - Botón `Cancelar pedido` (habilitado antes del inicio de despacho; libera stock reservado).
- **Flujo Esperado y Estados Límite:**
  - **Pago observado/rechazado (`BO-05`):** Si Finanzas rechaza un reporte (referencia duplicada, monto incompleto o no recibido), el estado cambia a `Pago Observado`, muestra el motivo del cajero y permite cargar un nuevo soporte o pago complementario antes del vencimiento de la reserva.

### `WEB-08`: Portal B2B — Cotizaciones, Listas Masivas y Crédito
- **Ruta:** `/b2b`
- **Actores y Permisos:** Taller / Flota con perfil B2B aprobado.
- **Trazabilidad:** `CU-07`, `CU-12`, `CU-20`, `RF-13`, `RF-31`, `RN-08`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Tarjetas de estado de cuenta B2B: límite de crédito asignado, saldo deudor actual, cupo disponible, facturas vigentes por vencer y facturas vencidas (en `USD`).
  - Tabla de cotizaciones formales emitidas (código, referencia de orden de taller/vehículo, fecha, validez de tasa/precios, total `USD`/`VES` y estado).
- **Campos Editables y Acciones:**
  - **Importador Inteligente de Listas de Taller (`CU-07`):** permite pegar texto plano (ej. lista copiada de WhatsApp) o subir archivo `.xlsx`, `.csv` o foto de orden de trabajo; la IA mapea cada renglón a SKUs del catálogo para que el taller valide, ajuste cantidades y genere cotización o pedido en lote.
  - Acciones por cotización: `Descargar PDF formal`, `Clonar cotización`, `Convertir a Pedido (Reservar Stock)`.
- **Flujo Esperado y Estados Límite:**
  - **Bloqueo por mora (`RN-08`):** Si el taller posee facturas vencidas fuera del período de gracia, muestra alerta de regularización y restringe el checkout a modalidad de contado hasta registrar el pago correspondiente.

### `WEB-09`: Garantías, Devoluciones y Postventa
- **Ruta:** `/cuenta/garantias`
- **Actores y Permisos:** Cliente, Taller/Flota.
- **Trazabilidad:** `CU-13`, `CU-14`, `RF-22`..`RF-25`, `RN-14`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Listado de compras recientes elegibles con indicador de vigencia de garantía/devolución por ítem (`RN-14`).
  - Historial de casos RMA con estado actualizado (`Solicitado`, `En evaluación técnica`, `Aprobado — Reposición`, `Aprobado — Nota de Crédito`, `Rechazado` con justificación técnica).
- **Campos Editables y Acciones:**
  - **Formulario de apertura de caso RMA:** selección de pedido e ítem, tipo de solicitud (`Devolución por incompatibilidad / empaque sellado` vs `Reclamo de garantía por falla`), descripción técnica del síntoma, fecha/kilometraje de instalación y carga obligatoria de fotos o video de evidencia.
- **Flujo Esperado y Estados Límite:**
  - **Exclusiones de política (`RN-14`):** Si el ítem pertenece a categorías no retornables por error de compra (ej. componentes eléctricos/electrónicos o piezas instaladas), bloquea la causal de devolución simple y permite únicamente trámite de garantía por defecto de fábrica sujeto a peritaje en `BO-11`.

---

## 3. Especificación Detallada — Bloque B: Backoffice Administrativo (`promo70-backoffice`)

### `BO-01`: Login Administrativo y Dashboard Ejecutivo / Operativo
- **Ruta:** `/admin/login` y `/admin`
- **Actores y Permisos:** Todos los roles internos autenticados. Los widgets y métricas visibles se filtran estrictamente según permisos RBAC (ej. Gerencia y Finanzas ven márgenes y flujo de caja; Almacén ve cola de picking y alertas de quiebre de stock).
- **Trazabilidad:** `CU-33`, `CU-34`, `RF-50`..`RF-53`, `RNF-04`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Cabecera operativa global: Tasa BCV vigente (con alerta si lleva más de 24h sin actualizar), indicador de estado de conexión (`Online` / `Modo Contingencia Local`, `RNF-04`) y accesos rápidos a colas críticas.
  - KPIs ejecutivos (según rol): Ventas del día/mes (`USD` y `VES`), margen bruto promedio, pagos pendientes por conciliar, reservas web próximas a expirar, pedidos listos para despacho y alertas de stock crítico.
  - Gráficos de tendencia: ventas por canal (`Web B2C`, `Portal B2B`, `Mostrador POS`) y rotación por categoría.
- **Campos Editables y Acciones:**
  - Formulario de inicio de sesión administrativo (usuario/correo, contraseña y soporte 2FA).
  - Filtros globales del dashboard: rango de fechas, sucursal/almacén y moneda base de análisis.
- **Flujo Esperado y Estados Límite:**
  - **Sesión expirada o acceso no autorizado:** Redirige a `/admin/login` o muestra pantalla de acceso denegado registrando el intento en `AuditLog`.

### `BO-02`: Gestión de Catálogo Maestro, Kits y Equivalencias
- **Ruta:** `/admin/catalogo`
- **Actores y Permisos:** Gestor de Catálogo, Administrador del Sistema (edición completa); Vendedores y Compradores (solo lectura).
- **Trazabilidad:** `CU-24`, `CU-25`, `CU-26`, `RF-37`..`RF-41`, `RN-01`, `RN-02`, `RN-16`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Tabla maestra de productos con `SKU` interno, descripción estandarizada, marca, gama (`OEM`, `Aftermarket`, `Genérico`), código `OEM` principal, costo promedio ponderado (`USD`), margen configurado, precio de venta (`USD`/`VES`) y estado (`Activo`, `Inactivo`).
  - Matriz de aplicaciones vehiculares y grafo de equivalencias cruzadas (`RN-02`).
- **Campos Editables y Acciones:**
  - **Editor de Producto (Drawer/Modal):** datos maestros, atributos técnicos, galería de fotos, política de garantía, costo, porcentaje de margen / precio fijo `USD`, y configuración de **Variable Técnica Determinante (`RN-01`)** (flag booleano + descripción de la variable que el cliente/vendedor debe verificar).
  - **Gestor de Equivalencias (`RN-02`):** vincular/desvincular códigos OEM y SKUs intercambiables indicando si el reemplazo es `Directo` o `Condicionado`.
  - **Constructor de Kits (`CU-25`):** agrupar múltiples SKUs componentes en un SKU tipo Kit con regla de precio/descuento y descuento automático de componentes al venderse.
  - Importación/exportación masiva vía plantilla CSV/Excel con previsualización de errores antes de confirmar.
- **Flujo Esperado y Estados Límite:**
  - **Cambio sensible de precio o costo:** Cualquier modificación manual de precio base o desactivación de SKU queda trazada en `AuditLog` (usuario, valor anterior, valor nuevo y motivo).

### `BO-03`: Mostrador / POS Web (Cotización y Venta Asistida)
- **Ruta:** `/admin/ventas/pos`
- **Actores y Permisos:** Vendedor de Mostrador, Vendedor Remoto (WhatsApp/Teléfono), Cajero.
- **Trazabilidad:** `CU-15`, `CU-16`, `CU-17`, `RF-26`..`RF-29`, `RN-01`..`RN-06`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Buscador ultrarrápido por `SKU`, código `OEM`, vehículo o asistencia IA en línea.
  - Vista interna enriquecida por producto: precio `USD`/`VES`, stock disponible por almacén/pasillo (visible internamente para agilizar despacho), alertas de variable técnica determinante (`RN-01`) y botón rápido de equivalencias disponibles (`RN-02`).
  - Bandeja de chats escalados desde `WEB-04` (Asistente IA) con el contexto y piezas sugeridas precargadas.
- **Campos Editables y Acciones:**
  - Selector/creación rápida de cliente (`Natural` o `Jurídico/Taller`).
  - Tabla editable de ítems de la cotización/venta: cantidad, descuento autorizado (topado por RBAC; descuentos superiores solicitan PIN/aprobación de Supervisor) y moneda de visualización.
  - Botones de acción: `Guardar como Cotización (PDF / WhatsApp)`, `Reservar Stock por Tiempo Limitado (Venta Remota)` o `Enviar a Caja / Cobrar Directo` (con clave de idempotencia `UUIDv7`).
- **Flujo Esperado y Estados Límite:**
  - **Modo Contingencia Offline (`RNF-04`):** Si se cae internet en tienda, el POS permite seguir cotizando y registrando ventas en cola local sincronizable (`IndexedDB`) usando la última tasa BCV cacheada, marcando las operaciones como `Pendiente de sincronización y validación fiscal`.

### `BO-04`: Bandeja de Pedidos Web, Reservas y Despacho
- **Ruta:** `/admin/ventas/pedidos`
- **Actores y Permisos:** Vendedor Remoto, Almacenista, Supervisor de Inventario.
- **Trazabilidad:** `CU-10`, `CU-18`, `CU-19`, `RF-17`, `RF-30`, `RN-04`, `RN-05`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Tablero Kanban / Lista filtrable por estado operativo: `Reservado (Esperando Pago)`, `Pago en Verificación`, `Listo para Picking (Pago Verificado / Crédito B2B)`, `En Preparación`, `Listo para Retiro / En Ruta`, `Entregado`, `Expirado`.
  - Hoja de Picking interna: muestra ubicación física exacta (`Almacén`, `Pasillo`, `Estante`, `Nivel`) para recolección rápida.
  - Indicador de tiempo restante de reserva (`RN-04`).
- **Campos Editables y Acciones:**
  - Extensión manual excepcional de tiempo de reserva (solo Supervisor, con justificación auditada).
  - Confirmación de picking ítem por ítem (validación de SKU y cantidad física).
  - Registro de datos de despacho: empresa de encomienda, número de guía, foto de paquete embalado y confirmación de entrega.
- **Flujo Esperado y Estados Límite:**
  - **Expiración automática de reserva (`RN-04`):** Cuando vence el plazo sin pago reportado/verificado, el job programado libera el stock reservado y mueve el pedido a `Reserva Expirada` sin intervención manual.

### `BO-05`: Caja, Conciliación de Pagos y Tasas de Cambio (BCV)
- **Ruta:** `/admin/finanzas/caja`
- **Actores y Permisos:** Cajero, Supervisor de Finanzas.
- **Trazabilidad:** `CU-11`, `CU-17`, `CU-31`, `RF-19`, `RF-47`, `RN-06`, `RN-07`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - **Cola de Pagos Reportados por Verificar (`RN-07`):** muestra pedido asociado, cliente, monto esperado (`USD` y `Bs.`), monto reportado, referencia bancaria, banco, captura del comprobante (visor con zoom) y alerta automática si la referencia ya fue usada previamente.
  - **Panel de Tasa de Cambio BCV:** tasa actual activa, historial de tasas aplicadas y fuente de sincronización.
  - Arqueo de caja en tiempo real desglosado por instrumento (`Efectivo USD`, `Efectivo Bs.`, `Punto de Venta`, `Pago Móvil`, `Transferencias Bs.`, `Zelle`).
- **Campos Editables y Acciones:**
  - Acciones por pago reportado: `Aprobar y Conciliar Pago` (cambia el estado del pedido a `Pago Verificado` y dispara la cola de preparación en `BO-04`) o `Rechazar / Observar Pago` (con selector de motivo: *Referencia no localizada*, *Monto incompleto*, *Comprobante ilegible*).
  - Registro de cobro presencial en mostrador (soporta pago mixto en múltiples monedas e instrumentos con cálculo automático de vuelto/diferencial).
  - Actualización/confirmación manual de tasa BCV de respaldo (auditada en `AuditLog`).
- **Flujo Esperado y Estados Límite:**
  - **Regla `RN-07` estricta:** Ningún pedido prepago puede pasar a despacho ni emitir factura fiscal definitiva hasta que un cajero concilie el pago en esta vista.

### `BO-06`: Facturación Fiscal y Notas de Crédito/Débito
- **Ruta:** `/admin/finanzas/facturacion`
- **Actores y Permisos:** Cajero, Supervisor de Finanzas.
- **Trazabilidad:** `CU-17`, `CU-22`, `RF-29`, `RF-34`, `RN-09`, `RN-10`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Cola de pedidos conciliados o ventas POS listas para facturar, con vista previa del documento fiscal (correlativo, datos del cliente, base imponible, alícuota IVA, IGTF si aplica a pagos en divisas/efectivo, y total en `Bs.` y referencia en `USD`).
  - Historial de facturas emitidas, anuladas y notas de crédito/débito asociadas.
- **Campos Editables y Acciones:**
  - Botón `Emitir Factura Fiscal` (genera correlativo inmutable, dispara descarga de inventario definitiva y genera PDF oficial).
  - **Formulario Emitir Nota de Crédito / Débito:** vinculada obligatoriamente a una factura existente (por devolución RMA aprobada en `BO-11` o ajuste de diferencial cambiario/precio).
  - Botón `Anular Factura` (solo mismo día/período permitido, con motivo obligatorio y aprobación de Supervisor).
- **Flujo Esperado y Estados Límite:**
  - **Inmutabilidad fiscal (`RN-09`):** Una vez emitida una factura, sus líneas y montos no son editables; cualquier corrección posterior exige emitir Nota de Crédito o Débito vinculada.

### `BO-07`: Cuentas por Cobrar, Crédito B2B y Cobranzas
- **Ruta:** `/admin/finanzas/cxc`
- **Actores y Permisos:** Supervisor de Finanzas, Gerencia.
- **Trazabilidad:** `CU-20`, `CU-21`, `RF-31`..`RF-33`, `RN-08`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - **Bandeja de Solicitudes B2B Pendientes:** talleres registrados desde `WEB-05` esperando evaluación y asignación de línea de crédito.
  - **Cartera de Clientes B2B:** tabla con límite de crédito, saldo consumido, cupo disponible, antigüedad de saldos (`Corriente`, `1–15 días vencido`, `16–30 días`, `+30 días`) y estado de bloqueo automático por mora (`RN-08`).
- **Campos Editables y Acciones:**
  - **Configurador de Condiciones B2B por Taller:** aprobar/rechazar solicitud, definir límite de crédito en `USD`, días de plazo (ej. 7, 15, 30 días), lista de precios aplicable y días de gracia antes de bloqueo automático.
  - **Registro de Abono a Cuenta por Cobrar:** aplicar pago recibido a una o varias facturas pendientes (conciliado con `BO-05`), recalculando cupo disponible y levantando automáticamente el bloqueo por mora si el saldo vencido queda en cero.
- **Flujo Esperado y Estados Límite:**
  - **Desbloqueo excepcional:** Permite desbloqueo temporal por 24h autorizado únicamente por Gerencia/Supervisor Finanzas con registro obligatorio en `AuditLog`.

### `BO-08`: Inventario Multi-Ubicación, Kardex y Conteo Cíclico
- **Ruta:** `/admin/inventario`
- **Actores y Permisos:** Almacenista, Supervisor de Inventario, Auditor.
- **Trazabilidad:** `CU-27`, `CU-28`, `RF-42`..`RF-44`, `RN-11`, `RN-12`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - **Consulta de Existencias por SKU y Ubicación:** desglose exacto de `Stock Físico Total`, `Stock Reservado (Pedidos activos)`, `Stock Comprometido (Garantías)` y `Stock Disponible Neto` por almacén y ubicación física (`Pasillo`/`Estante`/`Nivel`).
  - **Kardex Detallado Inmutable:** historial cronológico de cada movimiento del SKU (`Compras`, `Ventas`, `Reservas`, `Liberaciones`, `Ajustes`, `Transferencias`, `Devoluciones`) con usuario, documento origen y saldo resultante.
- **Campos Editables y Acciones:**
  - **Módulo de Conteo Cíclico (Auditoría Física):** generación de listas de conteo por pasillo o categoría (modo ciego opcional para evitar sesgo del operario), ingreso de cantidad física contada y cálculo automático de diferencias contra sistema.
  - Botón `Aprobar Ajuste de Inventario por Conteo` (solo Supervisor de Inventario; exige justificación cuando la diferencia supera el umbral parametrizado).
- **Flujo Esperado y Estados Límite:**
  - **Integridad de stock (`RN-11`):** El sistema impide realizar movimientos de salida que dejen el stock físico en negativo.

### `BO-09`: Recepción de Mercancía, Ajustes y Transferencias
- **Ruta:** `/admin/inventario/movimientos`
- **Actores y Permisos:** Almacenista, Supervisor de Inventario.
- **Trazabilidad:** `CU-27`, `CU-29`, `RF-42`, `RF-45`, `RN-11`, `RN-12`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Órdenes de compra pendientes por recibir provenientes de `BO-10`.
  - Historial de transferencias entre almacenes y notas de ajuste manual (mermas, daños en almacén, muestras).
- **Campos Editables y Acciones:**
  - **Acta de Recepción de Compra:** selección de orden de compra, ingreso de número de factura/guía del proveedor, verificación de cantidades recibidas vs ordenadas, asignación de ubicación física de almacenaje y registro de incidencias (faltantes o piezas dañadas en transporte).
  - **Formulario de Transferencia Interna:** almacén/ubicación origen, almacén/ubicación destino, SKUs, cantidades y confirmación de recepción en destino.
  - **Formulario de Ajuste Manual (Entrada/Salida):** motivo tipificado (*Daño interno*, *Merma*, *Error de etiquetado*), cantidad y evidencia/observación (requiere aprobación de Supervisor).
- **Flujo Esperado y Estados Límite:**
  - **Recálculo de costo promedio:** Al confirmar la recepción de compra con precios validados, actualiza automáticamente el costo promedio ponderado del SKU y alerta si el nuevo costo comprime el margen por debajo del mínimo configurado (`RN-13`).

### `BO-10`: Compras, Proveedores, Costos y Reposición Sugerida (IA)
- **Ruta:** `/admin/compras`
- **Actores y Permisos:** Comprador, Gerencia.
- **Trazabilidad:** `CU-30`, `CU-32`, `CU-37`, `RF-46`, `RF-48`, `RN-13`, `RN-18`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - **Panel de Reposición Sugerida por IA (`CU-37`):** lista de SKUs con riesgo de quiebre calculado a partir de velocidad de rotación, tiempo de entrega (`lead time`) de proveedores, estacionalidad y búsquedas sin stock registradas en `WEB-03`. Cada fila muestra badge `Sugerencia IA` con la explicación del cálculo.
  - Directorio de proveedores con historial de precios, tiempos de entrega y cumplimiento.
- **Campos Editables y Acciones:**
  - **Generador de Orden de Compra:** permite aceptar/ajustar las cantidades sugeridas por la IA (intervención humana obligatoria antes de emitir, `RN-18`), seleccionar proveedor, negociar costo unitario `USD` y emitir orden de compra PDF.
  - **Simulador de Impacto de Costos:** muestra cómo afecta un cambio de costo del proveedor al precio sugerido de venta y margen bruto antes de aprobar la compra.
- **Flujo Esperado y Estados Límite:**
  - **Control humano (`RN-18`):** La IA nunca emite órdenes de compra de forma autónoma; solo genera borradores priorizados que el Comprador debe revisar y aprobar.

### `BO-11`: Gestión de Garantías, RMA y Devoluciones
- **Ruta:** `/admin/postventa/garantias`
- **Actores y Permisos:** Vendedor (recepción), Supervisor de Inventario (dictamen técnico), Supervisor de Finanzas (resolución financiera).
- **Trazabilidad:** `CU-14`, `CU-23`, `RF-24`, `RF-35`, `RN-14`, `RN-15`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - Bandeja de solicitudes RMA abiertas desde `WEB-09` o registradas en mostrador, mostrando factura original, fecha de compra, evidencia multimedia subida por el cliente y política de garantía aplicable.
- **Campos Editables y Acciones:**
  - **Flujo de Dictamen Técnico (Supervisor Inventario):** recepción física de la pieza en tienda, checklist de inspección (estado de empaque, marcas de instalación, serial/lote), dictamen (`Procede Garantía`, `Procede Devolución Sellada`, `Rechazado por mal uso/instalación`) y destino físico del ítem (`Reingreso a Stock Disponible` si está intacto vs `Almacén de Cuarentena / Reclamo a Proveedor` si está defectuoso, `RN-15`).
  - **Resolución Comercial/Financiera:** emitir reposición física de otro SKU igual o generar Nota de Crédito en `BO-06` / saldo a favor.
- **Flujo Esperado y Estados Límite:**
  - **Separación de inventario (`RN-15`):** Las piezas devueltas por falla técnica jamás reingresan al inventario vendible; pasan automáticamente a ubicación de cuarentena para reclamo al proveedor.

### `BO-12`: Gobernanza IA, Auditoría (`AuditLog`), Usuarios y Configuración
- **Ruta:** `/admin/sistema`
- **Actores y Permisos:** Administrador del Sistema (configuración y usuarios), Auditor (lectura completa de logs y métricas IA).
- **Trazabilidad:** `CU-35`, `CU-36`, `CU-38`, `RF-54`..`RF-62`, `RN-16`..`RN-20`.
- **Datos en Pantalla (Solo lectura / Contexto):**
  - **Visor Inmutable de `AuditLog`:** registro filtrable de todas las acciones críticas del sistema (cambios de precios/costos, ajustes de inventario, anulaciones fiscales, aprobaciones de crédito, extensiones de reserva, cambios de permisos), mostrando fecha/hora exacta, usuario, rol, IP, entidad afectada y diff `Antes -> Después`.
  - **Panel de Gobernanza y Calidad de IA (`CU-36`, `CU-38`):** métricas en vivo de tasa de acierto de equivalencias, tasa de aclaraciones (`CLARIFY`), tasa de abstenciones (`ABSTAIN`), latencia de respuesta y casos reportados por usuarios/vendedores.
- **Campos Editables y Acciones:**
  - **Gestión de Usuarios y Roles (RBAC):** alta/baja de empleados, asignación de roles y permisos granulares.
  - **Parámetros Globales de Negocio:** tiempo de expiración de reservas web (minutos/horas, `RN-04`), umbrales de alerta de stock, márgenes mínimos por categoría, reglas de redondeo bimonetario y datos bancarios receptores visibles en `WEB-07`.
  - **Curaduría de Reglas y Sinónimos IA:** agregar sinónimos locales de repuestos (jerga automotriz venezolana) y marcar respuestas IA como `Validada` o `Corregida` para mejora continua.
- **Flujo Esperado y Estados Límite:**
  - **Inmutabilidad de auditoría:** Ningún rol (incluyendo Administrador del Sistema) posee acciones de edición o borrado sobre los registros del `AuditLog`.

---

## 4. Componentes Transversales, Reglas UI/UX y Manejo de Estados

Para garantizar consistencia visual y cumplimiento estricto de los requisitos no funcionales en todas las pantallas de `promo70-web` y `promo70-backoffice`, se establecen cinco estándares transversales obligatorios:

1. **Indicador Global de Conectividad y Frescura de Datos (`RNF-04`):**
   - Toda vista muestra en su barra superior un badge de estado: `Conectado (En vivo)` en verde, o `Sin conexión — Modo Caché Local (Última sincronización: HH:MM)` en ámbar.
   - En `promo70-web`, el modo offline permite navegar el catálogo cacheado pero bloquea acciones transaccionales de reserva/pago. En `promo70-backoffice` (`BO-03`), habilita la cola local de ventas con sincronización automática al restablecerse la red.
2. **Transparencia Bimonetaria (`USD` / `VES`):**
   - Todo precio, subtotal, impuesto y saldo muestra simultáneamente el monto en `USD` y su conversión exacta en `VES` calculada con la tasa BCV vigente, indicando siempre la tasa aplicada y evitando redondeos inconsistentes entre carrito, reporte de pago y factura fiscal.
3. **Distinción Visual de Sugerencias IA vs Datos Confirmados (`RN-18`):**
   - Cualquier dato inferido, mapeado o recomendado por inteligencia artificial (búsqueda semántica en `WEB-02`, asistente en `WEB-04`, importador B2B en `WEB-08` o reposición en `BO-10`) lleva un badge distintivo `Sugerencia IA` y exige confirmación explícita del usuario o analista antes de comprometer inventario, emitir órdenes o facturar.
4. **Idempotencia y Prevención de Doble Envío:**
   - Todas las acciones mutables críticas (reservar stock en `WEB-06`, reportar pago en `WEB-07`, cobrar en `BO-03`, conciliar pago en `BO-05` y emitir factura en `BO-06`) deshabilitan el botón tras el primer clic, muestran indicador de progreso y adjuntan una clave de idempotencia `UUIDv7` en la cabecera de la petición.
5. **Catálogo Homologado de Mensajes de Error (`ÁREA-NNN`):**
   - Ninguna pantalla expone trazas técnicas ni mensajes genéricos. Toda excepción se presenta mediante alertas accionables vinculadas a su código homologado (ej. `INV-001` por stock insuficiente concurrente, `PAG-002` por referencia bancaria duplicada, `IA-003` por solicitud de desambiguación `CLARIFY`, `AUTH-004` por restricción de permisos RBAC).