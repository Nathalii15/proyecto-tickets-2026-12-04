// =====================================================================
// Rutas de TICKETS y NOTIFICACIONES
//   GET    /api/tickets              Lista todos los tickets
//   POST   /api/tickets              Crear ticket (cliente)
//   DELETE /api/tickets/:id          Eliminar ticket
//   PUT    /api/tickets/:id/asignar  Asignar ingeniero y prioridad (líder)
//   PUT    /api/tickets/:id/estado   Cambiar estado (ingeniero o cliente)
//   GET    /api/notificaciones       Historial de cambios (gestion_ticket)
// =====================================================================
const express = require('express');
const db = require('../db');

const router = express.Router();

const PRIORIDADES = ['Baja', 'Media', 'Alta'];
const ESTADOS_PERMITIDOS = ['Corregido', 'Aprobado', 'Rechazado']; // los que llegan por /estado


async function actualizarConHistorial(idTicket, cambios, { id_usuario, estado_nuevo, comentario }) {
    const conexion = await db.getConnection();
    try {
        await conexion.beginTransaction();

        // FOR UPDATE bloquea la fila mientras dura la transacción
        const [filas] = await conexion.query(
            'SELECT estado FROM ticket WHERE id_ticket = ? FOR UPDATE', [idTicket]
        );
        if (filas.length === 0) {
            await conexion.rollback();
            return false; // el ticket no existe
        }

        await conexion.query('UPDATE ticket SET ? WHERE id_ticket = ?', [cambios, idTicket]);
        await conexion.query(
            `INSERT INTO gestion_ticket (id_ticket, id_usuario, estado_anterior, estado_nuevo, comentario)
             VALUES (?, ?, ?, ?, ?)`,
            [idTicket, id_usuario, filas[0].estado, estado_nuevo, comentario || null]
        );

        await conexion.commit();
        return true;
    } catch (error) {
        await conexion.rollback();
        throw error; // lo atiende el manejador de errores de server.js
    } finally {
        conexion.release(); // devolver la conexión al pool
    }
}

// ---------------------------------------------------------------------
// GET /api/tickets
// Devuelve los nombres que muestra la tabla (solicitante, categoría…)
// ---------------------------------------------------------------------
router.get('/tickets', async (req, res) => {
    const [filas] = await db.query(
        `SELECT t.id_ticket, t.titulo, t.descripcion, t.estado, t.prioridad,
                t.fecha_creacion, t.ultima_actualizacion,
                t.id_cliente, cli.nombre_completo AS solicitante,
                t.id_desarrollador, dev.nombre_completo AS desarrollador,
                t.id_categoria, c.nombre_categoria
           FROM ticket t
           JOIN usuario   cli ON cli.id_usuario = t.id_cliente
           JOIN categoria c   ON c.id_categoria = t.id_categoria
      LEFT JOIN usuario   dev ON dev.id_usuario = t.id_desarrollador
       ORDER BY t.ultima_actualizacion DESC`
    );
    res.json(filas);
});

// ---------------------------------------------------------------------
// POST /api/tickets   body: { titulo, descripcion, id_categoria, id_cliente }
// ---------------------------------------------------------------------
router.post('/tickets', async (req, res) => {
    const { titulo, descripcion, id_categoria, id_cliente } = req.body;
    if (!titulo || !descripcion || !id_categoria || !id_cliente) {
        return res.status(400).json({ error: 'Título, descripción, categoría y cliente son obligatorios.' });
    }

    const conexion = await db.getConnection();
    try {
        await conexion.beginTransaction();
        const [resultado] = await conexion.query(
            `INSERT INTO ticket (titulo, descripcion, id_categoria, id_cliente) VALUES (?, ?, ?, ?)`,
            [titulo, descripcion, id_categoria, id_cliente]
        );
        await conexion.query(
            `INSERT INTO gestion_ticket (id_ticket, id_usuario, estado_anterior, estado_nuevo, comentario)
             VALUES (?, ?, NULL, 'Abierto', 'Ticket creado')`,
            [resultado.insertId, id_cliente]
        );
        await conexion.commit();
        res.status(201).json({ id_ticket: resultado.insertId });
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
});

// ---------------------------------------------------------------------
// DELETE /api/tickets/:id
// Su historial se borra solo (ON DELETE CASCADE en schema.sql)
// ---------------------------------------------------------------------
router.delete('/tickets/:id', async (req, res) => {
    const [resultado] = await db.query('DELETE FROM ticket WHERE id_ticket = ?', [req.params.id]);
    if (resultado.affectedRows === 0) {
        return res.status(404).json({ error: 'Ticket no encontrado.' });
    }
    res.json({ mensaje: 'Ticket eliminado.' });
});

// ---------------------------------------------------------------------
// PUT /api/tickets/:id/asignar   body: { id_desarrollador, prioridad, id_usuario }
// id_usuario = el líder que asigna (queda en el historial)
// ---------------------------------------------------------------------
router.put('/tickets/:id/asignar', async (req, res) => {
    const { id_desarrollador, prioridad, id_usuario } = req.body;
    if (!id_desarrollador || !id_usuario) {
        return res.status(400).json({ error: 'Ingeniero (id_desarrollador) y líder (id_usuario) son obligatorios.' });
    }
    if (!PRIORIDADES.includes(prioridad)) {
        return res.status(400).json({ error: `Prioridad inválida. Use: ${PRIORIDADES.join(', ')}.` });
    }

    const ok = await actualizarConHistorial(
        req.params.id,
        { id_desarrollador, prioridad, estado: 'Asignado' },
        { id_usuario, estado_nuevo: 'Asignado', comentario: `Asignado con prioridad ${prioridad}` }
    );
    if (!ok) return res.status(404).json({ error: 'Ticket no encontrado.' });
    res.json({ mensaje: 'Ticket asignado.' });
});

// ---------------------------------------------------------------------
// PUT /api/tickets/:id/estado   body: { estado, comentario, id_usuario }
//   Ingeniero -> 'Corregido'
//   Cliente   -> 'Aprobado' o 'Rechazado' (si rechaza, vuelve a la lista del ingeniero)
// ---------------------------------------------------------------------
router.put('/tickets/:id/estado', async (req, res) => {
    const { estado, comentario, id_usuario } = req.body;
    if (!ESTADOS_PERMITIDOS.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Use: ${ESTADOS_PERMITIDOS.join(', ')}.` });
    }
    if (!id_usuario) {
        return res.status(400).json({ error: 'id_usuario es obligatorio.' });
    }

    const ok = await actualizarConHistorial(
        req.params.id,
        { estado },
        { id_usuario, estado_nuevo: estado, comentario }
    );
    if (!ok) return res.status(404).json({ error: 'Ticket no encontrado.' });
    res.json({ mensaje: `Ticket marcado como ${estado}.` });
});

// ---------------------------------------------------------------------
// GET /api/notificaciones
// Últimos 50 movimientos del historial, del más reciente al más antiguo
// ---------------------------------------------------------------------
router.get('/notificaciones', async (req, res) => {
    const [filas] = await db.query(
        `SELECT g.id_gestion, g.id_ticket, t.titulo, t.id_cliente, t.id_desarrollador,
                u.nombre_completo,
                g.estado_anterior, g.estado_nuevo, g.comentario, g.fecha_gestion
           FROM gestion_ticket g
           JOIN ticket  t ON t.id_ticket  = g.id_ticket
           JOIN usuario u ON u.id_usuario = g.id_usuario
       ORDER BY g.fecha_gestion DESC, g.id_gestion DESC
          LIMIT 50`
    );
    res.json(filas);
});

module.exports = router;
