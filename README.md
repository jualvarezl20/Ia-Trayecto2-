# Asistente académico de Riwi

Chat que responde dudas del módulo solo con la guía oficial, muestra su fuente y deriva a un coach los temas delicados. Usa Groq (modelo Qwen 3.8 27B).

Todo el análisis de las semanas está en **[Bitacora.md](Bitacora.md)**.

## Dónde está cada cosa

```
Ia-Trayecto2-/
├─ Bitacora.md            Análisis y entregables de las semanas 1, 2 y 3
├─ README.md              Este archivo
├─ server.js              Servidor: sirve la página, conecta con Groq y limita preguntas por usuario
├─ reglas.js              Reglas de IA responsable: ocultar datos, alto impacto, aviso, límite diario
├─ conocimiento.js        Las 4 respuestas oficiales y el prompt del modelo
├─ package.json           Dependencias y comandos
├─ .env.example           Modelo del archivo de la API key
├─ image.png              Pantallazo de la prueba del modelo
├─ Prueba.jpg             Pantallazo de la prueba de conexión
├─ public/                Lo que se ve en el navegador
│  ├─ index.html          La interfaz (maqueta de la Semana 1)
│  ├─ styles.css          Estilos propios
│  └─ app.js              Pinta los mensajes y habla con el servidor
└─ pruebas/
   ├─ reglas.test.js      Pruebas automáticas (npm test)
   ├─ matriz.js           Matriz de selección de la Semana 3 (npm run matriz)
   ├─ sesgo.js            Prueba de sesgo: misma pregunta cambiando nombre o ciudad (npm run sesgo)
   ├─ comparar_modelos.js Las 4 preguntas a los 3 modelos de Groq
   └─ resultados_groq.json Respuestas guardadas de esa comparación
```

## Cómo correrlo

1. `npm install` (solo la primera vez)
2. Copia `.env.example` como `.env.local` y pon tu clave de Groq
3. `npm start` y abre http://localhost:3000

## Comandos

| Comando | Qué hace | ¿Usa Groq? |
|---|---|---|
| `npm start` | Inicia el asistente | Sí |
| `npm test` | Pruebas automáticas de las reglas | No |
| `npm run matriz` | Muestra la matriz de selección de modelos | No |
| `npm run sesgo` | Prueba de sesgo con Qwen | Sí |

## Proveedor

El asistente usa **Groq** en lugar de OpenRouter. La API key solo vive en el servidor (`.env.local` o la variable de entorno `GROQ_API_KEY` del hosting) y nunca se sube al repositorio.

## Varios usuarios

- El servidor no guarda conversaciones: cada pregunta es independiente y nadie ve las preguntas de otra persona.
- Cada usuario (identificado por su IP) tiene un máximo de **20 preguntas al día**, para que nadie se gaste solo el límite gratuito de Groq, que es compartido.
