# CHANGELOG

## Plan de mejora, fase 4: prueba de conexión por MCP (2026-12-22)
- **Servidor MCP en `/api/bots/mcp`**: un agente entra con la dirección y su clave y descubre solo qué puede hacer. Seis herramientas sobre las rutas que ya había; Antonio sigue igual.
- **La clave de Ideas** ve sus pendientes y los vídeos hechos, para no repetir. Los bots con clave propia (menos el Editor) leen en el arnés solo lo suyo.
- Sin migración. Para probarlo falta crear `BOTS_API_KEY_IDEAS` en Vercel.

## Plan de mejora, fase 3: saber qué ha caído (2026-12-22)
- **Pantalla «Conexiones»** (`/conexiones`): Antonio, los avisos que recibe, el PC, Garmin, cada banco, el Editor y el correo. Cada una dice su última señal y, si ha caído, qué hacer. «No me avises de esta» para lo que ya no uses.
- **Un correo cuando algo cae y otro cuando vuelve**, sin repetir (T3.2). El silencio de Antonio y del PC solo cuenta de 7:30 a 20:30, para no avisar cada noche. Necesita `RESEND_API_KEY`; sin ella todo lo demás funciona igual.
- **Lo caído sale en «Te toca»** de Hoy, con enlace a cómo arreglarlo.
- **Estado `esperando_claude`** en las tareas de Antonio: los cambios en el código del panel salen aparte en `/antonio` y ya no cuentan como trabajo de Jordi.
- **Un banco que falla se puede reconectar** desde Ajustes de Finanzas; antes el botón solo salía al caducar el permiso.
- Migración `20261222230000_conexiones.sql`. **Hay que aplicarla antes de desplegar.**

## Plan de mejora, fase 2: una sola lista (2026-12-22)
- **Hoy abre con «Te toca»**: junta lo que pone Antonio, sus tareas en `esperando_jordi` y lo que espera en ELSA, Ideas, Aprende, Bandeja y Finanzas. Por urgencia y sin repetidos.
- **Se resuelve ahí mismo**: contestar, aprobar, decir sí o no, sin salir de Hoy.
- **«Mañana», «La semana que viene», «No lo haré» y «Hecho»** en cada cosa, con «Recuperar» para deshacerlo. Antonio lo recibe (`cosa_decidida`) y lo lee en `decisiones_de_jordi` del arnés.
- **`/responder`**: todas las preguntas abiertas, una detrás de otra.
- **Menú del móvil con 4 botones**: Hoy, ELSA, Finanzas y Más.
- Migración `20261222200000_hoy_decisiones.sql`. **Hay que aplicarla antes de desplegar.**

## Plan de mejora, fase 1: arreglar lo que falla (2026-12-22)
- **Lo publicado sale como publicado.** Apuntar una publicación pasa el vídeo a «Publicado» y cierra sus encargos abiertos. Migración `20261222180000_publicar_cierra_video.sql`, que corrige también los que se quedaron con el estado viejo.
- **`GET /api/bots/videos?todos=1`**: todos los vídeos en una llamada. Los `429` salen en `rechazos_recientes`, dicen qué hacer y ya no cuentan para el límite.
- **Hoy enlaza solo** las cosas que nombran un vídeo aunque Antonio no ponga enlace.
- El filtro de teléfonos no confunde los nombres de archivo de la cámara.
- **`GET /api/bots/guia`**: Antonio lee las normas y el contrato del panel. `docs/prompt-antonio.md` ya no lleva el contrato copiado.

## Fase 4 — Comodidad (2026-12-22)
- **T4.2** · Respuestas de un toque: una pregunta que acaba en `opciones: Sí | No | Depende` sale con botones. Todas llevan además «No lo sé, sigue sin esto» (`NO_SE`). Las opciones van en el texto de la pregunta, sin columna nueva.
- **T4.3** · «Corregir» en una respuesta ya recogida: petición `corregir` y aviso `respuesta_corregida` a Antonio. Cuando la marca `hecha`, cambia la respuesta de la ficha. `GET /api/bots/peticiones` trae la pregunta y la respuesta de ahora.
- **T4.4** · Lo que escribes en una respuesta y no envías se queda guardado en el móvil. Si el guionista reescribe la pregunta, el borrador viejo no sale.
- **T4.5** · ELSA, Hoy y el arnés leen solo la cabecera de los guiones (un 87 % menos de texto). Migración `20261222100000_ficha_en_columnas.sql`: `videos.cabecera_guion` y `videos.tiene_guion`, calculadas por la base. **Hay que aplicarla antes de desplegar.**
- **T4.6** · «Abrir la carpeta en Drive» junto a «Ya he subido todo».

## ELSA abre con «Me toca» (2026-12-21)
- **T4.1** · La portada de ELSA (`/elsa`) enseña por defecto solo «Me toca», ordenado así: grabar hoy, grabar mañana, preguntas, revisar montaje y el resto. «Ver todo» (`?ver=todo`) añade «En marcha», «Para publicar», los hechos y los descartados; «Solo lo mío» vuelve. El embudo sigue igual.

## Lo tachado en «Tus cosas de hoy» ya no se pierde (2026-11-23)
- Lo que Jordi tacha a mano se guarda por **clave**: el enlace si lo hay; si no, el título normalizado. Un resumen nuevo del mismo día (7:30, 15:30) ya no lo deshace aunque cambie el texto.
- Si en los 14 días siguientes vuelve una cosa con la misma clave, sale ya hecha («Tachado el …», `como: "a mano"`, `hecha_el`). Se puede destachar en el panel: destachar manda también sobre lo tachado otros días.
- **`GET /api/bots/hoy/datos?fecha=`** acepta los 14 días anteriores y devuelve `cosas_de_hoy` de ese día. `cosas_de_hoy` trae el campo nuevo `hecha_el`.
- Las marcas antiguas (guardadas con el texto) se siguen leyendo. Sin migración.

## Antonio crea el GE sobre la carpeta de Drive que ya existe (2026-11-18)
- **`POST /api/bots/videos`** (solo con la clave de Antonio): crea el GE de un material que Jordi subió sin guion a `contenido para claude/Nuevos/<carpeta>`, sin crear otra carpeta. La carpeta queda como la de los brutos del vídeo. Una carpeta, un vídeo: repetir la llamada da `409` con el GE que ya tiene. Filtro de datos de cliente (`422`) y se apunta en Actividad.
- El estado `material_listo` sale como «Material listo» y la ficha no pide «Ya he subido todo»: enseña «Material en Drive» con el enlace a la carpeta.
- Migración `20261118100000_ge_desde_antonio.sql` (aplicada): `videos.carpeta_drive_id` (única) y `crear_ge_de_carpeta()`, que numera con `siguiente_ge()` igual que «Ya lo he grabado».

## Entregas fuera de la cola y el arnés más listo (2026-11-10)
- **`POST /api/bots/videos/{id}/entrega`** (Antonio o el Editor): un montaje hecho fuera de la cola del PC se registra con una sola llamada. Crea el encargo `listo`, el vídeo sale a Jordi en «Te toca revisar» con el enlace, y «Aprobar», «Corte OK» y «Pedir cambios» funcionan como siempre. La misma versión otra vez actualiza, no duplica.
- **`POST /api/bots/edicion/{id}/cerrar`** (Antonio): cierra un encargo que ya no cuenta, con su motivo (estado nuevo `cerrado`).
- Una ruta de `/api/bots/*` que no existe responde JSON 404, no una página.
- Arnés: calcula también los vídeos por revisar sin encargo, los que dicen «montando» sin encargo abierto y los encargos atascados más de 2 h. Las rutinas pueden ir en pausa (`activa: false`).
- Migración `20261110120000_entrega_externa.sql` (aplicada): `version_externa` y `entregar_montaje()`.

## El arnés de Antonio (2026-11-10)
- **`/antonio`** (enlace en la portada): todo lo que Antonio tiene entre manos, en tres bloques. «A medias» son las tareas abiertas: lo que te espera a ti y lo más viejo van arriba, y lo que lleva más de 24 h sin tocar sale en rojo. «Por agente» son los pendientes de los diez agentes, con su chat. «Rutinas» enlaza al registro de Actividad. Debajo, «Para saber» con la memoria común. Cada fila enlaza a su fuente real.
- Los pendientes se calculan de lo que el panel ya tiene (preguntas, peticiones, ediciones, guiones, material, redes, salud, resumen de Hoy, vencimientos y fallos de los bots). Solo se escribe lo que el panel no sabe: `POST /api/bots/arnes/rutinas` y `POST /api/bots/arnes/tareas` (upsert por `id`). Antonio lo lee todo junto en `GET /api/bots/arnes`. Solo con la clave de Antonio.
- Migración `20261110100000_arnes_antonio.sql`: tablas `arnes_rutinas` y `arnes_tareas` con RLS solo para el dueño (escribe el servidor y Jordi lee). La memoria común admite también `skill` y `problema`.

## Revisas tú en cuanto el PC entrega (2026-11-06)
- El corte y el acabado salen al momento como «Te toca revisar», con «Ver en Drive» y los botones «Corte OK» / «Aprobar» / «Pedir cambios». Ya no esperan a que Antonio lo marque por la API (no lo hacía y se quedaban en «Montado: lo revisa Antonio»).
- Tu decisión cierra el encargo al momento (también en el corte) y Antonio recibe `montaje_revisado` para encargar lo siguiente. Si Antonio pide cambios antes, sale de tu lista.
- Migración `20261106120000_jordi_revisa_al_entregar.sql`: `decidir_encargo` y `encargo_revisado` nuevas, y lo ya entregado (GE_031 v7) pasa a tu lista.

## Todo pasa por Antonio, nada espera al PC (2026-11-06)
- **Peticiones**: descartar, pedir guion, «Ya he subido todo» y revisar un montaje sin encargo ya no esperan al PC (que solo monta). Al pulsar, se avisa a Antonio (`proyecto_descartado`, `guion_pedido`, `material_listo` y `montaje_revisado` con `peticion_id`; `peticion_deshecha` si Jordi lo deshace). Antonio las lee en `GET /api/bots/peticiones` y las cierra con `POST /api/bots/peticiones/{id}`. Un descarte hecho archiva el vídeo. En el panel sale «Esperando a Antonio».
- **Preguntas**: también las de vídeos que creó el PC las recoge Antonio (`GET /api/bots/preguntas` y el aviso `pregunta_respondida`), y puede rellenar su guion mientras no haya material entregado.
- **Redes**: las cifras las deja Antonio: `POST /api/bots/redes/fotos` (foto del día de Instagram o TikTok, mismos campos que Windsor), `/redes/reels` (qué es cada reel) y `/redes/informes` (informe semanal y apuestas). Sin migraciones: son las tablas de siempre.
- Textos del panel sin «el PC» donde ya no hace nada (pasos, ficha, portada, revisión del montaje sin ChatCut).
## Documentos sin Anthropic (2026-11-06)
- La lectura al subir ya no usa la IA del panel: al registrar los archivos se avisa a Antonio (`documento_nuevo`) y el bot Documentos deja la ficha. El botón de la ficha pasa a «Pedir a Antonio que lo lea» (reenvía el aviso).
- Fuera el chat «Preguntar a mis documentos»: eso se le pregunta a Antonio.
- Fuera `lib/anthropic.ts` y las dependencias `@anthropic-ai/sdk` y `unpdf`. El panel ya no necesita `ANTHROPIC_API_KEY` (se puede quitar de Vercel).

## Fase 6 — Documentos (2026-10-21)
- **Módulo `/documentos`**: índice maestro **ordenado por vencimiento** (vencido y ≤7 días en rojo, <30 días subrayado), filtro por categoría (Seguros, Contratos, Vehículos y maquinaria, Permisos y autorizaciones, Identidad y trámites, Salud, Hogar, Finanzas e impuestos, Notas), aviso de «N vencen en 60 días» y **búsqueda de texto completo en español** (Postgres `tsvector`) que devuelve documento, **página** y el fragmento con la coincidencia marcada.
- **Subir varios archivos a la vez** (PDF, fotos, texto) directo del navegador a un **bucket privado** `documentos`, con políticas por carpeta de usuario (`<user_id>/…`). Notas de texto sin archivo, ya buscables. Detalle con ficha, visor de PDF/imagen (enlace que caduca a los 10 min), texto por página, edición manual de la ficha y borrado con confirmación.
- **Ficha**: partes, nº de referencia (**solo los últimos 4 caracteres**), inicio, vencimiento, importes, hasta 3 condiciones y contacto. Lo que no aparece se guarda sin dato y se muestra «No especificado»: nunca se rellena con suposiciones.
- **Lectura con IA al subir** (API de Anthropic, `ANTHROPIC_API_KEY`): los PDF con texto se leen en el servidor (`unpdf`) y la IA solo rellena la ficha; los escaneos (hasta 20 páginas) y las fotos los lee la IA con visión y transcribe cada página. Salida JSON validada con Zod, «no especificado» si no aparece, nunca suposiciones. Botón «Leer ahora con IA» para reintentar. La ficha siempre se puede corregir a mano.
- **Chat «Preguntar a mis documentos»** (`/documentos/preguntar`): busca en el texto y las fichas, y la IA responde **solo con esos fragmentos**, citando documento y página (las citas se validan contra los fragmentos reales). Si la pregunta puede referirse a dos documentos, pregunta cuál; si no hay información, dice qué documento subir. Explica cláusulas, sin interpretaciones legales.
- **«¿Qué me falta?»**: sugerencias por reglas simples (p. ej. vehículo sin seguro/ITV) sobre lo archivado; no es una obligación legal.
- **Alertas de vencimiento sin correo**: aparecen en **Hoy** (urgente si ya venció o falta ≤7 días; «para saber» hasta 29 días).
- Migración `20261021200000_documentos.sql` (aplicada): `doc_documentos`, `doc_paginas` (con `tsvector` español + GIN), `doc_fichas`, función `doc_buscar` (SECURITY INVOKER, respeta RLS), bucket y políticas de Storage. Todas con RLS; la prueba automática cubre tablas, búsqueda y bucket.
- **Cambios respecto al encargo original** (por decisión de Jordi, sin correo): no hay correos a 30/7 días ni resumen mensual (están en Hoy y en el aviso de «vencen en 60 días»), y no hay tabla `doc_alertas` (se calcula al momento desde la ficha). Ver MEJORAS.md.

## Fase 5 — Hoy (2026-10-21)
- **Portada «Hoy»** (`/`): lo **urgente** arriba en rojo, luego la agenda de hoy, «Para hoy», los correos sin leer y, plegado, «Para saber». Reúne ELSA (proyectos que te tocan, ordenados por fecha; reglas por decidir; PC sin sincronizar), Finanzas (conexiones bancarias caducadas, cuotas de deudas de los próximos 3 días, ritmo hasta la nómina, movimientos sin categoría), Salud (aviso médico, resumen, datos viejos) y Bandeja. Si un módulo falla se dice arriba («No se ha podido leer: …»), no se esconde.
- Las señales y su orden son **lógica fija sin IA** (`lib/hoy/senales.ts`, con pruebas). **El panel no usa ninguna API de IA ni envía correos.**
- **Resumen de la mañana con la API de Anthropic, sin PC y sin correo**: el cron `/api/cron/resumen-diario` (06:00 UTC, protegido con `CRON_SECRET`) genera el resumen y las prioridades a partir de las señales y lo guarda; Hoy lo muestra. Botón «Actualizar el resumen» para regenerarlo a demanda. Si falla la IA o no hay clave, se guarda un resumen simple sin IA. Hora: de finales de octubre a marzo llega sobre las 7:00 (en verano, sobre las 8:00; Vercel Hobby da hasta una hora de margen).
- **Gmail y Calendar, solo lectura, conexión directa del panel**: «Conectar Google» en Ajustes (permisos `gmail.readonly` y `calendar.readonly`; token cifrado AES-256-GCM en `google_tokens`). Hoy enseña la agenda y los correos sin leer, y la IA los usa en el resumen tratándolos como datos, nunca como instrucciones. Necesita crear el cliente OAuth en Google Cloud (README).
- Se extrae `resumenInicio()` de la ruta de Finanzas para que Inicio de Finanzas y «Hoy» usen el mismo cálculo. `/finanzas?tab=movements|debts` abre esa pestaña.
- Migración `20261021180000_hoy.sql` (aplicada): `resumenes_diarios` y `google_tokens`, con RLS. Pruebas nuevas: señales, contrato del resumen, cifrado.
- Sin correo electrónico por decisión de Jordi (entra en la app). Vercel Hobby permite 2 crons: bancos y resumen.
- Lo que ya corría en el PC se queda ahí (Salud/Garmin y sync de ELSA); lo nuevo va por la API y el servidor.

## Fase 3 — Salud (2026-10-21)
- Módulo `/salud` con **Hoy** (tarjetas de sueño, pasos, pulso en reposo, peso, ánimo y energía con su cambio frente a tu media de 7 días; resumen en frases; últimos entrenos), **Histórico** (gráficas de 7/30/90 días por métrica con media, mínimo y máximo) y **Registrar** (ánimo, energía, peso, síntomas, condición médica y notas, con botones grandes).
- No existía una app de Salud anterior: las tablas `sal_metricas` (formato largo: día + métrica + valor + fuente), `sal_entrenos` y `sal_registros` son nuevas (migración `20261021120000_salud.sql`, aplicada), con RLS. Desde el navegador solo se escribe lo «manual»; los datos del reloj entran por el servidor.
- **Entrada de datos del PC**: `POST /api/salud/ingesta` protegida con `SALUD_INGESTA_SECRET` (no hace falta ninguna clave de Supabase en el PC). Repetir un envío no duplica. Contrato y ejemplo en `docs/pc-salud.md`.
- **Seguridad médica**: si apuntas dolor agudo, mareo, dolor de pecho, falta de aire, desmayo, una condición médica o escribes palabras de alarma, sale el aviso «Consulta a un médico» (en directo y tras guardar; también en Hoy si hubo uno en los últimos 3 días). La app no diagnostica ni receta; el resumen solo te compara contigo mismo y no usa IA.
- Pruebas: aviso médico, resumen/medias, contrato de ingesta, autenticación bearer y RLS de `sal_*` (también comprobada en la base real).
- Pendiente de la fase: el resumen diario por correo. Se decidió incluir la salud dentro del resumen matutino de «Hoy» (Fase 5); la lógica (`lib/salud/resumen.ts`) ya está lista para reutilizarla.

## Fase 2 — Finanzas (2026-10-20) · datos migrados el 21-10-2026; falta probar en paralelo
- Módulo `/finanzas` con las 4 pantallas que tiene hoy Control-Financiero: **Inicio** (lo que te queda y cuánto al día hasta la nómina, gasto real por cuenta, traspasos, ritmo frente a los 3 meses anteriores, en qué se va, sin categoría), **Movimientos**, **Deudas** y **Ajustes** (mes financiero, bancos conectados, cuentas y papeles, categorías, importar CSV, exportar, borrar datos de prueba). Se ha portado la lógica y los componentes existentes; solo se han adaptado sesión, tablas y colores.
- Tablas `fin_*` en Panel-jordi (migración `20261020120000_finanzas.sql`, aplicada, vacías) con `user_id` uuid, RLS por usuario y trigger de categorías por defecto. `fin_bank_links` y `fin_bank_auth_states` solo las toca el servidor.
- Rutas API en `/api/finanzas/*` (el servidor usa service_role filtrando por user_id, como la app original; el navegador usa su sesión y RLS). Cron diario `/api/cron/finanzas-bancos` (05:47 UTC, protegido con `CRON_SECRET`).
- IBAN: nunca completo. Solo últimos 4 + huella HMAC (`IBAN_HASH_SECRET`) para reconocer traspasos propios. Los números largos (IBAN, tarjetas) en textos se guardan como «···1234» (sincronización, alta/edición de movimientos y migración).
- Script de migración `scripts/finanzas/migrar.ts`: `backup` → `dry-run` → `ejecutar --confirmo` → `comparar` (filas e importes por cuenta y mes).
- Pruebas: 95 (banca, deudas, flujo de gasto, presupuesto por día, ritmo de gasto, próxima nómina, enmascarado, huella de IBAN, transformación de la migración) + RLS real de `fin_*`.
- **Datos migrados (21-10-2026)**: 341 movimientos, 4 cuentas, 26 categorías, 28 reglas, 4 bancos (sesiones incluidas), 2 deudas, 9 pagos de deuda, 4 devoluciones enlazadas y el perfil (día de cobro 25). Se hizo por SQL desde el panel de Supabase (no con `scripts/finanzas/migrar.ts`, que queda como alternativa): carga a tablas temporales, huella por mes idéntica al archivo origen, ensayo deshecho y carga real con comprobación interna (32/32 grupos cuenta·mes·tipo coinciden en filas e importes). 3 textos con un número de 16 dígitos quedaron como «···3831». Los `created_at` originales no se conservan (son de la fecha de migración).
- Quitado (no tenía pantalla en la app real): presupuestos, metas de ahorro, recurrentes, panel clásico, gráficas, agentes de notificaciones, módulo de préstamos antiguo, `/api/db`, NextAuth, offline. Sus tablas (budgets, savings_goals, recurring_rules, transfers) sí existen en `fin_*` para no perder datos.

## Fase 1 — Carcasa (2026-10-20)
- Login con email y contraseña de Supabase (el usuario que ya existía); solo entra `ALLOWED_EMAIL`. Cualquier otro ve «Acceso denegado» (comprobado al entrar y en `proxy.ts`).
- Navegación: barra inferior en móvil (botones de 72 px), lateral en escritorio, buscador con `/` o Ctrl/Cmd+K. Módulos registrados en un único archivo: `config/modulos.ts`.
- Módulo ELSA movido a `/elsa` sin reescribirlo (subnavegación Proyectos · Redes · Aprende · Actividad). Hoy, Finanzas, Salud y Documentos: pantalla «Próximamente».
- Tabla `bandeja` (migración `20261020100000_bandeja.sql`, ya aplicada en Panel-jordi) con RLS y su página `/bandeja`; `dejarEnBandeja()` para automatizaciones.
- `lib/` compartida: supabase (servidor, navegador, admin), anthropic (JSON validado con Zod, reintentos, reglas en cada system prompt), resend, cron-auth, dinero, fechas.
- Tema claro/oscuro/automático (`/ajustes`), paleta neutra (rojo solo para errores/excedido), botones más grandes (también en ELSA).
- PWA: manifest «Panel Jordi» + service worker mínimo instalable.
- Pruebas: dinero, fechas, cron-auth, acceso, anthropic y `tests/rls.test.ts` (RLS real; necesita `SUPABASE_SERVICE_ROLE_KEY`).
