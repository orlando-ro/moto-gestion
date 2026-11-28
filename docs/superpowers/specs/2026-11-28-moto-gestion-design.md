# Moto Gestión — Diseño de la Aplicación

## 1. Intención y Por Qué

Los padres del usuario manejan varios negocios paralelos; uno de ellos es el alquiler de varias motocicletas con una tarifa diaria de **RD$300** (pesos dominicanos), los 7 días de la semana.

Actualmente llevan el control en una hoja de papel con una cuadrícula de calendario. El principal dolor de cabeza en el día a día es que la mayoría de los conductores traen **dinero atrasado**: por ejemplo, llega alguien con RD$900 diciendo que debe 3 días, y los padres tienen que buscar la hoja, contar los cuadritos manualmente para verificar si realmente son 3 días (y no 4 o 5), anotar el dinero y comprobar si dentro de esos RD$900 quedó cubierto el día de hoy o si todavía falta.

**Objetivo central:** Reemplazar esa hoja de papel por una app móvil sencilla, compartida en tiempo real entre los celulares de ambos padres, que elimine las cuentas mentales al recibir efectivo y responda en segundos: *¿cuántos días debe esta persona hasta hoy, qué días exactos cubre este dinero y queda al día o sigue atrasada?*

---

## 2. Objetivos, No-Objetivos y Anti-Objetivos

### Objetivos
- Ver de un vistazo quién está **atrasado** (y por cuántos días / cuánto dinero) y quién está **al día**.
- Mostrar una **cuadrícula visual tipo calendario** por persona/alquiler, familiar respecto a la hoja de papel actual, diferenciando días pagados, atrasados, abonos parciales y días exonerados.
- **Cobro inteligente con vista previa en vivo:** al ingresar el monto recibido (ej. RD$900 o un abono parcial como RD$450), calcular y mostrar *antes de confirmar* qué fechas exactas cubre ese monto (empezando por los días atrasados más antiguos), si el día de hoy queda cubierto y cuál será el saldo resultante.
- Permitir marcar o desmarcar días específicos como **no cobrados / exonerados** (ej. moto en taller o día libre) para que no generen deuda.
- Administrar el inventario de **motos** (agregar, editar, ver disponibles/ocupadas/en taller) y **asignar / quitar motos** a personas.
- Funcionar en **varios celulares simultáneamente** con sincronización en tiempo real y soporte **offline** para no perder registros si falla la señal al cobrar.
- Instalable en la pantalla de inicio de Android y iPhone (PWA) sin pasar por tiendas de aplicaciones.

### No-Objetivos (fuera de alcance en v1)
- Analíticas, gráficos de ingresos, reportes contables o exportación a Excel/PDF.
- Gestión de otros negocios paralelos de los padres (solo alquiler de motos).
- Recordatorios automáticos por WhatsApp/SMS o pasarelas de pago en línea (todo es efectivo registrado manualmente).
- Portal o acceso para los conductores (solo la familia usa la app).
- Carga/almacenamiento de fotos de cédula o evidencia fotográfica (se deja para una versión futura para mantener la app simple y ligera offline).

### Anti-Objetivos (qué haría fracasar la app aunque funcione técnicamente)
- Un flujo de cobro lento o lleno de pasos cuando el conductor está parado frente al padre entregando efectivo.
- Discrepancias entre la deuda que muestra la app y la cuenta real por errores de zona horaria (por ejemplo, que a las 8:00 PM en RD ya cambie al día siguiente por usar UTC).
- Perder un cobro anotado porque se fue el internet móvil en ese momento.

---

## 3. Enfoques Considerados

Se evaluaron tres alternativas antes de escribir este diseño:

1. **PWA con Next.js + Supabase (Postgres):**
   - *Ventajas:* Base de datos relacional muy sólida para historial financiero, hosting sencillo en Vercel, sin tiendas de apps.
   - *Desventajas:* Requiere conexión a internet para guardar cobros; la sincronización en tiempo real y el modo offline requieren más infraestructura manual.
2. **PWA con React (Vite) + Firebase (Firestore) — ELEGIDA:**
   - *Ventajas:* Sincronización en tiempo real automática entre los celulares de ambos padres (si uno cobra, el otro lo ve al instante sin recargar) y persistencia offline integrada de fábrica en Firestore. Arquitectura simple y enfocada en el registro confiable de datos.
   - *Desventajas:* Consultas analíticas complejas son menos directas que en SQL (aceptable porque las analíticas no son prioridad).
3. **App móvil nativa con Expo (React Native):**
   - *Ventajas:* Experiencia 100% nativa.
   - *Desventajas:* Alta fricción para instalar y actualizar en Android/iOS (APKs, certificados, cuentas de desarrollador), lo que frena iterar rápido con los padres.

**Decisión:** El usuario eligió el **Enfoque 2 (PWA con React/Vite + Firebase Firestore)** priorizando la confiabilidad del registro de datos, la sincronización inmediata entre dispositivos y la simplicidad operativa por encima de las analíticas.

---

## 4. Restricciones y Reglas de Negocio

- **Moneda:** Pesos dominicanos (`RD$`), montos enteros (sin centavos).
- **Tarifa diaria:** Por defecto **RD$300**, editable al momento de asignar una moto por si alguna unidad se alquila a otro precio.
- **Calendario y zona horaria:** Todos los días de la semana cuentan (lunes a domingo). Todas las fechas de negocio se guardan y calculan como fechas calendario locales (`YYYY-MM-DD`) en zona horaria de República Dominicana (`America/Santo_Domingo`, UTC-4, sin horario de verano). Nunca usar fechas derivadas de UTC para determinar "hoy".
- **Idioma:** Español claro y directo, usando el vocabulario cotidiano de los padres (*Al día*, *Atrasado*, *A favor*, *Exonerado*, *Cobrar*, *Moto*, *Placa*).
- **Días exonerados (no cobrados):** Cualquier día de una asignación puede marcarse como exonerado (con motivo opcional, ej. "Taller"). Un día exonerado no suma deuda ni consume dinero pagado.
- **Pagos parciales y adelantos:**
  - Los pagos se aplican automáticamente en orden cronológico a los días cobrables más antiguos pendientes (FIFO).
  - Si un pago no es múltiplo exacto de la tarifa diaria (ej. RD$450 con tarifa de RD$300), cubre 1 día completo y deja RD$150 "a favor" abonados al siguiente día cobrable.
  - Si el total pagado supera los días cobrables hasta hoy, el excedente cubre días futuros y la persona figura como **Al día (con RD$X a favor / N días adelantados)**.
- **Corrección de errores:** Los pagos no se borran físicamente de la base de datos; se pueden **anular** (`voided: true`) con confirmación para corregir errores de digitación sin perder trazabilidad. Los pagos anulados no cuentan en el saldo.
- **Quitar / desasignar una moto:** Al finalizar una asignación se establece `endDate` (por defecto hoy), la moto vuelve a estado `available` y dejan de sumarse cargos futuros. Si la persona quedó debiendo dinero, su asignación finalizada sigue apareciendo en una vista/filtro de **Con deuda pendiente** para poder seguir recibiendo pagos hasta saldarla.

---

## 5. Modelo de Datos y Motor de Cálculo

### Colecciones en Firestore

1. **`motorcycles`** (Motos)
   - `name`: string (ej. "CG Roja #1" o apodo)
   - `plate`: string (placa, opcional si aún no tiene)
   - `model`: string (opcional, ej. "Loncin CG 150")
   - `color`: string (opcional)
   - `notes`: string (opcional)
   - `status`: `'available' | 'assigned' | 'maintenance'`
   - `currentAssignmentId`: string | null
   - `createdAt`, `updatedAt`: Timestamp

2. **`renters`** (Personas / Conductores)
   - `name`: string
   - `cedula`: string (opcional, número de cédula dominicana)
   - `phone`: string (opcional)
   - `notes`: string (opcional)
   - `createdAt`, `updatedAt`: Timestamp

3. **`assignments`** (Asignaciones de moto a persona)
   - `motorcycleId`: string
   - `renterId`: string
   - `motorcycleLabel`: string (copia desnormalizada para lectura rápida offline, actualizada al editar la moto)
   - `renterName`: string (copia desnormalizada para lectura rápida offline)
   - `dailyRate`: number (por defecto `300`, entero > 0)
   - `startDate`: string (`YYYY-MM-DD`, fecha en que empieza a correr el cobro)
   - `endDate`: string | null (`YYYY-MM-DD` cuando se quita la moto; `null` mientras está activa)
   - `status`: `'active' | 'ended'`
   - `notes`: string (opcional)
   - `createdAt`, `updatedAt`: Timestamp

4. **`payments`** (Pagos registrados)
   - `assignmentId`: string
   - `renterId`: string
   - `motorcycleId`: string
   - `amount`: number (entero > 0)
   - `paidAt`: Timestamp (momento exacto del registro)
   - `businessDate`: string (`YYYY-MM-DD` en `America/Santo_Domingo`)
   - `note`: string (opcional)
   - `voided`: boolean (por defecto `false`)
   - `voidedAt`: Timestamp | null
   - `recordedBy`: string (UID o correo del usuario que registró)

5. **`excusedDays`** (Días exonerados / no cobrados)
   - ID determinístico: `${assignmentId}_${date}` (evita duplicados incluso offline)
   - `assignmentId`: string
   - `date`: string (`YYYY-MM-DD`)
   - `reason`: string (opcional, ej. "Taller")
   - `createdAt`: Timestamp
   - `recordedBy`: string

### Reglas del Motor de Cálculo (módulo puro y determinista)

Toda la lógica de cálculo de días y saldos vive en un módulo TypeScript puro (sin dependencias de UI ni Firebase), cubierto con pruebas unitarias:

- Entrada: `assignment` (`startDate`, `endDate`, `dailyRate`), `today` (`YYYY-MM-DD`), lista de fechas `excusedDays` y suma `totalPaid` de pagos con `voided !== true`.
- Fecha tope de cobro acumulado: `effectiveEnd = endDate ? min(endDate, today) : today`.
- Si `today < startDate`, aún no hay días cobrables vencidos (cualquier pago cuenta como saldo a favor/adelantado).
- Se recorren las fechas desde `startDate` en orden ascendente:
  - Si la fecha está en `excusedDays` → estado `excused` (no consume dinero).
  - Si no está exonerada → es un día cobrable que cuesta `dailyRate`:
    - Si queda dinero disponible `>= dailyRate` → estado `paid` y se descuenta `dailyRate`.
    - Si queda dinero disponible `> 0` y `< dailyRate` → estado `partial` (con `paidForDay = restante` y `owedForDay = dailyRate - restante`) y el dinero disponible pasa a `0`.
    - Si el dinero disponible es `0` y la fecha `<= effectiveEnd` → estado `unpaid` (`owedForDay = dailyRate`).
    - Si el dinero disponible es `0` y la fecha `> effectiveEnd` → estado `future` (o `post_end` si la asignación terminó).
- **Vista previa de cobro (`previewPayment(state, candidateAmount)`):**
  - Ejecuta el mismo motor con `totalPaid + candidateAmount` y compara contra el estado actual.
  - Devuelve:
    - Fechas que pasan a quedar completamente pagadas con este abono.
    - Si se abona parcialmente a un día adicional (y cuánto).
    - Si `today` queda cubierto o sigue pendiente.
    - Resumen textual directo para los padres, por ejemplo:
      - *"Con RD$900 cubre: Lun 23, Mar 24 y Mié 25. Todavía debe 3 días (Jue 26, Vie 27 y Hoy Sáb 28 = RD$900)."*
      - *"Con RD$900 cubre: Jue 26, Vie 27 y Hoy Sáb 28. Queda al día."*
      - *"Con RD$450 cubre: Lun 23 y abona RD$150 al Mar 24. Todavía debe RD$750."*

---

## 6. Pantallas y Experiencia de Usuario

Diseño **mobile-first**, botones grandes, alto contraste, sin jerga técnica. Navegación inferior fija con 3 pestañas: **Cobros**, **Motos**, **Personas**.

### 1. Pestaña `Cobros` (Inicio)
- Barra superior compacta con resumen rápido: cuántos están atrasados, cuántos al día y total pendiente por cobrar hoy.
- Indicador discreto cuando el teléfono está sin internet (*"Sin conexión · los cambios se guardan y sincronizan al volver la señal"*).
- Buscador por nombre de persona o moto/placa.
- Filtros rápidos: `Todos`, `Atrasados`, `Al día`, `Retirados con deuda`.
- Lista de tarjetas ordenadas poniendo **primero a los más atrasados**:
  - Nombre de la persona + etiqueta de moto.
  - Estado visual claro: badge rojo/naranja (*"Debe 4 días · RD$1,200"*) o verde (*"Al día"* / *"A favor RD$150"*).
  - Botón grande directo **`Cobrar`** (abre el modal de cobro de inmediato) y toque en la tarjeta para abrir el detalle con el calendario.

### 2. Detalle de Persona / Asignación (Cuadrícula + Historial)
- Encabezado con nombre, teléfono (con enlace directo para llamar), moto asignada, tarifa diaria y estado actual.
- **Cuadrícula mensual tipo calendario** (navegable mes a mes):
  - Verde: Pagado.
  - Amarillo/Ámbar: Abono parcial (muestra el monto abonado).
  - Rojo: Atrasado / pendiente (resaltando el día de hoy).
  - Gris: Exonerado / no cobrado.
  - Neutro: Futuro o fuera del rango de asignación.
  - Al tocar un día dentro del rango de la asignación, se abre un pequeño panel para marcar/desmarcar **"Exonerar este día (no cobrar)"** con motivo opcional.
- Botón destacado **`Registrar pago`** (abre el modal de cobro con vista previa en vivo).
- **Modal de Cobro:**
  - Campo numérico grande para el monto en RD$.
  - Botones rápidos: `+300`, `+600`, `+900` y **`Poner al día (RD$X)`** (cuando hay deuda).
  - **Caja de vista previa en vivo** que se actualiza al escribir el monto, indicando exactamente qué fechas cubre y si hoy quedó pago.
  - Campo opcional de nota + botón **`Confirmar cobro`**.
- **Historial de pagos** debajo del calendario, con fecha, monto, nota y botón **`Anular`** (con confirmación) por si hubo un error al anotar.

### 3. Pestaña `Motos`
- Filtros: `Todas`, `Ocupadas`, `Disponibles`, `En taller`.
- Botón **`+ Nueva moto`** (nombre/apodo, placa, modelo/color, notas).
- Cada tarjeta muestra estado, conductor actual (si está ocupada) y acciones rápidas:
  - Si está disponible: **`Asignar`** (elige persona existente o crea nueva en el momento, fecha de inicio por defecto hoy, tarifa diaria por defecto RD$300) o marcar **En taller**.
  - Si está ocupada: **`Ver cobros`** o **`Quitar moto`** (cierra la asignación con fecha de fin y libera la moto).

### 4. Pestaña `Personas`
- Lista de conductores registrados (activos con moto e inactivos), mostrando si tienen moto asignada o deuda pendiente.
- Botón **`+ Nueva persona`** (nombre, cédula opcional, teléfono opcional, notas).
- Al abrir una persona, se ven sus datos (incluyendo cédula y teléfono) y sus asignaciones actuales y anteriores.

---

## 7. Decisiones Tomadas por el Diseñador (para confirmar)

Estas decisiones prácticas se proponen por defecto para mantener la app simple y segura; el usuario puede ajustarlas antes de construir:

1. **Acceso / Seguridad:** Inicio de sesión simple con **Correo y Contraseña** de Firebase Auth (sin registro público abierto; se crean las cuentas de los padres desde la consola de Firebase o usan una cuenta familiar compartida), protegido con Reglas de Seguridad de Firestore que solo permiten leer/escribir a usuarios autenticados.
2. **Una moto = una asignación activa a la vez:** Al asignar una moto, la app valida que esté disponible. Una misma persona sí podría tener más de una moto si alguna vez alquila dos, porque las cuentas cuelgan de cada asignación.
3. **Al quitar una moto con deuda pendiente:** La asignación se cierra (dejan de correr los RD$300 diarios), la moto queda libre para otro conductor, y la deuda pendiente sigue cobrable bajo el filtro `Retirados con deuda`.
4. **Días exonerados después de pagar:** Si se exonera un día que ya estaba cubierto por dinero pagado, el motor recalcula automáticamente y ese RD$300 se desplaza al siguiente día cobrable (como crédito a favor).
5. **Despliegue gratuito:** Hosting en **Firebase Hosting** o **Vercel** (cualquiera de los dos sirve gratis para una PWA de Vite).

---

## 8. Qué Queda a Criterio del Implementador

- Estructura interna de carpetas y componentes React.
- Sistema de estilos (Tailwind CSS) y librería de íconos (ej. Lucide React).
- Configuración exacta de `vite-plugin-pwa`, manifiesto e íconos de la app.
- Detalles de manejo de estado local / suscripciones a Firestore (`onSnapshot`).
- Guía de configuración de variables de entorno (`.env.example`) y pasos para conectar el proyecto de Firebase del usuario.
