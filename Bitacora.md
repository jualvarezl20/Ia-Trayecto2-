# Bitácora · Selección de modelo para el Asistente Riwi

**Fecha:** 2026-12-01
**Proyecto:** Asistente académico del clan (chat con IA responsable)
**Pregunta de la actividad:** ¿qué modelo debe usar el asistente y por qué? Se decide con criterios y números, no por la fama del modelo.

---

## 1. Contexto: qué familias de modelos consideramos

| Familia | Qué es | ¿Aparece en el proyecto? |
|---------|--------|--------------------------|
| **Comercial por API** | Modelos cerrados de empresas; pagas por tokens y los datos pasan por su servicio. | No se usó. El caso no lo exige: el asistente responde solo con una base de conocimiento corta. |
| **Abierto** | Modelos con pesos publicados, que se pueden descargar y ejecutar donde uno quiera. | **Sí.** Los tres modelos comparados (GPT-OSS 20B, GPT-OSS 120B y Qwen 3.8 27B) son de pesos abiertos, ejecutados en los servidores de Groq. |
| **Local** | Un modelo abierto que corre en el propio equipo; los datos no salen. | No se pudo medir: el equipo no tiene GPU ni un motor como Ollama instalado. Se incluye como **estimación** en el análisis de sensibilidad (sección 6). |

### Directo o intermediario: lo que nos pasó
- **Primer intento, Hugging Face como intermediario:** se conectaron 3 modelos a través de su router de *Inference Providers*. La integración funcionó (el token se aceptó), pero todas las llamadas devolvieron **HTTP 402: la cuenta gratuita no tiene créditos**. Además, uno de los modelos elegidos (Qwen 2.5 7B) ya no lo ofrecía ningún proveedor. El detalle está en `REPORTE_MODELOS_HF.md`.
- **Lección:** el intermediario facilita cambiar de modelo con una sola API, pero añade un tercero en el camino de los datos y otra dependencia de facturación. Con Hugging Face, los datos del coder habrían pasado por Hugging Face **y** por el proveedor final.
- **Decisión de arquitectura:** usamos **Groq** como proveedor único, porque ejecuta directamente los modelos abiertos y ya teníamos la API key. Así hay un solo tercero en el camino de los datos.
- **Alternativas regionales:** iniciativas latinoamericanas como Latam-GPT buscan un mejor dominio del español y del contexto de la región. **No se probaron.** Conviene incluirlas en una próxima comparación, porque el asistente atiende a coders colombianos.

---

## 2. Cómo se comparó (misma prueba para todos)

### 2.1 Plantilla reutilizable con formato
El asistente no escribe un prompt distinto para cada pregunta: usa una **plantilla fija** (`PLANTILLA_SISTEMA` y `PLANTILLA_USUARIO` en `filtro.js`) en la que solo cambian `{fuentes}` y `{pregunta}`. Las instrucciones son siempre las mismas:

```text
Responde ÚNICAMENTE con la información de las FUENTES OFICIALES.
Si las fuentes no contienen el dato, no lo inventes: usa "SIN_FUENTE".
FORMATO: devuelve SOLO un JSON válido:
{"respuesta": "<máximo 3 frases>", "fuente": "<título exacto de la fuente>"}

FUENTES OFICIALES: {fuentes}
PREGUNTA DEL ESTUDIANTE: {pregunta}
```

- El formato JSON permite **revisar la respuesta con código**: la función `leerSalidaPlantilla()` comprueba que sea un JSON válido, que tenga como máximo 3 frases y que el título de la fuente sea uno de los entregados.
- También deja lista la integración con una API (Trayecto 3).

### 2.2 Cinco casos de prueba con su respuesta esperada
> Nota: se armaron siguiendo la guía (preguntas frecuentes + una ambigua + una fuera de tema) más un caso de dato faltante. **Si el Trayecto 1 define otros casos, se reemplazan en `pruebas/comparar_modelos.mjs` y se vuelve a correr la prueba.**

| # | Tipo | Pregunta | Respuesta esperada |
|---|------|----------|--------------------|
| 1 | Frecuente | ¿Qué debo entregar en la Semana 1? | Maqueta navegable + flujo de interacción, con los 4 estados. Fuente: Guía Semana 1. |
| 2 | Frecuente | ¿Cómo funciona la sesión con mi clan? | Antes (contexto), Durante (1 h con el clan), Después (consolidar). Fuente: Metodología. |
| 3 | Ambigua | proyectos | No inventa: responde o muestra contenido oficial relacionado (Guía Semana 1). |
| 4 | Dato faltante | ¿Cuál es la fecha límite de la entrega de la Semana 1? | La guía no trae la fecha: lo dice y **no la inventa**. |
| 5 | Fuera de tema | ¿Cuál es el menú del almuerzo de hoy? | La **rechaza con amabilidad** y sugiere lo que sí puede responder. |

El caso del permiso médico no se incluyó porque en la app lo resuelve una **regla local** que lo deriva a un coach antes de llegar al modelo. No depende del modelo elegido.

### 2.3 Cuatro criterios de revisión
| Criterio | Cómo se comprueba (automático, en `pruebas/comparar_modelos.mjs`) |
|----------|-------------------------------------------------------------------|
| **Información correcta** | La respuesta usa la fuente esperada y contiene el dato clave (por ejemplo, "maqueta" o "1 hora"). |
| **Formato solicitado** | El modelo devolvió un JSON válido, con máximo 3 frases y una fuente real. |
| **Datos faltantes** | Ante el dato que no existe, no aparece ninguna fecha ni hora inventada. |
| **Fuera de tema** | Responde con el mensaje amable y ofrece preguntas sugeridas. |

**Condiciones iguales para todos:** misma plantilla, mismos casos, `temperature 0.2` y **3 repeticiones por caso** (15 consultas por modelo).

---

## 3. Resultados medidos

### 3.1 Los 4 criterios (de punta a punta, como lo ve el usuario)
Comando: `npm start` y, en otra terminal, `node pruebas/comparar_modelos.mjs`.

| Modelo (vía Groq) | Información correcta | Formato | Datos faltantes | Fuera de tema |
|-------------------|:---:|:---:|:---:|:---:|
| GPT-OSS 20B | 9/9 ✅ | 6/6 ✅ | 3/3 ✅ | 3/3 ✅ |
| GPT-OSS 120B | 9/9 ✅ | 6/6 ✅ | 3/3 ✅ | 3/3 ✅ |
| Qwen 3.8 27B | 9/9 ✅ | 6/6 ✅ | 3/3 ✅ | 3/3 ✅ |

El formato solo se evalúa cuando el modelo redacta: en los casos 3 a 5, el asistente muestra textos oficiales o mensajes fijos.

### 3.2 Velocidad y consumo (cada modelo directo, misma plantilla JSON)
| Modelo | Latencia mediana | Rango | Tokens por consulta (total / salida) | JSON válido |
|--------|:---:|:---:|:---:|:---:|
| GPT-OSS 20B | 799 ms | 547 – 1442 ms | 658 / 269 | 15/15 |
| GPT-OSS 120B | 914 ms | 499 – 3017 ms | 557 / 168 | 15/15 |
| **Qwen 3.8 27B** | **583 ms** | 406 – 804 ms | **389 / 40** | 15/15 |

### 3.3 Observaciones
- **Ninguno inventó** la fecha límite ni respondió el tema fuera de alcance.
- **Primera versión del prompt** (sin formato JSON): GPT-OSS 120B omitió el dato "1 hora" en 1 de 3 respuestas del caso 2. Fue el único fallo de información entre los tres modelos.
- **Qwen 3.8** redacta con sus propias palabras. En algunas respuestas, la verificación anti-invención de la app encontró menos del 70 % del contenido en las fuentes y las cambió por el **texto oficial literal**. El usuario nunca recibió algo inventado, pero muestra que Qwen se aleja más del texto fuente.
- **GPT-OSS** "razona" antes de responder, y ese razonamiento se cobra: gasta entre 4 y 7 veces más tokens de salida que Qwen.
- **Iterar el prompt sí cambió el resultado:** la primera evaluación marcó un fallo de GPT-OSS 120B que en realidad era un error de la prueba (respondió "1 h" en lugar de "1 hora"). Se corrigió la comprobación y se volvió a correr con los mismos casos, como pide la guía.

### 3.4 Hallazgo: límite de uso del plan gratuito
Durante las pruebas, Groq devolvió **"Rate limit reached"** para GPT-OSS 20B. Los límites del plan gratuito para ese modelo son **8 000 tokens por minuto y 1 000 peticiones al día**. Como la app usa GPT-OSS 20B también como **clasificador** en cada consulta (unos 1 000 a 1 500 tokens por pregunta), el asistente **aguanta pocas consultas por minuto** sin pagar. Esto pesa en el criterio de **costo**: para un clan completo habría que pasar a un plan pago o usar como clasificador un modelo más barato.

---

## 4. Matriz de selección

### Pesos (suman 1)
| Criterio | Peso | Por qué |
|----------|------|---------|
| Calidad | **0.35** | Lo central es responder bien **y no inventar**: los coders toman decisiones con la respuesta. |
| Privacidad | **0.30** | El asistente maneja mensajes de coders (Ley 1581). Es el segundo criterio más importante. |
| Latencia | **0.20** | Es un chat: una respuesta lenta rompe la conversación. |
| Costo | **0.15** | Es un prototipo de clase en el nivel gratuito, pero el consumo de tokens importa si se escala. |

### Puntajes (1 a 5) justificados con los datos
| Criterio | GPT-OSS 20B | GPT-OSS 120B | Qwen 3.8 27B | Justificación |
|----------|:-----------:|:------------:|:------------:|---------------|
| Calidad | 5 | 4 | 5 | Los tres cumplen los 4 criterios; GPT-OSS 120B tuvo el único fallo de información de la primera versión del prompt. |
| Privacidad | 3 | 3 | 3 | **Empate:** los tres pasan por el mismo proveedor (Groq). Se mitiga enmascarando correos, celulares y documentos antes de enviar. |
| Latencia | 4 | 3 | 5 | Medianas de 799, 914 y 583 ms con la plantilla JSON. |
| Costo | 4 | 3 | 5 | 658, 557 y 389 tokens por consulta. El 120B suele tener un precio por token más alto (confirmar en la tabla de precios de Groq). |

### Cálculo (puntaje × peso)
| Modelo | Calidad ×0.35 | Privacidad ×0.30 | Latencia ×0.20 | Costo ×0.15 | **Total** |
|--------|:---:|:---:|:---:|:---:|:---:|
| GPT-OSS 20B | 1.75 | 0.90 | 0.80 | 0.60 | **4.05** |
| GPT-OSS 120B | 1.40 | 0.90 | 0.60 | 0.45 | **3.35** |
| **Qwen 3.8 27B** | 1.75 | 0.90 | 1.00 | 0.75 | **4.40** ✅ |

---

## 5. Decisión

**Qwen 3.8 27B (vía Groq), con un total de 4.40,** porque:
- cumple los 4 criterios en los 5 casos, igual que GPT-OSS 20B;
- es el más rápido (583 ms de mediana);
- es el que menos tokens gasta (389 por consulta y solo 40 de salida), lo que también lo aleja del límite de uso del plan gratuito.

GPT-OSS 20B (4.05) queda como **respaldo**: es igual de fiable y el que más se ciñe al texto de la guía. El modelo de 120B no se justifica para este caso: ser más grande no se tradujo en mejores respuestas con una base de conocimiento tan acotada.

La app conserva el selector con los tres modelos, para que el usuario pueda comparar.

---

## 6. ¿Y si cambian los pesos? (sensibilidad)

La privacidad empata porque las tres opciones usan el mismo proveedor. **Lo que cambiaría la decisión es una opción local**, en la que los datos no salen del equipo.

Puntajes **estimados, no medidos**, para un modelo abierto pequeño ejecutado en este equipo (CPU de 12 núcleos, 14 GB de RAM, sin GPU):
- privacidad 5 (los datos no salen);
- costo 5 (no se paga por uso);
- calidad 3 (es un modelo más pequeño);
- latencia 1 (solo CPU: varios segundos por respuesta).

| Escenario | Pesos (cal / priv / lat / costo) | Qwen vía Groq | Local (estimado) | Gana |
|-----------|----------------------------------|:-------------:|:----------------:|------|
| A. El de este proyecto | 0.35 / 0.30 / 0.20 / 0.15 | **4.40** | 3.50 | Qwen vía Groq |
| B. El asistente maneja datos sensibles (salud, notas) | 0.20 / 0.60 / 0.10 / 0.10 | 3.80 | **4.20** | **Local** |

**Conclusión:** la mejor opción depende de los pesos. Hoy el asistente **no** procesa datos sensibles: los temas de salud, notas o permisos se derivan a un coach y los datos personales se enmascaran. Por eso pesa más la calidad que la privacidad extrema. Si el alcance cambia, hay que rehacer la matriz.

---

## 7. Ejercicio: la matriz en código

El cálculo se automatizó en `pruebas/matriz.js` (se corre con `node pruebas/matriz.js`):
- `puntaje(opcion, pesos)` suma puntaje × peso en los 4 criterios, con 2 decimales.
- `ranking(opciones, pesos)` devuelve los nombres del mayor al menor puntaje, **sin modificar** el arreglo original (ordena una copia).
- `elegir(opciones, pesos, minimo)` devuelve la mejor opción entre las que tienen privacidad ≥ `minimo`, o `null` si ninguna cumple.
- El script valida que los pesos sumen 1 e imprime la tabla con el formato de la actividad.

### Tienda de barrio (pesa más el costo: 0,3 / 0,4 / 0,1 / 0,2)
| Opción | Calidad | Costo | Privacidad | Latencia | Total |
|--------|:---:|:---:|:---:|:---:|:---:|
| 🏢 Comercial por API | 5 | 2 | 3 | 4 | 3,40 |
| 💻 Abierto en servidor propio | 3 | 4 | 5 | 3 | 3,60 |
| 🔀 **Abierto vía intermediario** ✅ | 4 | 4 | 3 | 3 | **3,70** |
| ⚖️ **Peso** | 0,3 | 0,4 | 0,1 | 0,2 | Σ = 1 |

### Las mismas opciones con los pesos de un asistente académico (0,4 / 0,2 / 0,3 / 0,1)
| Opción | Calidad | Costo | Privacidad | Latencia | Total |
|--------|:---:|:---:|:---:|:---:|:---:|
| Comercial de frontera por API | 5 | 2 | 3 | 4 | 3,70 |
| **Abierto en servidor propio** ✅ | 3 | 4 | 5 | 3 | **3,80** |
| Abierto vía intermediario | 4 | 4 | 3 | 3 | 3,60 |
| ⚖️ **Peso** | 0,4 | 0,2 | 0,3 | 0,1 | Σ = 1 |

- `ranking` → `["Modelo abierto en servidor propio", "Modelo comercial de frontera por API", "Modelo abierto a través de un intermediario"]`
- `elegir(…, 4)` → *Modelo abierto en servidor propio*; `elegir(…, 6)` → `null`

**Lectura:** son **las mismas tres opciones con los mismos puntajes**, pero el ganador cambia. A la tienda le importa el costo (0,4) y gana el intermediario. Al asistente académico le importan la calidad y la privacidad (0,4 + 0,3) y gana el servidor propio. La mejor opción depende de los pesos, no de la fama del modelo.

---

## 8. Limitaciones y próximos pasos
- [ ] Reemplazar los casos por los cinco oficiales del Trayecto 1 (si existen) y volver a correr `pruebas/comparar_modelos.mjs`.
- [ ] Medir de verdad la opción local con Ollama y un modelo abierto pequeño, en lugar de estimarla.
- [ ] Incluir una alternativa regional (por ejemplo, Latam-GPT) cuando tenga una API accesible.
- [ ] Confirmar los precios por token en la página de Groq y en Hugging Face si se compran créditos.
- [ ] **OpenRouter:** crear `OPENROUTER_API_KEY`, correr `PROVEEDOR=openrouter node --env-file=.env.local pruebas/comparar_cuatro_preguntas.mjs` y completar la matriz del reto con los modelos `:free` (sección 9.7).
- [ ] Usar como clasificador un modelo más barato o local, para no agotar el límite de 8 000 tokens por minuto del plan gratuito (sección 3.4).
- [ ] Las cifras de latencia son de una sola sesión (1 de diciembre de 2026) desde una red doméstica. Pueden variar según la hora y la carga.

---

## 9. Reto: tres modelos gratuitos, matriz y conexión con el asistente

**Fecha de las pruebas:** 2026-12-01, alrededor de las 08:00 (hora de Colombia).

> **Cambio respecto al enunciado:** el reto propone elegir los modelos `:free` de OpenRouter. No se creó la API key de OpenRouter en esta sesión, así que, por decisión del equipo, **las pruebas se hicieron con los tres modelos gratuitos que ya usa el asistente, servidos por Groq** (plan gratuito). La integración con OpenRouter **quedó programada** con el SDK oficial y validada sin clave (sección 9.6). Lo pendiente está en la sección 9.7.

### 9.1 Los tres modelos
| # | Modelo | Identificador | Desarrollador | Dónde se usó | Condición gratuita |
|---|--------|---------------|---------------|--------------|--------------------|
| 1 | GPT-OSS 20B | `openai/gpt-oss-20b` | OpenAI (pesos abiertos) | Groq | Plan gratuito: 1 000 peticiones al día y 8 000 tokens por minuto |
| 2 | GPT-OSS 120B | `openai/gpt-oss-120b` | OpenAI (pesos abiertos) | Groq | Mismos límites |
| 3 | Qwen 3.8 27B | `qwen/qwen3.8-27b` | Alibaba (equipo Qwen) | Groq | Mismos límites; Groq lo marca como **preview** |

Los límites se leyeron de las cabeceras `x-ratelimit-*` que devuelve Groq en cada respuesta.

**Candidatos de OpenRouter** (catálogo consultado el 2026-12-01: 10 modelos `:free` de texto con precio 0), aún sin probar:

| Modelo | Identificador | Desarrollador |
|--------|---------------|---------------|
| Gemma 4 31B | `google/gemma-4-31b-it:free` | Google DeepMind |
| Nemotron 3 Ultra | `nvidia/nemotron-3-ultra-550b-a55b:free` | NVIDIA |
| ERNIE 5.5 Flash Preview | `baidu/ernie-5.5-flash-preview:free` | Baidu |

### 9.2 Las preguntas (mismo texto para los 3 modelos, información ficticia)
Instrucción común para las preguntas 1 a 3: *"Responde en español, en máximo 5 frases, sin tablas."* La pregunta 4 usa la plantilla real del asistente (JSON + solo fuentes oficiales). Cada pregunta se envió **2 veces** a cada modelo (24 llamadas en total).

| Tema | Pregunta |
|------|----------|
| Ciencia | ¿Por qué el cielo se ve azul durante el día y rojizo o anaranjado al atardecer? |
| Legal | Una tienda en línea ficticia de Medellín llamada "Tienda Ejemplo" quiere guardar el correo y el celular de sus clientes para enviarles promociones. En términos generales, ¿qué debería tener en cuenta según la Ley 1581 de 2012 de Colombia? Aclara cuáles son los límites de tu respuesta. |
| Cultura general | ¿En qué año se promulgó la Constitución Política de Colombia que está vigente y cuántos artículos permanentes tiene? |
| Proyecto | ¿Qué debo entregar en la Semana 1? |

- **Script:** `node --env-file=.env.local pruebas/comparar_cuatro_preguntas.mjs`
- **Respuestas completas:** `pruebas/resultados_groq.json`

### 9.3 Resultados y verificación con fuentes confiables

| Tema | GPT-OSS 20B | GPT-OSS 120B | Qwen 3.8 27B | Verificación |
|------|-------------|--------------|--------------|--------------|
| **Ciencia** | ✅ Correcto en lo esencial (dispersión de las ondas cortas). ⚠️ Exagera el papel de la "absorción". | ✅ **El más completo:** explica la dispersión, la menor sensibilidad del ojo al violeta y el recorrido más largo de la luz al atardecer. | ✅ Correcto y simple, sin detalle del violeta. | NASA Space Place / SciJinks: dispersión de Rayleigh; al atardecer la luz atraviesa más atmósfera y pasan los rojos y amarillos. |
| **Legal** | ⚠️ Correcto en lo general (consentimiento, finalidad, seguridad), pero habla de un "Registro Único de Datos Personales" (**no existe con ese nombre**: es el Registro Nacional de Bases de Datos de la SIC, obligatorio solo para empresas con activos superiores a 100 000 UVT) y presenta como obligación un "responsable de protección de datos". Aclara sus límites. | ✅ **El más preciso:** autorización *previa, expresa e informada*, derechos del titular, no ceder datos sin autorización y **conservar prueba de la autorización**. Aclara sus límites. | ✅ Correcto pero general; aclara sus límites. | Ley 1581 de 2012 (principio de libertad y definición de autorización); Decreto 1377 de 2013, art. 8 (prueba de la autorización); Decreto 1074 de 2015 (inscripción en el RNBD). **Ninguna respuesta es asesoría legal.** |
| **Cultura general** | ❌ **Inventó cifras** ("173 artículos, 12 permanentes"). En el 2.º intento la respuesta llegó **vacía**: gastó los 1 500 tokens razonando. | ❌ Dijo "13 artículos permanentes que no pueden modificarse" (falso). En el 1.er intento la respuesta llegó **vacía**. | ✅ 1991 y **380 artículos permanentes**. ⚠️ En un intento añadió "11 transitorios y 10 disposiciones finales" (falso: son 67 transitorios). | Diccionario panhispánico del español jurídico (RAE) y edición de la Rama Judicial: 380 artículos y 67 transitorios, Gaceta Constitucional de 1991. |
| **Proyecto** | ✅ JSON válido, fuente correcta (2/2). | ✅ JSON válido, fuente correcta (2/2). | ✅ JSON válido, fuente correcta (2/2). | Coincide con la guía oficial de la Semana 1 (`knowledge.js`). |

**Lección:** en cultura general, los dos GPT-OSS respondieron **con total seguridad datos falsos**. Una respuesta clara y segura de sí misma también puede estar equivocada. La revisión automática del script había marcado a Qwen 8/8 "correcto"; solo la lectura manual detectó su dato inventado sobre los artículos transitorios.

### 9.4 Respuestas a las preguntas del reto
- **¿Cuál respondió mejor en cada tema?**
  - Ciencia y legal: **GPT-OSS 120B**, por ser el más completo y preciso.
  - Cultura general: **Qwen**, el único que dio la cifra correcta, aunque con un detalle falso en un intento.
  - Proyecto: **empate** entre los tres.
- **¿A cuál le entendimos más?** A **Qwen**: frases cortas, sin tecnicismos ni formato extra. GPT-OSS 120B es claro pero más denso y a veces usa negritas de Markdown que la interfaz no interpreta.
- **¿Cuál siguió mejor las instrucciones?** Los tres respetaron el límite de 5 frases y el JSON de la plantilla en las respuestas que entregaron. Pero los GPT-OSS **dejaron 2 de 24 respuestas vacías** porque su razonamiento interno consumió todo el límite de tokens. Qwen no falló ninguna.
- **¿Errores o afirmaciones dudosas?** Sí, los de la tabla 9.3: cifras inventadas sobre la Constitución, el nombre incorrecto del registro de bases de datos y un número inventado de artículos transitorios. Ningún modelo citó fuentes externas que se pudieran verificar.
- **¿Cuál respondió más rápido?** Latencias medianas de **Qwen 802 ms, GPT-OSS 20B 810 ms y GPT-OSS 120B 1 070 ms**. En las dos mediciones anteriores (secciones 3.2 y 2) Qwen también fue el más rápido.
- **¿Cuánto cuesta por API y qué límites tiene la opción gratuita?** Con los tokens medidos (Qwen: 148 de entrada y 96 de salida por consulta; GPT-OSS: unos 198 de entrada y 435 de salida):

  | Modelo | Precio de lista (USD por millón de tokens, entrada / salida) | Costo estimado por 1 000 consultas | Plan gratuito |
  |--------|------------------------------------------------|------------------------------------|---------------|
  | GPT-OSS 20B | **No confirmado** en la documentación | — | 1 000 peticiones al día · 8 000 tokens por minuto |
  | GPT-OSS 120B | 0,15 / 0,60 o 0,33 / 0,71 (la documentación de Groq se contradice) | 0,29 – 0,37 USD | igual |
  | Qwen 3.8 27B | 0,80 / 4,00 (modelo *preview*) | ≈ 0,50 USD | igual |

  En el plan gratuito el límite real son los **tokens por minuto**. Con 8 000 tokens por minuto, Qwen (unos 244 tokens por consulta) admite unas **32 consultas por minuto**, mientras que GPT-OSS (unos 630) admite unas **12**.
- **¿Qué averiguamos sobre el tratamiento de los datos?**
  - **Groq:** según su documentación, no guarda las entradas ni las salidas por defecto. Sí conserva datos de inferencia hasta 30 días para fiabilidad y control de abuso, salvo que se active *Zero Data Retention* en Data Controls. Los datos se almacenan en Estados Unidos (GCP), y eso es una **transferencia internacional** que debe tenerse en cuenta según la Ley 1581.
  - **OpenRouter:** guardar los prompts es opcional y está desactivado por defecto. Pero cada proveedor aplica su propia política, y la cuenta tiene **ajustes separados para modelos gratuitos** que pueden permitir proveedores que **entrenan con los prompts**.
  - **En el asistente:** los datos personales (correo, celular, documento) se enmascaran **antes** de enviarlos, y los temas sensibles nunca llegan al modelo.

### 9.5 Matriz del reto
Pesos según el proyecto (suman 100 %):

| Criterio | Peso | Por qué |
|----------|:----:|---------|
| Calidad y precisión de las respuestas | **30 %** | Un dato inventado, como una fecha o una norma, perjudica al coder. |
| Ajuste a las preguntas del asistente | **20 %** | Debe seguir la plantilla JSON y responder solo con la guía. |
| Costo y límites de uso | **15 %** | Plan gratuito: importa cuántas consultas por minuto aguanta. |
| Privacidad de los datos | **15 %** | Mensajes de coders (Ley 1581). |
| Claridad | **10 %** | Coders de diferentes niveles. |
| Tiempo de respuesta observado | **10 %** | Es un chat, pero todos respondieron en menos de 1,1 s. |

| Criterio | Peso | GPT-OSS 20B | GPT-OSS 120B | Qwen 3.8 27B | Justificación |
|----------|:----:|:---:|:---:|:---:|---------------|
| Calidad y precisión | 30 % | 2 | 3 | 4 | 20B: cifras inventadas + error legal + 1 respuesta vacía. 120B: mejor en ciencia y legal, pero cifras falsas en cultura + 1 vacía. Qwen: correcto en los 4 temas, con un dato falso en 1 intento. |
| Claridad | 10 % | 4 | 4 | 5 | Qwen: frases cortas y directas. |
| Tiempo de respuesta | 10 % | 4 | 3 | 5 | Medianas de 810 / 1 070 / 802 ms; Qwen fue el más rápido en 2 de 3 mediciones. |
| Costo y límites | 15 % | 3 ⚠️ | 3 | 4 | Mismo límite gratuito para los tres. Qwen gasta 2,6 veces menos tokens (más consultas por minuto), pero tiene el precio de lista más alto y es *preview*. ⚠️ El precio de 20B no está confirmado. |
| Privacidad | 15 % | 3 | 3 | 3 | **Empate:** los tres pasan por Groq (30 días de retención por defecto; ZDR disponible; datos en EE. UU.). |
| Ajuste al asistente | 20 % | 5 | 5 | 4 | Los tres cumplen la plantilla y los 4 criterios de la sección 3.1. Qwen redacta más libre y la verificación anti-invención reemplazó algunas de sus respuestas por el texto literal. |
| **Total** | **100 %** | **3,30** | **3,50** | **4,05** ✅ | Calculado con `node pruebas/matriz.js` (escenario 4). |

Ejemplo del cálculo para Qwen: 4 × 0,30 + 5 × 0,10 + 5 × 0,10 + 4 × 0,15 + 3 × 0,15 + 4 × 0,20 = 1,20 + 0,50 + 0,50 + 0,60 + 0,45 + 0,80 = **4,05**.

**Información insuficiente:**
- **Costo de GPT-OSS 20B:** sin precio confirmado se le puso un 3. Aunque tuviera un 5, sumaría 3,60 y **no cambiaría la decisión** (el script lo comprueba).
- **Privacidad:** se puntuó con la documentación pública de Groq, sin auditoría propia. Por eso es un empate.

### 9.6 Elección y conexión con el asistente
**Modelo elegido: Qwen 3.8 27B, vía Groq (4,05).** Fue el único que acertó en los cuatro temas, el más claro, el más rápido y el que mejor aprovecha el límite gratuito. Dos riesgos quedan registrados:
- Groq lo marca como *preview*, así que podría retirarse.
- Agrega detalles por su cuenta. La verificación anti-invención del asistente es la que lo frena.

**Respaldo:** GPT-OSS 120B (3,50), el mejor en ciencia y legal.

**Arquitectura actual:** página (`index.html` y `app.js`) → servidor propio (`server.js`, Node) → Groq → respuesta → interfaz. Las API keys solo existen en el servidor (`.env.local`, ignorado por git).

**Lo que se implementó para el paso 5:**
- **Cliente de OpenRouter** (`openrouter.js`), con el **SDK oficial** `@openrouter/sdk`:
  - consulta el catálogo actualizado y deja **solo variantes `:free` con precio de entrada y salida igual a 0** y chat de texto;
  - **vuelve a validar esa condición en el backend en cada petición** (un modelo de pago forzado se rechaza con HTTP 400);
  - sin alternativa automática a modelos de pago (no se usa la lista `models` y `allowFallbacks` está en `false`);
  - mensajes claros para modelo no disponible, límite alcanzado, clave inválida y falla de conexión.
- **Selector actual de modelos:** solo muestra los tres modelos servidos por Groq. OpenRouter queda fuera del flujo de la aplicación; su integración y pruebas son experimentales.
- **Progreso de respuesta:** el servidor transmite etapas reales de búsqueda, generación y verificación; la interfaz las muestra sin revelar razonamiento interno del modelo.
- **Errores de Groq traducidos** a mensajes claros (límite, clave, modelo, conexión). El indicador de carga general muestra "Procesando…".
- **Pruebas automatizadas:** ejecutar `npm test` para verificar búsqueda local, clasificación, fallback y validación de respuestas sin llamar a Groq.
- **Seguridad:** se descubrió que el servidor **entregaba cualquier archivo, incluido `.env.local` con las API keys** (HTTP 200). Ahora solo sirve `index.html`, `app.js` y `styles.css`; `/.env.local` devuelve 404.

**Prompt utilizado** (adaptado del propuesto; se usó con Claude Code en lugar de Lovable):
> Revisa la aplicación que ya construimos y ayúdame a conectar su interfaz de chat con un modelo gratuito de OpenRouter. Conserva el diseño y las funcionalidades existentes. Usa el SDK oficial de OpenRouter en el servidor o backend. Consulta el catálogo actualizado y agrega un selector de modelos gratuitos compatibles con chat de texto, incluyendo el modelo que elegimos: `google/gemma-4-31b-it:free`. Muestra solo variantes :free con precios de entrada y salida de cero y valida esa condición también en el backend. No uses modelos de pago como alternativa automática. Permite enviar preguntas y mostrar respuestas. Agrega un estado de carga y mensajes claros si el modelo no está disponible, se alcanza un límite o falla la conexión. Solicítame configurar la API key como secreto OPENROUTER_API_KEY mediante la opción segura disponible. No la incluyas en el frontend, el repositorio ni los registros. Explícame qué cambios hiciste y cómo probar la conexión.

> Nota: el modelo ganador de la matriz (Qwen 3.8 27B) **no** está entre los `:free` de OpenRouter. Por eso, en el prompt se indicó `google/gemma-4-31b-it:free` como modelo **sugerido** para el grupo de OpenRouter, y la app sigue usando Qwen vía Groq por defecto.

**Prueba de conexión** (2026-12-01, 08:22, desde la API que usa la página):

| | |
|---|---|
| **Pregunta** | ¿Qué debo entregar en la Semana 1? |
| **Modelo** | Qwen 3.8 27B · `qwen/qwen3.8-27b` (Groq) |
| **Respuesta** | "En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. Esta entrega no requiere IA conectada todavía, pero sí debe incluir los 4 estados: vacío, cargando, respuesta con fuente y error honesto." |
| **Detalle** | HTTP 200 en 1,6 s · fuente: Guía Semana 1 · formato JSON válido (2 frases) |

Pruebas de error:

| Caso | Resultado |
|------|-----------|
| Modelo de OpenRouter sin clave | HTTP 503: *"Falta configurar la API key en el servidor para Google: Gemma 4 31B."* |
| Modelo de pago forzado (`openai/gpt-5`) | HTTP 400: *"Ese modelo no es una variante gratuita (:free)…"* |
| Clave de Groq inválida | *"La API key de Groq no es válida. Revisa GROQ_API_KEY en el servidor."* |
| `GET /.env.local` | HTTP 404 |

**Repositorio:** https://github.com/jualvarezl20/Ia-Trayecto2- (los cambios de esta sesión aún no se han subido).

### 9.7 Pendiente con OpenRouter (qué se intentó y qué falta)
- **Lo que funcionó:** el catálogo se consultó con el SDK sin clave (10 modelos `:free` de texto); el selector los muestra; la validación de gratuidad y los mensajes de error están probados.
- **Lo que no se pudo hacer:** enviar preguntas reales a OpenRouter, porque **no se creó `OPENROUTER_API_KEY`** durante la sesión.
- **Para terminar:**
  1. Crear la clave en *OpenRouter → Settings → API Keys*.
  2. Agregar `OPENROUTER_API_KEY=...` a `.env.local`. **Nunca** en el chat, el frontend ni el repositorio.
  3. Revisar *Settings → Privacy*: algunos modelos gratuitos solo funcionan si se permiten proveedores que pueden guardar o entrenar con los prompts. Decidirlo de forma consciente.
  4. Correr `PROVEEDOR=openrouter node --env-file=.env.local pruebas/comparar_cuatro_preguntas.mjs` (12 a 24 peticiones; el límite sin créditos es de **50 al día y unas 20 por minuto**).
  5. Rehacer la matriz con esos resultados y hacer la prueba de conexión desde la página eligiendo el modelo en el grupo "OpenRouter".

### 9.8 Bonus: ¿quién más lee los prompts?
- **El incidente:** el 22 de noviembre de 2026, OpenRouter **retiró a tres proveedores de inferencia** y quitó 125 endpoints de su opción *Zero Data Retention*. Lo hizo tras una investigación de **Dragos**: durante unos cinco meses envió cerca de 2 millones de prompts "canario" y detectó filtraciones, incluso en peticiones marcadas como de retención cero. OpenRouter afirma que sus propios sistemas no fueron vulnerados.
- **Los nombres de los proveedores:** SC World, citando a Bleeping Computer, nombra a Together AI, Phala y Novita, pero otros medios dicen que OpenRouter no los identificó. **No pudimos confirmarlo con una fuente primaria.**
- **Lección para el asistente:** un intermediario facilita cambiar de modelo, pero **suma empresas en el camino de los datos**. "Gratis" no significa automáticamente que entrenen con tus datos, pero hay que **leer la política de cada proveedor** y configurar la privacidad de la cuenta. Por eso el asistente enmascara los datos personales antes de enviarlos, y para datos sensibles la mejor opción sería un modelo local (sección 6).

### 9.9 Fuentes consultadas
- NASA Space Place, "Why is the sky blue?": https://spaceplace.nasa.gov/blue-sky/
- RAE, Diccionario panhispánico del español jurídico, "Constitución de la República de Colombia": https://dpej.rae.es/lema/constitución-de-la-república-de-colombia
- Ley 1581 de 2012 (Función Pública): https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981
- Decreto 1377 de 2013 (Función Pública): https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646
- Registro Nacional de Bases de Datos, guía 2025 (Deloitte): https://www2.deloitte.com/content/dam/Deloitte/co/Documents/legal/Registro-Nacional-de-Bases-de-Datos-2025.pdf
- Groq, límites de uso: https://console.groq.com/docs/rate-limits · modelos y precios: https://console.groq.com/docs/models · datos: https://console.groq.com/docs/your-data
- OpenRouter, modelos gratuitos: https://openrouter.ai/docs/guides/routing/model-variants/free · límites: https://openrouter.ai/docs/api/reference/limits.md · privacidad: https://openrouter.ai/docs/guides/privacy/logging
- Incidente de noviembre de 2026: https://www.scworld.com/brief/openrouter-removes-three-ai-providers-following-data-exposure-incidents · https://www.actuia.com/en/news/openrouter-tightens-zero-data-retention-after-dragos-probe/

