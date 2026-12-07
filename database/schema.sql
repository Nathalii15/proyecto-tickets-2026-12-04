

DROP DATABASE IF EXISTS db_tickets;
CREATE DATABASE db_tickets
    CHARACTER SET utf8mb4          -- soporta tildes, ñ y emojis
    COLLATE utf8mb4_spanish_ci;
USE db_tickets;


CREATE TABLE rol (
    id_rol       INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol   VARCHAR(20)  NOT NULL UNIQUE,
    descripcion  VARCHAR(50)  NOT NULL
);


CREATE TABLE usuario (
    id_usuario        INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo   VARCHAR(100) NOT NULL,
    correo            VARCHAR(100) NOT NULL UNIQUE,
    contrasena        VARCHAR(255) NOT NULL,
    telefono          VARCHAR(20)  NULL,
    centro_formacion  VARCHAR(150) NULL,
    id_rol            INT          NOT NULL,
    fecha_registro    DATETIME     DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES rol(id_rol)
);


CREATE TABLE categoria (
    id_categoria      INT AUTO_INCREMENT PRIMARY KEY,
    nombre_categoria  VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE ticket (
    id_ticket             INT AUTO_INCREMENT PRIMARY KEY,
    titulo                VARCHAR(150) NOT NULL,
    descripcion           TEXT         NOT NULL,
    estado                ENUM('Abierto','Asignado','Corregido','Aprobado','Rechazado')
                          NOT NULL DEFAULT 'Abierto',
    prioridad             ENUM('Sin asignar','Baja','Media','Alta')
                          NOT NULL DEFAULT 'Sin asignar',
    id_categoria          INT NOT NULL,
    id_cliente            INT NOT NULL,          -- quien crea el ticket
    id_desarrollador      INT NULL,              -- ingeniero asignado (vacío al inicio)
    fecha_creacion        DATETIME DEFAULT CURRENT_TIMESTAMP,
    ultima_actualizacion  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ticket_categoria FOREIGN KEY (id_categoria)     REFERENCES categoria(id_categoria),
    CONSTRAINT fk_ticket_cliente   FOREIGN KEY (id_cliente)       REFERENCES usuario(id_usuario),
    CONSTRAINT fk_ticket_dev       FOREIGN KEY (id_desarrollador) REFERENCES usuario(id_usuario)
);


CREATE TABLE gestion_ticket (
    id_gestion       INT AUTO_INCREMENT PRIMARY KEY,
    id_ticket        INT NOT NULL,
    id_usuario       INT NOT NULL,               -- quién hizo el cambio
    estado_anterior  VARCHAR(20) NULL,
    estado_nuevo     VARCHAR(20) NOT NULL,
    comentario       TEXT NULL,
    fecha_gestion    DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gestion_ticket  FOREIGN KEY (id_ticket)  REFERENCES ticket(id_ticket) ON DELETE CASCADE,
    CONSTRAINT fk_gestion_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);
