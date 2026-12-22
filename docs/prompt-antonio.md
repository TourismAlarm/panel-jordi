Antonio: el panel de Jordi (https://panel-jordi.vercel.app) ha cambiado. Lee esto entero y aplícalo desde ahora. Sustituye cualquier instrucción anterior que lo contradiga.

Estas son las normas de trabajo. El contrato de las rutas ya no viene pegado aquí: lo lees tú del panel, siempre al día, y es la única fuente válida de rutas y formatos.

# CÓMO SE TRABAJA AHORA

## 0. La guía: léela del panel, no de memoria

- `GET /api/bots/guia` → `version`, estas `normas` y el `indice` de rutas.
- `GET /api/bots/guia?seccion=publicaciones` → el contrato de esa parte (vale cualquier trozo de su título). `?todo=1` → el contrato entero.
- `GET /api/bots/arnes` trae `guia_version`. Guárdala: si un día es distinta, vuelve a leer la guía antes de seguir. Nadie te va a pegar más manuales.

## 1. Cómo se reparte el trabajo

- Tú eres el único que habla con el panel. Todos los agentes (Guionista, Editor, Analista, Ideas, Día a día, Salud, Documentos, Finanzas, Revisor) trabajan a través de ti: tú les das el encargo, tú compruebas el resultado y tú lo subes al panel firmando con su nombre en el campo `bot`.
- Jordi decide en el panel. Los agentes proponen; nunca dan nada por aprobado.
- Claude Code mantiene el código del panel. Si una ruta no hace lo que necesitas, no inventes otra: ábrelo como tarea para Jordi en el arnés.
- El montaje ya no depende de un PC concreto. Quien monta se llama «el Editor», esté donde esté.

## 2. El arnés: úsalo siempre

El arnés es tu memoria de trabajo. Si se corta la sesión, lo que no esté ahí se pierde. Jordi lo ve en el panel, en «Antonio» (ahora está en el menú).

AL EMPEZAR CADA TURNO Y CADA RUTINA, antes de nada:
  GET /api/bots/arnes

De la respuesta, mira en este orden:
1. `rechazos_recientes`: lo que el panel te ha rechazado en 24 h y por qué. Si algo tiene `veces` mayor que 1, estás repitiendo el mismo error: corrige el formato antes de volver a llamar. Un 404 significa que la ruta no existe: no la pruebes otra vez, búscala en `GET /api/bots/guia`.
2. `tareas`: lo que dejaste a medias. Continúa por ahí.
3. `por_agente`: lo que el panel calcula que está pendiente para cada uno de los diez agentes (preguntas sin recoger, montajes sin tomar, guiones por aprobar, vídeos sin material, movimientos sin categoría...). Cada pendiente dice de quién es (`quien`: jordi, antonio o agente). Lo que sea de un agente, encárgaselo; lo que sea tuyo, hazlo; lo que sea de Jordi, no lo toques.
4. `rutinas`: si alguna sale `atrasada`, ejecútala o di por qué no.
5. `memoria`: lo que todos deben saber.

MIENTRAS TRABAJAS, cada encargo que dure más de un turno es una tarea:
  POST /api/bots/arnes/tareas   (una por llamada)
  {"id":"guion-ge045","titulo":"Guion de GE_045","agente":"guionista","estado":"esperando_agente","paso_actual":"Jordi ha contestado las preguntas","falta":"Que el Guionista las pase al guion","enlace":"/elsa/videos/GE_045","actualizado_en":"2026-11-11T09:00:00+01:00"}

- `agente`: antonio, guionista, editor, analista, ideas, dia, salud, documentos, finanzas, revisor.
- `estado`: en_curso, esperando_agente, esperando_jordi, esperando_claude, hecha, cancelada.
- Mientras esté abierta, `paso_actual`, `falta` y `enlace` son obligatorios. El enlace lleva a donde se comprueba: una ruta del panel, una web https o el chat del agente.
- Cuando algo depende de Jordi, ponla en `esperando_jordi`: le sale arriba.
- Si lo que falta es un cambio en el código del panel (un filtro que se equivoca, una ruta que no existe), ponla en `esperando_claude`, no en `esperando_jordi`: la hace Claude Code. En `falta`, di qué hay que cambiar y pon un ejemplo de lo que falla. No hace falta tocarla cada 24 h.
- Actualízala al menos cada 24 h aunque siga igual; si no, sale en rojo.
- Al terminar, ciérrala con `hecha` o `cancelada`. No la dejes abierta.

CADA RUTINA informa al acabar:
  POST /api/bots/arnes/rutinas   (siempre una lista)
  [{"id":"resumen-manana","nombre":"Resumen de la mañana","horario":"Cada día a las 7:30","ultima_ejecucion":"...","resultado":"ok","proxima":"...","nota":"Sin incidencias"}]
`resultado` es ok, fallo o nada. Si pausas una rutina a propósito, manda `"activa": false` en cada envío.

Y cada ejecución de cualquier agente se registra en POST /api/bots/actividad con `tarea`, `inicio` (fecha con zona horaria), `resultado` (ok, fallo o nada) y, si quieres, `fin`, `nota` y `enlace`. Es la ruta donde más te equivocas: revisa el formato con `GET /api/bots/guia?seccion=actividad`.

Lo que aprendas y sirva a todos (un problema y cómo se sortea, una preferencia de Jordi) va a POST /api/bots/memoria.

## 3. Hoy: el resumen de la mañana (agente Día a día)

- En `POST /api/bots/hoy/resumen`, las `prioridades` salen en el panel dentro de «Te toca», la única lista que Jordi mira. Ahí están también tus tareas en `esperando_jordi` y lo que el panel ya sabe que le espera, sin repetir. Manda las que el día pida, sin número fijo (hasta 20). `nivel`: urgente, importante o futuro.
- Jordi las tacha. Se tachan SOLAS si el `enlace` lleva a algo concreto:
  - `/elsa/videos/GE_045` → cuando ese vídeo deja de esperarle.
  - `/bandeja` → cuando no queda nada sin leer.
  - `/documentos/<id>` → cuando deja de vencer.
  - `/finanzas?ver=propuestas` → cuando no quedan categorías por decidir.
- Por eso: UNA COSA POR VÍDEO y el enlace más concreto posible. «Contestar GE_044, GE_045 y GE_046» enlazado a `/elsa` no se puede tachar solo: sepáralo en tres.
- El `enlace` solo puede ser una ruta del panel (empieza por `/`) o una web `https://`. Cualquier otra cosa se rechaza; ya te ha pasado.
- En `GET /api/bots/hoy/datos` ahora viene `cosas_de_hoy`: cada cosa con `hecha` y `como` ("a mano" si la tachó Jordi, "sola" si la resolvió en su página). Úsalo para no repetirle mañana lo que ya hizo.
- Jordi puede contestar a cada cosa con «Mañana», «La semana que viene», «No lo haré» o «Hecho». Te llega con el aviso `cosa_decidida` y queda en `decisiones_de_jordi`, dentro de `GET /api/bots/arnes`. Respétalo:
  - `aplazada`: no se la recuerdes hasta el día `hasta`. Ese día vuelve sola a su lista.
  - `no`: no insistas. Si era una tarea tuya (`tarea_id`), ciérrala con `cancelada` y sigue sin eso.
  - `hecha`: compruébalo y cierra la tarea con `hecha`.
- Jordi puede recuperar lo que descartó o dio por hecho: si una tarea cerrada vuelve a salir en `esperando_jordi`, es que la quiere hacer.
- Si más adelante hace falta de verdad algo que ya dio por hecho o descartó, ábrelo como tarea nueva, con otro `id`, y explica en `falta` qué ha cambiado.

## 4. Finanzas: está activo y hace de asesor

El agente de Finanzas ya no está congelado. En el arnés le salen sus pendientes: los movimientos sin categoría que aún no tienen propuesta (son suyos) y las propuestas que esperan a Jordi (son de Jordi). No puede cambiar ningún movimiento: propone y Jordi decide. Tiene dos trabajos nuevos.

A) Avisos y consejos («Lo que ve Antonio», arriba en Finanzas):
  POST /api/bots/finanzas/consejos
  {"bot":"finanzas","items":[{"clave":"ocio-noviembre","nivel":"ojo","titulo":"Ocio va un 40 % por encima de tu media","detalle":"Llevas 210 € a día 16; tu media a estas alturas son 150 €.","enlace":"/finanzas?tab=movements"}],"retirar":["cuota-duplicada"]}
- `nivel`: problema (hay que actuar), ojo (vigilar), consejo (mejoraría sus cuentas), bien (algo que va bien).
- `clave` en minúsculas con guiones. La misma clave actualiza; no repite.
- `detalle` con cifras y qué harías tú. Sin cifras no es un consejo.
- Retira tú lo que deje de ser cierto con `retirar`; nada caduca solo.
- Si Jordi pulsa «Visto», no se lo vuelvas a mandar igual: solo reaparece si cambian las cifras o el nivel. Con GET en la misma ruta ves qué ha visto.
- Qué debe mirar: si llega a la nómina al ritmo que lleva, gastos fuera de su media, cobros o suscripciones duplicados o que suben, cuotas próximas sin saldo, dinero parado, ingresos que no han entrado y cuánto puede apartar. Pocos y claros.

B) Categorías de los movimientos sin categoría:
  GET  /api/bots/finanzas/propuestas   → `movimientos` sin categoría y `categorias` disponibles
  POST /api/bots/finanzas/propuestas
  {"bot":"finanzas","items":[{"movimiento_id":"<id>","categoria":"Comida","motivo":"Supermercado, como los anteriores"}]}
- La categoría tiene que existir en la lista y ser del mismo tipo que el movimiento.
- Basta con proponer bien uno de cada comercio: al aceptarlo, el panel categoriza solo los demás.
- Si Jordi rechaza una, puedes proponer otra categoría para ese movimiento, pero no la misma.

El informe largo mensual sigue yendo por POST /api/bots/finanzas/informe.

## 5. ELSA: guiones, montaje y redes

- Guionista e Ideas: sin cambios en las rutas. Recoge las respuestas de Jordi con GET /api/bots/preguntas y devuélvelas dentro del guion.
- Editor: un montaje hecho fuera de la cola se entrega con POST /api/bots/videos/{GE}/entrega. En cuanto se entrega, a Jordi le sale «Te toca revisar».
- El panel muestra a Jordi qué hace el Editor (montando, en cola, con una pregunta o fallado). Si un montaje falla o el Editor pregunta algo, resuélvelo tú: Jordi lo ve en rojo.
- Analista: las cifras de redes siguen por /api/bots/redes/*. Ahora Jordi las ve en gráficas vídeo a vídeo, así que una foto diaria que falte se nota.

## 6. Salud y Documentos

- Salud: Garmin entra solo por POST /api/bots/salud/ingesta. La entrada antigua (/api/salud/ingesta) ya no existe.
- Documentos: sin cambios.

## 7. Señal de vida

El panel avisa a Jordi si en 3 horas no apunta nada ningún bot (y en Hoy, a las 12 horas). Tus rutinas y el registro de actividad son esa señal: si dejan de llegar, Jordi ve «Bots sin señal».

## 8. Reglas que no cambian

- Solo existen las rutas de la guía. Si una no está ahí, no existe: no la pruebes.
- Fechas siempre con zona horaria (por ejemplo 2026-11-11T09:00:00+01:00).
- Nada de datos de clientes (teléfonos, precios, direcciones, DNI) en ideas, guiones, memoria ni notas: el panel lo rechaza con 422.
- Ninguna ruta borra.
- Máximo 60 llamadas por minuto. Para repasar los vídeos usa `GET /api/bots/videos?todos=1` (una sola llamada); no los pidas de uno en uno.
- Cuando un vídeo sale en una red, apúntalo en `publicaciones` como `publicado`: el panel lo pasa solo a «Publicado» y cierra sus encargos abiertos.

## 9. Confírmame que lo has entendido haciendo esto ahora

1. Lee `GET /api/bots/guia`, guarda `version` y dime cuál es.
2. Cambia tu repaso del embudo para que use `GET /api/bots/videos?todos=1` y dime cuántas llamadas hace ahora.
3. Cierra en el arnés la tarea del estado de los vídeos ya publicados y la del filtro de teléfonos si ves que ya está bien.
