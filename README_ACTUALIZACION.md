# Asistente Académico de Riwi · Actualización IA Responsable

**Versión:** 2.0  
**Fecha:** 2026-11-24  
**Estatus:** ✅ Listo para usar

---

## 📋 Resumen de Cambios

El Asistente Académico de Riwi ha sido completamente actualizado para cumplir con principios de **IA Responsable**, **privacidad (Ley 1581 de 2012)**, **consentimiento informado** y **explicabilidad**. Mantiene la experiencia visual limpia y profesional (Tailwind CSS, paleta Riwi, fuente Ubuntu).

---

## ✨ Nuevas Características Implementadas

### 1. 🔒 Privacidad (Ley 1581 de 2012)

**Función:** `protegerDatos(texto)`

- **Enmascaramiento automático** de:
  - Correos: `ejemplo@domain.com` → `[correo]`
  - Celulares colombianos: `3105551234` (10 dígitos iniciados en 3) → `[celular]`
  - Documentos: `1082345678` (6-10 dígitos) → `[documento]`
- **Aviso de transparencia** en cada respuesta: 🔒 "Privacidad (Ley 1581): ocultamos datos personales de tu mensaje antes de procesarlo"
- **Sin almacenamiento** de conversaciones
- Los datos se protegen **antes de procesar la consulta**

**Ubicación:** `app.js`, línea ~120 (función `protegerDatos()`)

---

### 2. ✅ Consentimiento Informado

**Bloquea:** Primera consulta hasta que el usuario acepte

- Modal con 4 puntos clave:
  1. 🔒 Privacidad (Ley 1581)
  2. 🤖 Transparencia (cada respuesta cita fuente)
  3. 📊 Almacenamiento (no se guardan conversaciones)
  4. 👤 Control humano (derivación a coach en temas críticos)
- Checkbox obligatorio: "Entiendo y acepto..."
- Botón "Continuar" deshabilitado hasta marcar checkbox
- **Una sola vez por sesión** (no se pide al reiniciar)

**Ubicación:** 
- HTML: `index.html`, línea ~267 (modal #consent-modal)
- JS: `app.js`, línea ~460+ (manejador de consentimiento)

---

### 3. 🎯 Detección de Alto Impacto y Control Humano

**Función:** `requiereHumano(pregunta)`

Términos detectados:
- **Salud:** dolor, medicamento, síntoma, diagnóstico
- **Académico:** notas, calificación, retiro, permanencia
- **Institucional:** permiso, incapacidad, dinero, préstamo
- **Acción:** sacar, expulsar

**Comportamiento:**
- Si se detecta, respuesta = error rojo (derivación obligatoria)
- Título: "⚠️ Este tema requiere atención humana"
- Regla mostrada: "tema de alto impacto → derivación obligatoria a persona"
- Botón único: "💬 Hablar con un coach"
- **Sin respuesta de IA** (ni intentar otra pregunta)

**Ubicación:** `app.js`, línea ~116 (array `ALTO_IMPACTO`) + función `requiereHumano()`

---

### 4. 📋 Explicabilidad en Cada Respuesta

**4 capas de información por respuesta:**

1. **Contenido:** Texto de respuesta
2. **Regla aplicada:** Línea itálica gris: `📋 Regla aplicada: respuesta basada en guía oficial verificada`
3. **Fuente:** "Fuente: [Título]" + botón "Comprobar fuente →"
4. **Disclaimer:** Aviso ámbar: `🤖 Respuesta generada con IA a partir de X fuentes: [lista]. Verifica los datos importantes.`

**Función de disclaimer:** `aviso(fuentes)`
- Si no hay fuentes: "Respuesta generada con IA sin fuentes: no la uses para decisiones importantes."
- Si hay fuentes: "...a partir de X fuentes: [lista]. Verifica los datos importantes."

**Ubicación:** `app.js`, función `appendAssistantAnswer()` (línea ~230+)

---

### 5. 📊 Modal "Hablar con un Coach" Mejorado

**Sin datos innecesarios:**
- ❌ No solicita cédula
- ❌ No solicita teléfono
- ❌ No guarda información personal
- ✅ Solo solicita: "¿Qué necesitas revisar con tu coach?"

**Aviso de transparencia:**
- "ℹ️ Transparencia: Solo compartimos tu motivo de contacto. No se solicita ni guarda cédula, teléfono ni datos personales adicionales."

**Ubicación:** `index.html`, línea ~210+ (modal #coach-modal)

---

### 6. 📈 Indicador de Estado Dinámico

**Se actualiza en tiempo real:**
- 🟣 "Listo para consultar" (inicio)
- 🟠 "Pensando…" (procesando, con pulso animado)
- 🟢 "Respuesta con fuente" (éxito)
- 🔴 "Requiere coach" (derivación)

**Ubicación:** HTML #status-indicator, función `updateStatusIndicator()` en app.js

---

## 📁 Archivos Entregados

| Archivo | Cambios |
|---------|---------|
| `index.html` | ➕ Modal consentimiento, ➕ Modal coach mejorado, estilos Tailwind intactos |
| `styles.css` | ✅ Sin cambios (compatible) |
| `app.js` | ➕➕➕ Funciones: `protegerDatos()`, `aviso()`, `requiereHumano()`, consentimiento, derivación, explicabilidad |
| `DECISIONES_IA.md` | 📄 **Nuevo** - Matriz de 3 situaciones, casos de prueba para sesgos, conformidad Ley 1581 |
| `PRUEBAS_RESPONSABILIDAD.md` | 📄 **Nuevo** - 9 escenarios de prueba + checklist |
| `README_ACTUALIZACION.md` | 📄 **Nuevo** - Este documento |

---

## 🧪 Cómo Probar

### Opción 1: Servidor Local (Recomendado)

```bash
cd /home/cohorte8/Desktop/ia/ia/
python3 -m http.server 8000
```

Luego abre: `http://localhost:8000`

### Opción 2: Abrir HTML directo

Haz doble clic en `index.html` (menos recomendado, algunos navegadores bloquean funciones)

---

## 🎯 Escenarios Clave de Prueba

### ✅ Prueba 1: Consentimiento
1. Abre la aplicación
2. Intenta enviar una consulta sin marcar checkbox
3. ✅ Modal bloquea → Marca checkbox → Continuar

### ✅ Prueba 2: Privacidad
1. Consulta: "Mi correo es juan@example.com ¿qué hago?"
2. ✅ Aviso 🔒 aparece arriba de la respuesta

### ✅ Prueba 3: Alto Impacto
1. Consulta: "¿Qué medicamento debo tomar?"
2. ✅ Error rojo + Botón "Hablar con un coach"

### ✅ Prueba 4: Explicabilidad
1. Consulta: "¿Qué debo entregar en Semana 1?"
2. ✅ Respuesta tiene 4 capas (contenido, regla, fuente, disclaimer)

**Pasos detallados en:** `PRUEBAS_RESPONSABILIDAD.md`

---

## 🔐 Conformidad Legal

| Requisito | Cumplimiento |
|-----------|------------|
| **Ley 1581 de 2012** | ✅ Enmascaramiento automático de PII, consentimiento, derecho a acceso |
| **Artículo 6** (Principios) | ✅ Legalidad, finalidad, consentimiento, veracidad |
| **Artículo 15** (Derechos) | ✅ Acceso (aviso 🔒), rectificación (coach), supresión (no almacena) |
| **Principios IA Responsable** | ✅ Transparencia, explicabilidad, control humano, privacidad |

**Referencia:** `DECISIONES_IA.md` (Sección 4)

---

## 🛠️ Tecnologías

- **Frontend:** HTML5, CSS3 (Tailwind CSS v4), JavaScript ES6+
- **UI/UX:** Paleta Riwi (#5d44ff, #181e4b, #f6f5ff), fuente Ubuntu
- **Dependencias:** Ninguna (CDN de Tailwind y Google Fonts)
- **Navegadores:** Chrome, Firefox, Safari, Edge (modernos)

---

## 🚀 Próximos Pasos (Semana 4+)

1. **RAG real:** Integrar documentos vivos en lugar de base de conocimiento simulada
2. **API de IA:** Conectar Claude o modelo de Anthropic
3. **Logging:** Guardar (anónimamente) qué reglas se aplican
4. **Dashboard:** Métricas de derivaciones a coach, % de datos protegidos
5. **Retroalimentación:** Botones "Útil/No útil" con feedback

---

## 📞 Soporte

- **Errores en la consola:** F12 → Pestaña "Console"
- **¿El consentimiento no aparece?** Recarga con Ctrl+Shift+R
- **¿Los datos no se protegen?** Verifica que el regex de Ley 1581 sea exacto
- **Contacto:** Equipo de IA Responsable · Riwi

---

**Estado:** ✅ Listo para usar  
**Calidad:** Prototipo navegable, funcional, cumple requisitos de responsabilidad  
**Próxima fase:** Integración con API real (Semana 4)
