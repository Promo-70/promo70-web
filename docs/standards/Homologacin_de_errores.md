# Lineamientos de manejo y presentación de errores (PL-04)

Resumen de lo que quedó implementado en `promo70-mobile` para mantener los mismos mensajes, validaciones y comportamiento en **Móvil**, **Web** y **Backoffice**.

## 1. Regla general con el backend

- Enviar el header `x-lang: es` en todas las peticiones a `/graphql`.
- La fuente de verdad de los textos es `promo70-backend/src/i18n/es/errors.json`. Si el backend devuelve un mensaje en español legible, mostrarlo tal cual sin reescribirlo en el cliente.
- Usar el texto de respaldo del cliente solo cuando ocurra un error de red/timeout o cuando llegue un mensaje técnico o en inglés (por ejemplo: `Unauthorized`, `Forbidden resource`, `malformed authorization header`, `Invalid BigInt`, `Internal Server Error`, HTML de 502/504 o errores de `fetch`/OkHttp).
- No exponer al usuario URLs del servidor, stacktraces, nombres internos de Prisma/GraphQL ni códigos HTTP crudos.

## 2. Mensajes de respaldo por código (`extensions.code`)

Si el servidor ya manda un mensaje específico en español (ej. correo ya registrado, RIF duplicado, stock insuficiente), tiene prioridad el del servidor. Esta tabla aplica como respaldo cuando no viene traducido o falla la conexión:

| Código / Caso | Mensaje de respaldo |
| :--- | :--- |
| `VAL-001` (`details.reason = REQUIRED`) | `Este campo es obligatorio.` |
| `VAL-001` (`details.reason = INVALID`) | `El valor indicado no es válido.` |
| `UNAUTHENTICATED` (en formulario de Login) | `Usuario o contraseña incorrectos.` |
| `UNAUTHENTICATED` (fuera de Login) | `Debes iniciar sesión para realizar esta acción.` |
| `UNAUTHENTICATED` (`reason = SESSION_IDLE`) | `Tu sesión expiró por inactividad. Inicia sesión de nuevo.` |
| `UNAUTHENTICATED` (`reason = REUSED`) | `Se detectó un problema de seguridad con tu sesión. Inicia sesión de nuevo.` |
| `UNAUTHENTICATED` (`reason = EXPIRED` o `REFRESH_EXPIRED`) | `Tu sesión expiró. Inicia sesión de nuevo.` |
| `ACCOUNT_LOCKED` (con `lockedUntil` en UTC) | `La cuenta está bloqueada por demasiados intentos fallidos. Intenta de nuevo a partir de las HH:mm.` *(convertido a hora local)* |
| `ACCOUNT_LOCKED` (sin `lockedUntil`) | `La cuenta está bloqueada por demasiados intentos fallidos. Intenta más tarde.` |
| `EMAIL_NOT_VERIFIED` | `Tu correo electrónico aún no ha sido confirmado. Revisa tu bandeja de entrada o solicita un nuevo enlace de confirmación.` |
| `FORBIDDEN` | `No tienes permiso para realizar esta acción.` |
| `NOT_FOUND` | `El registro solicitado no existe.` |
| `CONFLICT` | `Ya existe un registro con esos datos o la operación entró en conflicto. Revisa e intenta de nuevo.` |
| `SERVICE_UNAVAILABLE` | `El servicio no está disponible temporalmente. Intenta más tarde.` |
| Error de red / timeout | `No pudimos conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.` |
| Error inesperado / 5xx | `No pudimos completar la operación. Intenta de nuevo más tarde.` |

## 3. Validaciones locales de formularios

Para que las validaciones previas al envío digan lo mismo en las tres plataformas:

- **Campo obligatorio vacío:** `Este campo es obligatorio.`
- **Login (identificador):** solo obligatorio. No exigir formato de correo porque también se puede iniciar sesión con nombre de usuario.
- **Correo electrónico** (Registro, Recuperar contraseña, Perfil): regex `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`
  - Error: `Ingresa un correo electrónico válido (ej. nombre@correo.com).`
- **Cédula o RIF** (Registro, Perfil, ficha de cliente/proveedor): regex `^([VEJGPvejgp]-?)?\d{6,9}(-?\d)?$`
  - Error: `Formato inválido. Usa un RIF o cédula válido (ej. V-18456789 o J-12345678-9).`
- **Contraseña** (Registro / restablecimiento): mínimo 8 caracteres.
  - Error: `La contraseña debe tener al menos 8 caracteres.`
- **Teléfono** (opcional en edición de perfil o ficha de partner): solo caracteres `+0-9() -` y entre 7 y 15 dígitos. Si está vacío no se valida.
  - Error: `Ingresa un número de teléfono válido (entre 7 y 15 dígitos).`
- **Dirección de despacho** (cuando el pedido es con envío): obligatoria y mínimo 5 caracteres.
  - Vacía: `Este campo es obligatorio.`
  - Muy corta: `Indica una dirección de entrega más detallada.`
- **Placa vehicular** (opcional): regex `^[A-Za-z0-9-]{5,10}$`. Si está vacía no se valida.
  - Error: `Ingresa una placa válida (5 a 10 caracteres alfanuméricos).`
- **Consulta de texto al asistente:** obligatoria y máximo 1000 caracteres.
  - Vacía: `Describe el repuesto que buscas.`
  - Excede el límite: `La descripción no puede superar los 1000 caracteres.`

## 4. Comportamiento en interfaz

1. **Errores asociados a un campo:** cuando `VAL-001` o `CONFLICT` incluya `extensions.details.field` (o `extensions.field`), mostrar el error debajo del input correspondiente (`email`, `taxId`, `name`, `phone`, `plate`, etc.) y marcar el campo en estado de error.
2. **Bloqueo ante fallos:** si falla una validación local o una mutación, no cerrar el modal ni actualizar el estado de la vista como si la operación se hubiera completado.
3. **Diferenciación visual:** usar vinotinto (`#6B0F1A`) para bordes de campos con error, banners y toasts de fallo, separándolo de los avisos informativos o confirmaciones.
4. **Limpieza del error:** borrar el mensaje de un campo apenas el usuario vuelva a escribir en él o cambie de pestaña/formulario.