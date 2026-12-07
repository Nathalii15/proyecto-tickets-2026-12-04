
const bcrypt = require('bcryptjs');
const db = require('../db');

const USUARIOS = [
    { nombre: 'Laura Líder',      correo: 'lider@prueba.com',   password: 'lider123',   rol: 'lider' },
    { nombre: 'Diego Ingeniero',  correo: 'ingeniero@prueba.com', password: 'ingeniero123', rol: 'desarrollador' },
    { nombre: 'Carlos Cliente',   correo: 'cliente@prueba.com', password: 'cliente123', rol: 'cliente' },
];

async function main() {
    for (const u of USUARIOS) {
        const hash = await bcrypt.hash(u.password, 10);
        await db.query(
            `INSERT INTO usuario (nombre_completo, correo, contrasena, id_rol)
             VALUES (?, ?, ?, (SELECT id_rol FROM rol WHERE nombre_rol = ?))
             ON DUPLICATE KEY UPDATE
                 nombre_completo = VALUES(nombre_completo),
                 contrasena      = VALUES(contrasena),
                 id_rol          = VALUES(id_rol)`,
            [u.nombre, u.correo, hash, u.rol]
        );
        console.log(`✔ ${u.rol.padEnd(13)} ${u.correo}  /  ${u.password}`);
    }
}

main()
    .catch((error) => {
        console.error('✘ No se pudieron crear los usuarios:', error.code || error.message);
        process.exitCode = 1;
    })
    .finally(() => db.end()); // cerrar el pool para que el script termine
