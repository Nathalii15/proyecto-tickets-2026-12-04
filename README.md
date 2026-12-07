# Sistema de Tickets de Soporte

Proyecto universitario: aplicación web para registrar y gestionar solicitudes de soporte
con tres roles:

| Rol | Qué hace |
|---|---|
| **Cliente** | Se registra, crea tickets y aprueba o rechaza la solución. |
| **Líder de soporte** | Ve todos los tickets y los asigna a un ingeniero con una prioridad. |
| **Ingeniero (desarrollador)** | Atiende sus tickets asignados y envía el ajuste realizado. |

## Tecnologías
- **Frontend:** HTML, CSS y JavaScript (sin frameworks).
- **Backend:** Node.js 22+ con Express 5 *(en construcción)*.
- **Base de datos:** MySQL 8.

## Arranque rápido
```powershell
npm install
Copy .env.example .env   # y escribir la contraseña de MySQL
npm run usuarios-prueba       # crea líder, ingeniero y cliente de prueba
npm run dev                   # abre http://localhost:3000
```

## Estructura de carpetas
```
proyecto/
├── backend/       Servidor Express: server.js, db.js, routes/ (API) y scripts/
├── frontend/      Pantallas HTML, estilos (css/) y lógica del navegador (js/)
├── database/      schema.sql (tablas) y seed.sql (datos iniciales)
└── README.md
```
