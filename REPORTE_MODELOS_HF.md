# Reporte: por qué solo funcionaba el modelo de Groq

**Fecha:** 2026-12-01
**Síntoma:** en el selector solo respondía *GPT-OSS 20B (Groq)*. Con Llama, Qwen o DeepSeek el chat mostraba
"No encontré una fuente verificada para responder esto", y el aviso de IA aparecía al lado de la respuesta en lugar de debajo.

## Resumen

| # | Problema | Tipo | Estado |
|---|----------|------|--------|
| 1 | La cuenta de Hugging Face no tiene créditos de *Inference Providers* (HTTP 402) | Cuenta / facturación | Resuelto con la opción D (modelos de Groq) |
| 2 | El modelo `Qwen/Qwen2.5-7B-Instruct` no lo sirve ningún proveedor de HF (HTTP 400 `model_not_supported`) | Configuración | Corregido |
| 3 | La interfaz mostraba un mensaje engañoso ("sin fuente verificada") cuando el modelo fallaba | Código frontend | Corregido |
| 4 | El aviso de IA se mostraba al lado de la respuesta en lugar de debajo | Código frontend (CSS) | Corregido |

## Diagnóstico

Se llamó a `/api/chat` con cada modelo y se leyó la respuesta real de Hugging Face:

```
llama    → 402  "Purchase pre-paid credits to continue using Inference Providers.
                 Alternatively, subscribe to PRO to get monthly included credits."
qwen     → 400  "The requested model 'Qwen/Qwen2.5-7B-Instruct' is not supported
                 by any provider you have enabled."  (model_not_supported)
deepseek → 402  (mismo error de créditos)
groq     → 200  OK
```

Verificaciones adicionales:

- **El token está bien configurado:** está presente en `.env.local`, empieza por `hf_`, no tiene espacios ni comillas y Hugging Face lo acepta (no hubo error 401).
- **El tipo de cuenta es gratuita:** la API `whoami` de Hugging Face devuelve `isPro: false`. Las cuentas gratuitas reciben muy pocos créditos de inferencia al mes, y esta ya los agotó.
- **El código de conexión funciona:** la petición llega al router de Hugging Face (`router.huggingface.co/v1/chat/completions`) y este responde. El rechazo es por facturación, no por el formato de la petición.

### Causa raíz

1. **Créditos (principal).** Hugging Face no ejecuta los modelos en sus propios servidores: los reenvía a proveedores externos (DeepInfra, Nebius, etc.) y cobra cada llamada en créditos. Sin créditos, todas las llamadas devuelven 402, sea cual sea el modelo elegido.
2. **Modelo de Qwen sin proveedor.** `Qwen2.5-7B-Instruct` dejó de estar disponible en los proveedores. Se consultó la API de Hugging Face para obtener la lista de modelos que sí tienen proveedor activo.
3. **Mensaje engañoso.** El frontend trataba cualquier fallo técnico igual que "no hay fuente", así que el usuario no podía saber qué había pasado.

## Cambios realizados

**`server.js`**
- Qwen: `Qwen/Qwen2.5-7B-Instruct` → `Qwen/Qwen3-30B-A3B-Instruct-2507`, que sirve el proveedor Nebius.
- DeepSeek: `deepseek-ai/DeepSeek-V3-0324` → `deepseek-ai/DeepSeek-V3.1`, que sirven CoreWeave y DeepInfra, en lugar de un solo proveedor.
- Nueva función `traducirErrorHF()`: convierte los errores 401, 402, 429 y `model_not_supported` en mensajes claros en español.
- Se eliminan los bloques `<think>…</think>` que devuelven algunos modelos de razonamiento.

**`app.js`**
- Si un modelo falla, la burbuja dice "**<Modelo> no pudo responder**", explica el motivo real (por ejemplo, "La cuenta de Hugging Face no tiene créditos…") y ofrece un botón **Cambiar de modelo**, que abre el selector.
- El aviso de IA y el aviso de privacidad aparecen debajo de la respuesta (`flex-col`).

**Resultado tras los cambios:** los tres modelos de Hugging Face devuelven el mismo error 402 de créditos. Qwen ya no da `model_not_supported`, lo que confirma que la configuración es correcta y que **el único bloqueo pendiente es de facturación**.

## Opciones que se evaluaron para el bloqueo de créditos

| Opción | Costo | Mantiene Hugging Face | Esfuerzo |
|--------|-------|-----------------------|----------|
| A. Comprar créditos prepagados en huggingface.co/settings/billing | Pago por uso (centavos de dólar por consulta en modelos pequeños) | Sí | Ninguno en código |
| B. Suscripción PRO de Hugging Face | Mensual; incluye créditos de inferencia | Sí | Ninguno en código |
| C. Usar tu propia key de un proveedor dentro de Hugging Face (*Settings → Inference Providers → Custom key*) | El proveedor cobra directamente; algunos tienen nivel gratuito | Sí, la petición sigue pasando por el router de HF | Bajo: cambiar los ids de los modelos |
| D. Usar otros modelos de Groq directamente (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `allam-2-7b`) | Gratis con la key actual | No | Bajo: editar el catálogo `MODELOS` |

## Decisión tomada: opción D

El selector ahora ofrece 3 modelos, todos servidos por Groq con la API key que ya tenía el proyecto:

| Opción en el selector | Modelo | Probado en español |
|-----------------------|--------|--------------------|
| GPT-OSS 20B (por defecto) | `openai/gpt-oss-20b` | OK |
| GPT-OSS 120B | `openai/gpt-oss-120b` | OK |
| Qwen 3.8 27B | `qwen/qwen3.8-27b` | OK |

Se descartó `allam-2-7b`: en la prueba entendió "clan de estudio" como un grupo de videojuegos y mezcló palabras en árabe en la respuesta.

Los 3 modelos de Hugging Face siguen en `server.js`, en `MODELOS_HUGGINGFACE`, con los ids ya corregidos. Para reactivarlos cuando la cuenta tenga créditos (opción A o B), basta con copiarlos dentro de `MODELOS`.

## Cómo verificarlo

```bash
PORT=3001 npm start
for m in groq gpt-oss-120b qwen; do
  curl -s -X POST localhost:3001/api/chat -H 'Content-Type: application/json' \
    -d "{\"pregunta\":\"hola\",\"modelo\":\"$m\"}"; echo
done
```

Cada línea debe devolver `{"respuesta": ...}`.
