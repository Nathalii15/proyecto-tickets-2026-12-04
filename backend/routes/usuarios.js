// =====================================================================
// Rutas de USUARIOS
//   POST /api/login            Iniciar sesión
//   POST /api/registro         Registrar un cliente nuevo
//   PUT  /api/usuarios/:id     Actualizar datos del perfil
//   GET  /api/desarrolladores  Lista de ingenieros (para asignar tickets)
// =====================================================================
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

// ---------------------------------------------------------------------
// POST /api/login   body: { correo, password }
// ---------------------------------------------------------------------
router.post('/login', async (req, res) => {
    const { correo, password } = req.body;
    if (!correo || !password) {
        return res.status(400).json({ error: 'Correo y contraseña son obligatorios.' });
    }

    // Buscar al usuario por correo, junto con el nombre de su rol
    const [filas] = await db.query(
        `SELECT u.id_usuario, u.nombre_completo, u.correo, u.contrasena,
                u.telefono, u.centro_formacion, r.nombre_rol
           FROM usuario u
           JOIN rol r ON r.id_rol = u.id_rol
          WHERE u.correo = ?`,
        [correo]
    );
    const usuario = filas[0];

    // Comparar la contraseña escrita con el hash guardado.
    // Se usa el mismo mensaje en ambos casos para no revelar qué correos existen.
    if (!usuario || !(await bcrypt.compare(password, usuario.contrasena))) {
        return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    delete usuario.contrasena; // nunca devolver la contraseña
    res.json(usuario);
});

// ---------------------------------------------------------------------
// POST /api/registro   body: { nombre_completo, correo, password }
// Siempre crea usuarios con rol "cliente".
// ---------------------------------------------------------------------
router.post('/registro', async (req, res) => {
    const { nombre_completo, correo, password } = req.body;
    if (!nombre_completo || !correo || !password) {
        return res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const hash = await bcrypt.hash(password, 10); // 10 = "rondas" de cifrado
    const [resultado] = await db.query(
        `INSERT INTO usuario (nombre_completo, correo, contrasena, id_rol)
         VALUES (?, ?, ?, (SELECT id_rol FROM rol WHERE nombre_rol = 'cliente'))`,
        [nombre_completo, correo, hash]
    );
    // Si el correo ya existe, MySQL lanza ER_DUP_ENTRY y lo atiende server.js

    res.status(201).json({ id_usuario: resultado.insertId, mensaje: 'Usuario registrado.' });
});

// ---------------------------------------------------------------------
// PUT /api/usuarios/:id   body: { nombre_completo, correo, telefono, centro_formacion }
// ---------------------------------------------------------------------
router.put('/usuarios/:id', async (req, res) => {
    const { nombre_completo, correo, telefono, centro_formacion } = req.body;
    if (!nombre_completo || !correo) {
        return res.status(400).json({ error: 'Nombre y correo son obligatorios.' });
    }

    const [resultado] = await db.query(
        `UPDATE usuario
            SET nombre_completo = ?, correo = ?, telefono = ?, centro_formacion = ?
          WHERE id_usuario = ?`,
        [nombre_completo, correo, telefono || null, centro_formacion || null, req.params.id]
    );

    if (resultado.affectedRows === 0) {
        return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    res.json({ mensaje: 'Perfil actualizado.' });
});

// ---------------------------------------------------------------------
// GET /api/desarrolladores
// ---------------------------------------------------------------------
router.get('/desarrolladores', async (req, res) => {
    const [filas] = await db.query(
        `SELECT u.id_usuario, u.nombre_completo
           FROM usuario u
           JOIN rol r ON r.id_rol = u.id_rol
          WHERE r.nombre_rol = 'desarrollador'
          ORDER BY u.nombre_completo`
    );
    res.json(filas);
});

module.exports = router;
