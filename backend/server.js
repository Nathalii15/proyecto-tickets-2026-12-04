
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middlewares (se ejecutan antes de cada ruta) ---
app.use(cors());                 // permite peticiones desde otro origen (ej. Live Server)
app.use(express.json());         // convierte el body JSON en req.body

// --- Frontend: archivos estáticos (HTML, CSS, JS) ---
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// --- API ---
// Ruta de prueba: indica si el servidor y la base de datos responden.
app.get('/api/pruebaconexion', async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ servidor: 'ok', baseDeDatos: 'ok' });
    } catch (error) {
        res.json({ servidor: 'ok', baseDeDatos: 'sin conexión', detalle: error.code });
    }
});

// Rutas de la aplicación (cada archivo agrupa las de un tema)
app.use('/api', require('./routes/usuarios'));
app.use('/api', require('./routes/tickets'));

// Cualquier ruta /api que no exista
app.use('/api', (req, res) => {
    res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});


app.use((error, req, res, next) => {
    console.error(error);
    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Ese correo ya está registrado.' });
    }
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ error: 'Algún id enviado (usuario, categoría…) no existe.' });
    }
    if (['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR'].includes(error.code)) {
        return res.status(503).json({ error: 'No hay conexión con la base de datos.', detalle: error.code });
    }
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
    }
    res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
    console.log(`Servidor listo en http://localhost:${PORT}`);
});
