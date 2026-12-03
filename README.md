# Asistente académico de Riwi

Chat que responde dudas del módulo solo con la guía oficial, muestra su fuente y deriva a un coach los temas delicados. Usa Groq (modelo Qwen 3.8 27B).

Todo el análisis de las semanas está en **[Bitacora.md](Bitacora.md)**.

## Dónde está cada cosa

```
Ia-Trayecto2-v2/
├─ Bitacora.md            Análisis y entregables de las semanas 1, 2 y 3
├─ README.md              Este archivo
├─ server.js              Servidor: sirve la página y conecta con Groq
├─ reglas.js              Reglas de IA responsable: ocultar datos, alto impacto, aviso
├─ conocimiento.js        Las 4 respuestas oficiales y el prompt del modelo
├─ package.json           Dependencias y comandos
├─ .env.example           Modelo del archivo de la API key
├─ public/                Lo que se ve en el navegador
│  ├─ index.html          La interfaz (maqueta de la Semana 1)
│  ├─ styles.css          Estilos propios
│  └─ app.js              Pinta los mensajes y habla con el servidor
└─ pruebas/
   ├─ reglas.test.js      Pruebas automáticas (npm test)
   ├─ matriz.js           Matriz de selección de la Semana 3 (npm run matriz)
   ├─ comparar_modelos.js Las 4 preguntas a los 3 modelos de Groq
   └─ resultados_groq.json Respuestas guardadas de esa comparación
```

## Cómo correrlo

1. `npm install`
2. Copia `.env.example` como `.env.local` y pon tu clave de Groq en `GROQ_API_KEY`.
3. `npm start` y abre http://localhost:3000

| Comando | Qué hace |
|---------|----------|
| `npm start` | Arranca el asistente |
| `npm test` | Corre las pruebas de las reglas (no gasta cuota de Groq; requiere Node 21 o más) |
| `npm run matriz` | Imprime la matriz de selección |
