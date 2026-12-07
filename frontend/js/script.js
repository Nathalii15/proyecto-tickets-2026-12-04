// =====================================================================
// LÓGICA DEL NAVEGADOR - Sistema de Tickets de Soporte
// Un solo archivo para todas las pantallas: cada sección revisa si su
// formulario o tabla existe en la página actual antes de ejecutarse.
// =====================================================================

// Ruta relativa: funciona porque Express sirve las pantallas y la API
// desde el mismo servidor (http://localhost:3000)
const API_URL = '/api';

// ==========================================
// 0. FUNCIONES DE APOYO
// ==========================================

// Hace una petición a la API y devuelve el JSON de respuesta.
// Si la API responde con error, lanza un Error con el mensaje del servidor.
async function pedirApi(ruta, metodo = 'GET', datos = null) {
    const opciones = { method: metodo, headers: {} };
    if (datos) {
        opciones.headers['Content-Type'] = 'application/json';
        opciones.body = JSON.stringify(datos);
    }

    let res;
    try {
        res = await fetch(API_URL + ruta, opciones);
    } catch {
        throw new Error('No hay conexión con el servidor. ¿Está corriendo "npm run dev"?');
    }

    const respuesta = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(respuesta.error || `Error ${res.status}`);
    return respuesta;
}

// Escapa texto antes de meterlo en innerHTML, para que si alguien escribe
// "<script>" en un ticket se muestre como texto y no se ejecute.
function esc(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

// 7 -> "#T-0007"
function formatoId(id) {
    return '#T-' + String(id).padStart(4, '0');
}

// Color de la etiqueta según el estado del ticket (clases de style.css)
const COLOR_ESTADO = {
    Abierto: 'naranja',
    Asignado: 'azul',
    Corregido: 'azul',
    Aprobado: 'verde',
    Rechazado: 'rojo',
};

function etiquetaEstado(estado) {
    return `<span class="tag-status ${COLOR_ESTADO[estado] || 'naranja'}">${esc(estado)}</span>`;
}

// Fila de "tabla vacía" o de error
function filaMensaje(columnas, texto) {
    return `<tr><td colspan="${columnas}" class="mensaje-vacio">${esc(texto)}</td></tr>`;
}

// Datos del usuario que inició sesión (se guardan en el login)
const sesion = {
    id: localStorage.getItem('id_usuario'),
    nombre: localStorage.getItem('nombre_usuario'),
    rol: localStorage.getItem('rol'),
};

// ==========================================
// 1. CONTROL DE PERMISOS POR ROL
// ==========================================
const PAGINA_INICIO = {
    cliente: 'bandeja.html',
    lider: 'bandeja-lider.html',
    desarrollador: 'mis-tareas.html',
};

// Páginas restringidas y qué roles pueden verlas (las demás las ve cualquiera con sesión)
const PERMISOS_PAGINA = {
    'bandeja.html': ['cliente'],
    'crear-ticket.html': ['cliente'],
    'bandeja-lider.html': ['lider'],
    'asignar.html': ['lider'],
    'mis-tareas.html': ['desarrollador'],
};

function aplicarPermisos() {
    const paginaActual = window.location.pathname.split('/').pop();

    // Páginas públicas que no requieren login
    if (['index.html', 'registro.html', 'recuperar.html', ''].includes(paginaActual)) return;

    if (!sesion.rol) {
        window.location.href = 'index.html';
        return;
    }

    // Si el rol no puede ver esta página, se envía a su página de inicio
    const rolesPermitidos = PERMISOS_PAGINA[paginaActual];
    if (rolesPermitidos && !rolesPermitidos.includes(sesion.rol)) {
        window.location.href = PAGINA_INICIO[sesion.rol] || 'index.html';
        return;
    }

    // Ocultar del menú las opciones de otros roles
    if (sesion.rol !== 'cliente') document.querySelectorAll('.solo-cliente').forEach(el => el.style.display = 'none');
    if (sesion.rol !== 'lider') document.querySelectorAll('.solo-lider').forEach(el => el.style.display = 'none');
    if (sesion.rol !== 'desarrollador') document.querySelectorAll('.solo-desarrollador').forEach(el => el.style.display = 'none');

    // Al pasar el mouse por el avatar se ve quién inició sesión
    document.querySelectorAll('.avatar-usuario').forEach(a => a.title = sesion.nombre || '');
}

function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'index.html';
}

aplicarPermisos();

// ==========================================
// 2. LOGIN (index.html)
// ==========================================
const formularioLogin = document.getElementById('formularioLogin');
if (formularioLogin) {
    formularioLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        const correo = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
            const usuario = await pedirApi('/login', 'POST', { correo, password });

            localStorage.setItem('id_usuario', usuario.id_usuario);
            localStorage.setItem('nombre_usuario', usuario.nombre_completo);
            localStorage.setItem('correo_usuario', usuario.correo);
            localStorage.setItem('telefono_usuario', usuario.telefono || '');
            localStorage.setItem('centro_usuario', usuario.centro_formacion || '');
            localStorage.setItem('rol', usuario.nombre_rol);

            window.location.href = PAGINA_INICIO[usuario.nombre_rol] || 'perfil.html';
        } catch (error) {
            alert('Error: ' + error.message);
        }
    });
}

// ==========================================
// 3. REGISTRO DE CLIENTES (registro.html)
// ==========================================
const formularioRegistro = document.getElementById('formularioRegistro');
if (formularioRegistro) {
    // Ojo 👁️: mostrar u ocultar la contraseña
    const iconoOjo = document.querySelector('.icono-ojo');
    const inputPassword = document.getElementById('passwordRegistro');
    iconoOjo.addEventListener('click', () => {
        inputPassword.type = inputPassword.type === 'password' ? 'text' : 'password';
    });

    formularioRegistro.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nombre_completo = document.getElementById('nombreRegistro').value;
        const correo = document.getElementById('correoRegistro').value;
        const password = inputPassword.value;

        try {
            await pedirApi('/registro', 'POST', { nombre_completo, correo, password });
            alert('¡Registro exitoso! Ahora puedes iniciar sesión.');
            window.location.href = 'index.html';
        } catch (error) {
            alert('Error: ' + error.message);
        }
    });
}

// ==========================================
// 4. CREAR TICKET (crear-ticket.html)
// ==========================================
const formularioSoporte = document.getElementById('formularioSoporte');
if (formularioSoporte) {
    formularioSoporte.addEventListener('submit', async (e) => {
        e.preventDefault();
        const titulo = document.getElementById('tituloSoporte').value;
        const descripcion = document.getElementById('descripcionSoporte').value;
        const categoriaTexto = document.getElementById('categoriaSoporte').value;

        // Mapea el texto del select al id de la tabla categoria (ver database/seed.sql)
        const mapaCategorias = { plataforma: 1, hardware: 2, red: 3 };
        const id_categoria = mapaCategorias[categoriaTexto];

        try {
            const datos = await pedirApi('/tickets', 'POST', { titulo, descripcion, id_categoria, id_cliente: sesion.id });
            alert(`¡Ticket ${formatoId(datos.id_ticket)} creado con éxito!`);
            window.location.href = 'bandeja.html';
        } catch (error) {
            alert('Error al crear ticket: ' + error.message);
        }
    });
}

// ==========================================
// 5. PERFIL DE USUARIO (perfil.html)
// ==========================================
const formularioPerfil = document.getElementById('formularioPerfil');
if (formularioPerfil) {
    // Cargar los datos actuales del usuario en los campos
    document.getElementById('perfilNombre').value = localStorage.getItem('nombre_usuario') || '';
    document.getElementById('perfilCorreo').value = localStorage.getItem('correo_usuario') || '';
    document.getElementById('perfilTelefono').value = localStorage.getItem('telefono_usuario') || '';
    document.getElementById('perfilCentro').value = localStorage.getItem('centro_usuario') || '';

    formularioPerfil.addEventListener('submit', async (e) => {
        e.preventDefault();
        const datos = {
            nombre_completo: document.getElementById('perfilNombre').value,
            correo: document.getElementById('perfilCorreo').value,
            telefono: document.getElementById('perfilTelefono').value,
            centro_formacion: document.getElementById('perfilCentro').value,
        };

        try {
            await pedirApi(`/usuarios/${sesion.id}`, 'PUT', datos);
            localStorage.setItem('nombre_usuario', datos.nombre_completo);
            localStorage.setItem('correo_usuario', datos.correo);
            localStorage.setItem('telefono_usuario', datos.telefono);
            localStorage.setItem('centro_usuario', datos.centro_formacion);
            alert('Perfil actualizado correctamente.');
        } catch (error) {
            alert('Error: ' + error.message);
        }
    });
}

// ==========================================
// 6. BANDEJAS DE TICKETS (bandeja.html y bandeja-lider.html)
// ==========================================
const tablaTicketsBody = document.getElementById('tablaTicketsBody');
let ticketsBandeja = []; // copia local para filtrar sin volver a pedir a la API

async function cargarBandeja() {
    if (!tablaTicketsBody) return;

    try {
        ticketsBandeja = await pedirApi('/tickets');
        // El cliente solo ve SUS propios tickets
        if (sesion.rol === 'cliente') {
            ticketsBandeja = ticketsBandeja.filter(t => t.id_cliente == sesion.id);
        }
        pintarBandeja();
    } catch (error) {
        tablaTicketsBody.innerHTML = filaMensaje(7, error.message);
    }
}

function pintarBandeja() {
    const estado = document.getElementById('filtroEstado').value;
    const prioridad = document.getElementById('filtroPrioridad').value;
    const orden = document.getElementById('filtroOrden').value;

    let lista = ticketsBandeja
        .filter(t => !estado || t.estado === estado)
        .filter(t => !prioridad || t.prioridad === prioridad);

    // La API los entrega del más reciente al más antiguo
    if (orden === 'antiguos') lista = [...lista].reverse();

    if (lista.length === 0) {
        tablaTicketsBody.innerHTML = filaMensaje(7, 'No hay tickets para mostrar.');
        return;
    }

    tablaTicketsBody.innerHTML = lista.map(t => {
        let acciones = '';
        if (sesion.rol === 'cliente') {
            // El ingeniero ya corrigió: el cliente puede aprobar o rechazar
            if (t.estado === 'Corregido') {
                acciones += `<button class="btn-accion editar" style="background:#2e7d32" title="Aprobar o rechazar ajuste" onclick="revisarAjusteCliente(${t.id_ticket})">✔️</button>`;
            }
            // Solo puede borrar tickets que nadie ha empezado a atender
            if (t.estado === 'Abierto') {
                acciones += `<button class="btn-accion eliminar" title="Eliminar" onclick="eliminarTicket(${t.id_ticket})">🗑️</button>`;
            }
        } else if (sesion.rol === 'lider') {
            if (t.estado === 'Abierto') {
                acciones += `<button class="btn-accion editar" title="Asignar" onclick="window.location.href='asignar.html?ticket=${t.id_ticket}'">🔀</button>`;
            }
            acciones += `<button class="btn-accion eliminar" title="Eliminar" onclick="eliminarTicket(${t.id_ticket})">🗑️</button>`;
        }

        return `
            <tr>
                <td><input type="checkbox"></td>
                <td><strong>${formatoId(t.id_ticket)}</strong><br><small>${esc(t.solicitante)}</small></td>
                <td>${esc(t.titulo)}<br><small>${esc(t.nombre_categoria)}</small></td>
                <td>${etiquetaEstado(t.estado)}</td>
                <td>${new Date(t.ultima_actualizacion).toLocaleString()}</td>
                <td>${esc(t.prioridad)}${t.desarrollador ? `<br><small>${esc(t.desarrollador)}</small>` : ''}</td>
                <td><div class="acciones-tabla">${acciones || '—'}</div></td>
            </tr>`;
    }).join('');
}

// Los filtros se aplican apenas se cambia una opción
['filtroEstado', 'filtroPrioridad', 'filtroOrden'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', pintarBandeja);
});

// Cliente aprueba o rechaza el ajuste realizado por el ingeniero
async function revisarAjusteCliente(idTicket) {
    const aprobado = confirm('El ingeniero marcó este ticket como Corregido.\n\nACEPTAR = Aprobar el ajuste\nCANCELAR = Rechazarlo');
    const estado = aprobado ? 'Aprobado' : 'Rechazado';
    const comentario = prompt(`Comentario (${estado}):`, aprobado ? 'Ajuste aprobado por el cliente' : 'Se requiere revisión adicional');
    if (comentario === null) return; // el usuario pulsó Cancelar en el comentario

    try {
        await pedirApi(`/tickets/${idTicket}/estado`, 'PUT', { estado, comentario, id_usuario: sesion.id });
        cargarBandeja();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function eliminarTicket(idTicket) {
    if (!confirm(`¿Eliminar el ticket ${formatoId(idTicket)}? Esta acción no se puede deshacer.`)) return;
    try {
        await pedirApi(`/tickets/${idTicket}`, 'DELETE');
        cargarBandeja();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ==========================================
// 7. ASIGNACIÓN DE TICKETS (asignar.html - Líder)
// ==========================================
const formularioAsignar = document.getElementById('formularioAsignar');

async function inicializarAsignacion() {
    if (!formularioAsignar) return;

    const selectTicket = document.getElementById('selectTicketAsignar');
    const selectDev = document.getElementById('selectDesarrollador');
    const tablaAsignados = document.getElementById('tablaAsignadosBody');

    try {
        const [tickets, devs] = await Promise.all([pedirApi('/tickets'), pedirApi('/desarrolladores')]);

        // Tickets abiertos (pendientes de asignar)
        const abiertos = tickets.filter(t => t.estado === 'Abierto');
        selectTicket.innerHTML = abiertos.length
            ? '<option value="">Seleccione un ticket…</option>' + abiertos.map(t =>
                `<option value="${t.id_ticket}">${formatoId(t.id_ticket)} - ${esc(t.titulo)} (${esc(t.solicitante)})</option>`).join('')
            : '<option value="">No hay tickets abiertos</option>';

        // Si se llegó desde la bandeja con ?ticket=5, se preselecciona
        const idDesdeUrl = new URLSearchParams(window.location.search).get('ticket');
        if (idDesdeUrl) selectTicket.value = idDesdeUrl;

        // Ingenieros
        selectDev.innerHTML = devs.length
            ? '<option value="">Seleccione un ingeniero…</option>' + devs.map(d =>
                `<option value="${d.id_usuario}">${esc(d.nombre_completo)}</option>`).join('')
            : '<option value="">No hay ingenieros registrados</option>';

        // Tabla de tickets ya asignados (en proceso)
        const enProceso = tickets.filter(t => t.id_desarrollador && t.estado !== 'Aprobado');
        tablaAsignados.innerHTML = enProceso.length
            ? enProceso.map(t => `
                <tr>
                    <td><strong>${formatoId(t.id_ticket)}</strong></td>
                    <td>${esc(t.titulo)}<br><small>${esc(t.solicitante)}</small></td>
                    <td>${esc(t.desarrollador)}</td>
                    <td>${esc(t.prioridad)}</td>
                    <td>${etiquetaEstado(t.estado)}</td>
                </tr>`).join('')
            : filaMensaje(5, 'Aún no hay tickets asignados.');
    } catch (error) {
        tablaAsignados.innerHTML = filaMensaje(5, error.message);
    }

    formularioAsignar.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idTicket = selectTicket.value;
        const datos = {
            id_desarrollador: selectDev.value,
            prioridad: document.getElementById('selectPrioridad').value,
            id_usuario: sesion.id, // el líder que asigna (queda en el historial)
        };

        try {
            await pedirApi(`/tickets/${idTicket}/asignar`, 'PUT', datos);
            alert(`Ticket ${formatoId(idTicket)} asignado correctamente.`);
            window.location.href = 'bandeja-lider.html';
        } catch (error) {
            alert('Error: ' + error.message);
        }
    });
}

// ==========================================
// 8. MIS TAREAS (mis-tareas.html - Ingeniero)
// ==========================================
const tablaTareasDevBody = document.getElementById('tablaTareasDevBody');

async function cargarTareasDesarrollador() {
    if (!tablaTareasDevBody) return;

    try {
        const tickets = await pedirApi('/tickets');
        const misTickets = tickets.filter(t => t.id_desarrollador == sesion.id);

        if (misTickets.length === 0) {
            tablaTareasDevBody.innerHTML = filaMensaje(5, 'No tienes tickets asignados.');
            return;
        }

        tablaTareasDevBody.innerHTML = misTickets.map(t => {
            // Solo se puede enviar ajuste si está asignado o si el cliente lo rechazó
            const puedeEnviar = t.estado === 'Asignado' || t.estado === 'Rechazado';
            const accion = puedeEnviar
                ? `<button class="boton-generar-dash" onclick="marcarCorregido(${t.id_ticket})">✔️ Enviar Ajuste</button>`
                : `<small>${t.estado === 'Corregido' ? 'Esperando respuesta del cliente' : 'Finalizado'}</small>`;

            return `
                <tr>
                    <td><strong>${formatoId(t.id_ticket)}</strong></td>
                    <td>${esc(t.titulo)}<br><small>Cliente: ${esc(t.solicitante)}</small></td>
                    <td>${etiquetaEstado(t.estado)}</td>
                    <td>${esc(t.prioridad)}</td>
                    <td>${accion}</td>
                </tr>`;
        }).join('');
    } catch (error) {
        tablaTareasDevBody.innerHTML = filaMensaje(5, error.message);
    }
}

async function marcarCorregido(idTicket) {
    const comentario = prompt('Describe el ajuste técnico realizado:');
    if (!comentario) return;

    try {
        await pedirApi(`/tickets/${idTicket}/estado`, 'PUT', { estado: 'Corregido', comentario, id_usuario: sesion.id });
        alert('Ajuste enviado al cliente para su aprobación.');
        cargarTareasDesarrollador();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ==========================================
// 9. NOTIFICACIONES (notificaciones.html)
// ==========================================
const listaNotificaciones = document.querySelector('.contenedor-lista-notificaciones');
let historial = [];

async function cargarNotificaciones() {
    if (!listaNotificaciones) return;

    try {
        historial = await pedirApi('/notificaciones');
        // Cada rol ve solo lo que le corresponde; el líder ve todo
        if (sesion.rol === 'cliente') historial = historial.filter(n => n.id_cliente == sesion.id);
        if (sesion.rol === 'desarrollador') historial = historial.filter(n => n.id_desarrollador == sesion.id);
        pintarNotificaciones();
    } catch (error) {
        listaNotificaciones.innerHTML = `<p class="mensaje-vacio">${esc(error.message)}</p>`;
    }
}

function pintarNotificaciones() {
    const texto = document.getElementById('buscarNotificacion').value.toLowerCase();
    const filtro = document.getElementById('filtroEstadoAjuste').value;

    const lista = historial.filter(n => {
        const resuelto = n.estado_nuevo === 'Corregido' || n.estado_nuevo === 'Aprobado';
        if (filtro === 'resuelto' && !resuelto) return false;
        if (filtro === 'revision' && resuelto) return false;
        const textoNotif = `${formatoId(n.id_ticket)} ${n.titulo} ${n.nombre_completo}`.toLowerCase();
        return textoNotif.includes(texto);
    });

    if (lista.length === 0) {
        listaNotificaciones.innerHTML = '<p class="mensaje-vacio">No hay notificaciones para mostrar.</p>';
        return;
    }

    listaNotificaciones.innerHTML = lista.map(n => {
        const resuelto = n.estado_nuevo === 'Corregido' || n.estado_nuevo === 'Aprobado';
        return `
            <div class="tarjeta-notificacion ${resuelto ? 'resuelto' : 'revision'}">
                <div class="icono-notificacion">${resuelto ? '✔️' : '🔍'}</div>
                <div class="info-notificacion">
                    <h3>Ticket ${formatoId(n.id_ticket)}: ${esc(n.titulo)}</h3>
                    <p><strong>${esc(n.nombre_completo)}:</strong> ${esc(n.comentario)}</p>
                    <span class="fecha-notificacion">${new Date(n.fecha_gestion).toLocaleString()}</span>
                </div>
                <span class="badge-notif ${resuelto ? 'exitoso' : 'espera'}">${esc(n.estado_nuevo)}</span>
            </div>`;
    }).join('');
}

document.getElementById('buscarNotificacion')?.addEventListener('input', pintarNotificaciones);
document.getElementById('filtroEstadoAjuste')?.addEventListener('change', pintarNotificaciones);

// ==========================================
// 10. RECUPERAR CONTRASEÑA (recuperar.html)
// Simulado: no envía correos reales (ver limitaciones en docs/MANUAL.md)
// ==========================================
const formularioRecuperar = document.getElementById('formularioRecuperar');
if (formularioRecuperar) {
    formularioRecuperar.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('emailRecuperar').value;
        alert(`(Simulación) Se enviaría un enlace de recuperación a: ${email}`);
        window.location.href = 'index.html';
    });
}

// ==========================================
// ARRANQUE: cada función sale de inmediato si no está en su página
// ==========================================
cargarBandeja();
inicializarAsignacion();
cargarTareasDesarrollador();
cargarNotificaciones();
