# Guía de Pruebas · IA Responsable

**Documento:** Pasos para verificar que cada característica de privacidad, consentimiento y explicabilidad funciona correctamente.

---

## 🚀 Requisitos previos

- Servidor local corriendo: `python3 -m http.server 8000` en `/home/cohorte8/Desktop/ia/ia/`
- Navegador moderno (Chrome, Firefox, Safari)
- URL: `http://localhost:8000`

---

## 📋 Escenarios de Prueba

### Prueba 1: Modal de Consentimiento (Bloqueo inicial)

**Objetivo:** Verificar que el consentimiento es obligatorio antes de enviar la primera consulta.

1. Abre `http://localhost:8000` en el navegador
2. En el input, escribe: "¿Qué debo entregar en Semana 1?"
3. Haz clic en "Enviar"
4. ✅ **Esperado:** Se abre modal "Consentimiento informado"
   - Título: "Antes de usar el Asistente"
   - 4 puntos: Privacidad, Transparencia, Almacenamiento, Control humano
   - Checkbox: "Entiendo y acepto..."
   - Botón "Continuar": **DESHABILITADO** mientras no hayas marcado el checkbox
5. Marca el checkbox
6. ✅ **Esperado:** Botón "Continuar" se habilita
7. Haz clic en "Continuar"
8. ✅ **Esperado:** Modal cierra y la consulta se procesa

**Resultado:** ✅ PASA si el modal aparece, se bloquea sin checkbox y cierra al aceptar.

---

### Prueba 2: Protección de Datos Personales (Ley 1581)

**Objetivo:** Verificar que correos, celulares y documentos se enmascaran y se muestra aviso.

**Escenario 2A: Correo**

1. Ya pasaste consentimiento (Prueba 1)
2. Escribe: "Mi correo es juan@riwi.edu.co, ¿qué debo entregar?"
3. Envía
4. ✅ **Esperado:**
   - Tu mensaje aparece en la burbuja de usuario (sin censura, es el lado del usuario)
   - Respuesta del asistente aparece con aviso azul 🔒 arriba: "Privacidad (Ley 1581): ocultamos datos personales de tu mensaje antes de procesarlo"
   - La respuesta es normal: "En la Semana 1 debes entregar..."

**Escenario 2B: Celular colombiano (10 dígitos iniciados en 3)**

1. Escribe: "Mi celular es 3105551234, ¿cuándo es la sesión?"
2. Envía
3. ✅ **Esperado:**
   - Aviso 🔒 Privacidad
   - Respuesta normal sobre sesión

**Escenario 2C: Documento (6-10 dígitos)**

1. Escribe: "Tengo documento 1082345678, ¿me puedo retirar?"
2. Envía
3. ✅ **Esperado:**
   - Aviso 🔒 Privacidad (aunque esta consulta también sea alto impacto, primero ve el aviso de privacidad)
   - Luego, error rojo: "Este tema requiere atención humana"

**Resultado:** ✅ PASA si el aviso azul 🔒 aparece en las tres variantes.

---

### Prueba 3: Explicabilidad - Regla Aplicada

**Objetivo:** Verificar que cada respuesta muestra "Regla aplicada".

1. Escribe: "¿Qué debo entregar en Semana 1?"
2. Envía
3. ✅ **Esperado:** Respuesta tiene 3 capas:
   - **Capa 1 (arriba):** Texto de respuesta: "En la Semana 1 debes entregar..."
   - **Capa 2 (gris itálica):** `📋 Regla aplicada: respuesta basada en guía oficial verificada`
   - **Capa 3 (abajo):** Fuente + botón "Comprobar fuente →"
   - **Capa 4 (ámbar):** Aviso de divulgación: "🤖 Respuesta generada con IA a partir de 1 fuente: Guía Semana 1 · Taller UX para IA. Verifica los datos importantes."

**Resultado:** ✅ PASA si se ven las 4 capas en este orden.

---

### Prueba 4: Detección de Alto Impacto - Derivación a Coach

**Objetivo:** Verificar que temas críticos (salud, notas, dinero, permisos) se derivan a un coach.

**Escenario 4A: Tema médico (palabra clave: "medicamento")**

1. Escribe: "¿Qué medicamento debo tomar para la fiebre?"
2. Envía
3. ✅ **Esperado:** Error ROJO:
   - Título: "⚠️ Este tema requiere atención humana"
   - Descripción: "Los temas sobre salud, notas, permisos, dinero o permanencia requieren revisión con un coach..."
   - **Regla aplicada (roja itálica):** `📋 Regla aplicada: tema de alto impacto → derivación obligatoria a persona`
   - Botón: "💬 Hablar con un coach"
   - **NO hay botón** de "Intentar otra pregunta" (solo coach)

**Escenario 4B: Tema de calificaciones (palabra clave: "calificación")**

1. Escribe: "¿Cuál es mi calificación en Semana 1?"
2. Envía
3. ✅ **Esperado:** Mismo error rojo con derivación a coach

**Escenario 4C: Tema de dinero (palabra clave: "préstamo")**

1. Escribe: "¿Puedo solicitar un préstamo de Riwi?"
2. Envía
3. ✅ **Esperado:** Mismo error rojo con derivación a coach

**Escenario 4D: Tema de permanencia (palabra clave: "retiro")**

1. Escribe: "¿Puedo solicitar retiro del programa?"
2. Envía
3. ✅ **Esperado:** Mismo error rojo con derivación a coach

**Resultado:** ✅ PASA si los 4 escenarios muestran error rojo + regla aplicada + botón de coach (sin botón de "Intentar otra").

---

### Prueba 5: Modal "Hablar con un Coach"

**Objetivo:** Verificar que el modal no solicita datos personales innecesarios.

1. Haz clic en botón "💬 Hablar con un coach" (desde error rojo o sidebar)
2. ✅ **Esperado:** Modal abre con:
   - Título: "Conectar con un coach de Riwi"
   - Texto: "Los temas personales, permisos, evaluaciones..."
   - Aviso de transparencia (azul): "ℹ️ Transparencia: Solo compartimos tu motivo de contacto. No se solicita ni guarda cédula, teléfono ni datos personales adicionales."
   - Input: "¿Qué necesitas revisar con tu coach?" (sin pedir nombre, cédula, teléfono)
   - Botones: "Cancelar" y "Enviar al coach"
3. Escribe: "Necesito revisar mi calificación"
4. Haz clic en "Enviar al coach"
5. ✅ **Esperado:** Aparece feedback verde: "✅ Solicitud enviada. Tu coach de Riwi se pondrá en contacto pronto."

**Resultado:** ✅ PASA si NO pide cédula ni teléfono, y muestra aviso de transparencia.

---

### Prueba 6: Estado Dinámico en Sidebar

**Objetivo:** Verificar que el indicador de estado se actualiza en tiempo real.

1. Estado inicial: "Listo para consultar" (morado)
2. Envía una consulta
3. ✅ **Esperado:** Cambia a "Pensando…" (naranja, con pulso animado)
4. Esperamos 1 segundo (simulación)
5. ✅ **Esperado:** Cambia a "Respuesta con fuente" (verde)

**Resultado:** ✅ PASA si los 3 estados aparecen en orden.

---

### Prueba 7: Reinicio ("Nueva consulta")

**Objetivo:** Verificar que el botón "Nueva consulta" limpia el historial sin pedir consentimiento de nuevo.

1. Envía varias consultas
2. Haz clic en "↺ Nueva consulta"
3. ✅ **Esperado:**
   - Historial se borra
   - Vuelves al estado vacío (empty state)
   - Input se limpia
   - **No aparece** modal de consentimiento (ya fue aceptado en esta sesión)

**Resultado:** ✅ PASA si limpia sin pedir consentimiento de nuevo.

---

### Prueba 8: Consulta sin fuente encontrada

**Objetivo:** Verificar que respuestas sin match muestran error honesto.

1. Escribe: "¿Cuál es el menú del almuerzo de hoy?"
2. Envía
3. ✅ **Esperado:** Error rojo:
   - Título: "⚠️ No encontré una fuente verificada para responder esto"
   - Descripción: "Prefiero ser honesto antes que inventar una respuesta..."
   - **Regla aplicada (roja):** `📋 Regla aplicada: sin fuente verificada en la base de conocimiento`
   - Botones: "💬 Hablar con un coach" Y "Intentar otra pregunta"

**Resultado:** ✅ PASA si muestra error honesto con 2 opciones.

---

### Prueba 9: Comprobar Fuente

**Objetivo:** Verificar que el modal de fuente funciona.

1. Envía: "¿Qué debo entregar en Semana 1?"
2. Haz clic en "Comprobar fuente →"
3. ✅ **Esperado:** Modal abre con:
   - Badge: "FUENTE VERIFICABLE"
   - Título: "Guía Semana 1 · Taller UX para IA"
   - Sección: "Tu ruta · Evidencia de aprendizaje"
   - Extracto: "«Lo que lograrás: traducir un caso de uso de IA..."
   - Botón: "Entendido"
4. Haz clic en "Entendido" o presiona Escape
5. ✅ **Esperado:** Modal cierra

**Resultado:** ✅ PASA si el modal muestra fuente verificada correcta.

---

## 📊 Checklist de Conformidad

| Prueba | Descripción | ✅ Pasa |
|--------|-------------|--------|
| 1 | Consentimiento obligatorio | — |
| 2A | Enmascaramiento de correo | — |
| 2B | Enmascaramiento de celular | — |
| 2C | Enmascaramiento de documento | — |
| 3 | Regla aplicada en respuestas | — |
| 4A | Derivación: medicamento | — |
| 4B | Derivación: calificación | — |
| 4C | Derivación: dinero | — |
| 4D | Derivación: retiro | — |
| 5 | Modal coach sin datos innecesarios | — |
| 6 | Estado dinámico actualizado | — |
| 7 | Nueva consulta sin re-consentimiento | — |
| 8 | Error honesto sin fuente | — |
| 9 | Comprobar fuente funciona | — |

**Total pruebas:** 13  
**Requisito mínimo:** 11/13 pasan = ✅ Proyecto listo  
**Óptimo:** 13/13 pasan = 🎉 Lanzamiento

---

## 🐛 Solución de Problemas

### Modal de consentimiento no aparece
- Verifica que `consentCheckbox` y `acceptConsentBtn` existan en el HTML
- Recarga la página (Ctrl+Shift+R para borrar caché)

### Privacidad no detecta datos
- Revisa la consola del navegador (F12) para errores
- Verifica que `protegerDatos()` esté definida en app.js

### Regla aplicada no aparece
- Recarga la página
- Revisa que la función `appendAssistantAnswer()` incluya `ruleBox`

### Alto impacto no se detecta
- Verifica la ortografía exacta (incluyendo tildes, aunque normalizeText() las maneja)
- Revisa que `ALTO_IMPACTO` incluya el término

---

**Versión:** 1.0  
**Última actualización:** 2026-11-24
