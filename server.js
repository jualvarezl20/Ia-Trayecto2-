import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import http from 'http';
import fs from 'fs';
import path from 'path';
import url from 'url';

// Cargar .env.local específicamente
dotenv.config({ path: '.env.local' });

// 1. INICIALIZAR GROQ
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

// 2. CONFIGURACIÓN DEL SERVIDOR
const PORT = 3000;
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

// 3. CREAR EL SERVIDOR HTTP
const server = http.createServer(async (req, res) => {
  // Permitir CORS (importante para que el frontend pueda llamar al backend)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // RUTA: Servir archivos estáticos (HTML, CSS, JS)
  if (req.method === 'GET') {
    let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
    const extname = path.extname(filePath).toLowerCase();
    let contentType = 'text/html';

    switch (extname) {
      case '.js':
        contentType = 'application/javascript';
        break;
      case '.css':
        contentType = 'text/css';
        break;
      case '.json':
        contentType = 'application/json';
        break;
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 - Archivo no encontrado</h1>', 'utf-8');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    });
    return;
  }

  // RUTA: API de chat con Groq
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const { pregunta } = JSON.parse(body);

        if (!pregunta) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Pregunta vacía' }));
          return;
        }

        // Llamar a Groq
        const message = await groq.chat.completions.create({
          messages: [
            {
              role: 'user',
              content: `Eres un asistente académico para el programa Riwi. Responde de manera clara y concisa.

Contexto: Riwi es un programa de educación técnica con un enfoque en IA responsable, UX design, y desarrollo. Los estudiantes trabajan en clanes (grupos pequeños), tienen sesiones síncronas y entregas semanales.

Pregunta del estudiante: ${pregunta}

Responde de forma útil y breve.`
            }
          ],
          model: 'openai/gpt-oss-20b',
          max_tokens: 1024
        });

        const respuesta = message.choices[0].message.content;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          respuesta,
          fuente: {
            title: 'Groq - OpenAI GPT-OSS 20B',
            section: 'Respuesta generada con IA',
            excerpt: respuesta
          }
        }));
      } catch (error) {
        console.error('Error en Groq:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Error al procesar tu pregunta',
          details: error.message
        }));
      }
    });
    return;
  }

  // Ruta no encontrada
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Ruta no encontrada' }));
});

// 4. INICIAR EL SERVIDOR
server.listen(PORT, () => {
  console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📚 Abre tu navegador en http://localhost:${PORT}\n`);
});
