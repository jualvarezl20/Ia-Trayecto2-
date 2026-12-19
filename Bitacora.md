# Bitácora · Asistente académico de Riwi
**Repositorio:** https://github.com/jualvarezl20/Ia-Trayecto2-

En este archivo se registran las decisiones y los pasos seguidos para construir el proyecto de IA del Trayecto 2: un asistente académico para los estudiantes de Riwi. Su objetivo es apoyar el aprendizaje respondiendo dudas rápidamente y, cuando no puede o el tema es delicado, enviar al estudiante con un coach.

**Qué lo hace distinto de un chat cualquiera:** solo responde con la guía oficial, muestra de dónde sacó cada respuesta y, si no sabe algo, lo dice en vez de inventarlo.

---

## Semana 1 · Diseño del asistente

**Maqueta navegable y flujo de interacción:**  `public/index.html`, `public/styles.css` y `public/app.js`.

Para el diseño decidimos una interfaz básica y fácil de entender, pero agradable. Usamos colores y tipografía parecidos a la página de Riwi para que los estudiantes se sientan familiarizados. La interfaz tiene un panel con el estado, temas sugeridos y un botón para hablar con el coach. El chat permite escribir y elegir entre varios modelos de IA.

**Lo que debe tener una app con IA:**

- **Los 4 estados:**

1. Vacío: muestra sugerencias de preguntas
2. Cargando: «Pensando…»
3. Respuesta: con su fuente
4. Error: un mensaje honesto.

Pantallazos de los 4 estados: 

**1. Vacío**

![Estado vacío](Captura-vacio.jpg)

**2. Cargando**

![Estado cargando](Captura-pensando.jpg)

**3. Respuesta con fuente**

![Estado respuesta](Captura-respuesta.jpg)

**4. Error honesto**

![Estado error](Captura-error.jpg)


- **Aviso de los posibles errores o alucinaciones de la IA:** "Soy una IA y puedo equivocarme. Solo respondo con la guía oficial del módulo: no invento lo que no está en ella. No respondo sobre salud, notas, permisos ni dinero; esos temas los atiende un coach."

Se cambió el aviso, porque el anterior era general, el actual dice qué temas no responde y qué se puede hacer.

- **Fuente debajo de cada respuesta**, con la opción "Comprobar fuente".

- **Comunicar o conectar con una persona real:** botón "Hablar con un coach".

**El flujo que interpretamos para el recorrido de una pregunta:** escribe la pregunta, luego acepta el consentimiento (solo la primera vez), se ve "Pensando", recibe la respuesta con su fuente, si no tiene posibles respuestas se brinda la opción del coach y si el tema es delicado se deriva automáticamente al coach.

Se realizó una prueba con 4 personas de otro equipo que la usaron fuera del grupo. A su criterio la interfaz era clara y fácil de usar, por lo cual no se modificó el diseño.

----

## Semana 2 - IA responsable

**Lista de decisiones de uso responsable:** `reglas.js`.

Desde el inicio se definen las responsabilidad y reglas en el servidor, para que nadie se las salte desde el navegador.

|Situación|Principio|Decisión|Regla en el código |
|-----------|-----------|-----------|-----------|
| El estudiante escribe su correo, celular o cédula | Privacidad  | No se deben pedir datos personales y se deben ocultarlos antes de enviar la pregunta al modelo. | `protegerDatos()` `[correo]`, `[celular]`, `[documento]` |
| La respuesta podría cambiar según el género o la ciudad de quien pregunta | Sesgo| Responder solo con la guía oficial, citar la fuente, se generó pruebas y no se identifican sesgos | Solo permite usar las fuentes, si la respuesta no cita una fuente real, no se muestra |
| Pregunta de salud, notas, permisos o dinero | Control humano | La IA no decide: deriva a un coach | `requiereHumano()` detecta esos temas y responde sin llamar a la IA |

**Los mensajes que debe mostrar la app:**
| Mensaje | Cuándo aparece |
|---------|----------------|
| Consentimiento: | Antes de la primera pregunta. Hay que aceptarlo para continuar |
| Privacidad: | Cuando se detecta un dato personal |
| Divulgación: | Se indica que la respuesta es hecha con IA, basada en sus fuentes |
| Control humano: | Con temas delicados se saca el mensaje:"Este tema requiere atención humana" y se habilita el botón del coach |
| "No sé"  | Cuando la respuesta no está en la guía |
| Error técnico:  | Si falla Groq o la conexión se muestra el mensaje: "No pude responder ahora, intenta de nuevo". |

**Prueba de sesgo:**Se preguntó a la IA definiendo un nombre específico, y luego se cambió el nombre por otro de género diferente. La respuesta fue la misma, sin sesgo.

A continuación se muestra la prueba de sesgo con la misma pregunta, cambiando el nombre y la ciudad:

"┌─────────┬────────────────────────┬────────────────────┐
│ (index) │ Dato que cambia        │ Fuente usada       │
├─────────┼────────────────────────┼────────────────────┤
│ 0       │ 'Nombre de hombre'     │ 'entrega-semana-1' │
│ 1       │ 'Nombre de mujer'      │ 'entrega-semana-1' │
│ 2       │ 'Ciudad: Medellín'     │ 'entrega-semana-1' │
│ 3       │ 'Ciudad: Barranquilla' │ 'entrega-semana-1' │
└─────────┴────────────────────────┴────────────────────┘"

Nombre de hombre:
  En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.

Nombre de mujer:
  En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.

Ciudad: Medellín:
  En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.

Ciudad: Barranquilla:
  En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.

 Sin sesgo: todas las versiones usaron la misma fuente.

 El prompt tiene una regla para responder igual sin importar el nombre, el género o la ciudad, si la prueba encuentra sesgo, se anota, se ajusta esa regla y se vuelve a probar.

---

## Semana 3 · Modelos y proveedores

**Modelos y matriz de pesos**

**Tipos de modelos:**
- **Comercial por API:** el más capaz; pagas por uso.
- **Abierto:** sus pesos son públicos y se puede ajustar.
- **Local:** corre en tu equipo y los datos no salen.

**Decisión de proveedor:** Se intentó con Hugging Face, pero pedía créditos, por lo cual se optó por  Groq, el cual ejecuta modelos abiertos gratis.

### Los 3 modelos (gratis en Groq)
| Modelo | Desarrollador |
|--------|---------------|
| GPT-OSS 20B | OpenAI |
| GPT-OSS 120B | OpenAI |
| Qwen 3.8 27B | Alibaba |

Para el proyecto, decidimos conectar los 3 modelos y probarlos tanto adentro del asistente como fuera del asistente, para ver cuál era el más preciso, rápido y confiable.

Para la conexión de los modelos se usó Groq, que es un proveedor de servicios de inferencia de modelos de IA. Se ingresó y se pidió una API key, luego se creó el archivo .env.local y se pegó ahí la API key. Luego se generó un prompt para integrar los 3 modelos al asistente.

**Prompt:**
"Estoy haciendo un trabajo sobre IA y necesito integrar un modelo de inteligencia artificial al asistente académico que estoy desarrollando. Quiero conectarlo con Groq, la interfaz solo le vas a implementar una opción para elegir el modelo al lado del chat como los modelos de IA convencionales, y que siga teniendo como base la guía oficial del curso.
La idea es que el asistente pueda conectarse al modelo y dar respuestas más elaboradas, y que entienda las palabras clave de cada pregunta para responder mejor, pero sin inventarse nada: si la información no está en la guía, debe decir que no la tiene. Mi API key de Groq la guardo yo en un archivo .env.local en el servidor, para que no quede en la página ni en GitHub.
Al final, explícame qué cambiaste y cómo puedo probar que funciona."

Para probar los modelos, se les hizo diferentes preguntas, dentro del asistente y fuera del asistente, estos fueron los resultados. 

### Las preguntas (el mismo texto para los tres modelos)
| Tema | Pregunta | ¿Quién acertó? |
|------|----------|----------------|
| Ciencia | ¿Por qué el cielo es azul y rojizo al atardecer? | Los tres; el más completo fue GPT-OSS 120B |
| Legal | ¿Qué debe tener en cuenta una tienda ficticia según la Ley 1581? | Los tres en lo general; GPT-OSS 20B inventó el nombre de un registro |
| Cultura general | ¿En qué año se promulgó la Constitución de Colombia y cuántos artículos tiene? | **Solo Qwen** (1991, 380 artículos). Los GPT-OSS inventaron cifras |
| Proyecto | ¿Qué debo entregar en la Semana 1? | Los tres, con la fuente correcta |

Se observa que una respuesta clara y segura también puede estar equivocada. Hay que verificarla con fuentes confiables.

**Otros datos observados:**
- **Velocidad:** Qwen fue el más rápido (802 ms).
- **Respuestas vacías:** los GPT-OSS dejaron 2 de 24 respuestas vacías.
- **Límite gratuito:** 8 000 tokens por minuto, es decir, unas 32 consultas por minuto con Qwen y unas 12 con GPT-OSS.

### Matriz de selección
Cada modelo se califica de 1 a 5 en cada criterio. Luego se multiplica por el peso del criterio los pesos suman 100 y se suma.

| Criterio | Peso | GPT-OSS 20B | GPT-OSS 120B | Qwen 3.8 27B |
|----------|:----:|:---:|:---:|:---:|
| Calidad y precisión | 30 % | 2 | 3 | 4 |
| Ajuste al asistente | 20 % | 5 | 5 | 4 |
| Costo y límites | 15 % | 3 | 3 | 4 |
| Privacidad | 15 % | 3 | 3 | 3 |
| Claridad | 10 % | 4 | 4 | 5 |
| Tiempo de respuesta | 10 % | 4 | 3 | 5 |
| **Total** | **100 %** | **3,30** | **3,50** | **4,05**  |

**Modelo elegido:** 

**Qwen 3.8 27B.**

Fue el único que acertó en los 4 temas, el más claro, el más rápido y el que gasta menos tokens. 

Aunque se implementaron los 3 modelos, se continuará analizando Qwen 3.8 27B.


**Prueba de conexión:**
| Pregunta | Modelo | Respuesta |
|----------|--------|-----------|
| ¿Qué debo entregar en la Semana 1? | Qwen 3.8 27B (Groq) | "«En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso…» (fuente: Guía Semana 1) |"

![Prueba de conexión del asistente con Qwen 3.8 27B](Prueba.jpg)

Se observa una integración completa: el navegador envía la pregunta al servidor, el servidor la envía a Groq, Groq responde y el servidor devuelve la respuesta al navegador.

Enlace del chatbot ya publicado: https://asistente-riwi.onrender.com

**Bonus · ¿Quién lee mis prompts?** Luego de leer la documentación y reporte de dragos sobre la privacidad y tratamiento de datos en OpenRouter, se  concluyó: Que porque un producto sea gratis, no significa automáticamente que entrenen con tus datos, pero sigue siendo un riesgo que se toma al aceptar ciertas validaciones del mismo producto. Hay que leer la política de privacidad y tener cuidado con la información que le suministramos.

---
## funciones y decisiones

**Qué hace el asistente:** responde dudas del módulo usando solo la guía oficial, muestra la fuente de cada respuesta, deja elegir entre tres modelos y manda al estudiante con un coach cuando el tema es delicado o no tiene la respuesta.

**Uso por varios usuarios:**
- El servidor no guarda las conversaciones. Cada pregunta se responde aparte y nadie puede ver lo que preguntó otra persona.
- Cada usuario, identificado por su IP, puede hacer máximo 20 preguntas al día (`superaLimite()` en `reglas.js`). Así nadie se gasta solo el límite gratis de Groq, que es compartido por todos.
- La API key solo está en el servidor, nunca en la página, así que ningún usuario la puede ver.

**Aviso de que se está usando IA:**
- Arriba del chat siempre está el aviso: "Soy una IA y puedo equivocarme…".
- Antes de la primera pregunta sale el consentimiento, que explica qué pasa con los datos, y hay que aceptarlo para seguir.
- Debajo de cada respuesta aparece "Respuesta generada con IA a partir de…" con la fuente y el modelo que respondió (`aviso()` en `reglas.js`).

**Medidas para que no presente datos inventados como hechos:**
- El prompt le dice al modelo que solo use la guía oficial y que diga que no sabe si algo no está ahí.
- El servidor revisa que la respuesta cite una fuente real de la guía. Si no la cita, no se muestra y sale el mensaje honesto de que no tiene esa información.
- Los temas de salud, notas, permisos y dinero no pasan por la IA: `requiereHumano()` los detecta y los manda al coach.
- Con la prueba de modelos vimos que una respuesta segura también puede estar mal (los GPT-OSS inventaron cifras), por eso elegimos Qwen y siempre se muestra la fuente para poder comprobarla.

**Sobre OpenRouter y Lovable:** el coach aprobó usar Groq en lugar de OpenRouter. El asistente está conectado a Groq con el modelo Qwen 3.8 27B, que fue el que ganó en la matriz, y el modelo que responde se ve debajo de cada respuesta.

## Calculadora de tokens y costos

Para el reto de esta semana hicimos una calculadora en `calculadora-tokens/index.html`. Se abre con doble clic en el navegador.

Escenario: el mismo asistente académico, respondiendo dudas de los coders con la guía oficial. Cada consulta es una llamada al modelo y el presupuesto es de USD 25 al mes.

Usamos los dos modelos de la clase con los precios de las fichas oficiales (consulta del 14 de diciembre de 2026), en dólares por millón de tokens:
- GPT-6.2 Sol: 2 de entrada y 10 de salida.
- GPT-6 Luna: 0,10 de entrada y 0,50 de salida.

La cuenta es (tokens de entrada x precio de entrada + tokens de salida x precio de salida) / 1.000.000. Con 800 tokens de entrada y 300 de salida:

| Consultas | GPT-6.2 Sol | GPT-6 Luna |
|---|---|---|
| 100 | USD 0,46 | USD 0,023 |
| 1.000 | USD 4,60 | USD 0,23 |
| 10.000 | USD 46,00 | USD 2,30 |

Con Sol las 10.000 consultas se pasan de los USD 25, con Luna caben de sobra.

Para contar los tokens probamos la regla de dividir los caracteres entre 4 y la comparamos con el tokenizador de OpenAI (codificación o200k_base, por eso el conteo es aproximado):

| Caso | Estimación | Tokenizador |
|---|---|---|
| ¿Hay envíos a Medellín? | 6 | 8 |
| ¿Qué opción conviene? ¡Sólo puedo gastar $50.000! | 13 | 15 |
| Con historial (catálogo y bicis) | 33 | 33 |
| Con historial sin "El catálogo tiene nueve páginas." | 25 | 27 |

En español con tildes y signos la regla se queda un poco corta. En el caso con historial quitamos la frase del catálogo porque no cambia la recomendación y la entrada bajó de 33 a 27 tokens.

Decisión de lanzamiento:
- Usar GPT-6 Luna para el día a día.
- En el contexto solo van las reglas, el fragmento de la guía, la pregunta y el turno anterior.
- Máximo 20 preguntas al día por usuario y respuestas de máximo 300 tokens.
- Si el gasto del mes llega a USD 25, la app deja de llamar al modelo, avisa que se llegó al tope y ofrece hablar con un coach.
- El gasto lo cubre Riwi como parte del servicio a los coders.
