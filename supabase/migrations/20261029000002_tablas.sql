-- TABLAS
-- Reglas comunes: PK uuid que acepta el id del cliente (upsert offline idempotente), creado_en / actualizado_en.
-- atleta_id apunta a perfiles_atleta y coach_id a perfiles_coach: la FK ya garantiza el rol.
-- Las FK a ejercicios que pueden ser personalizados son diferibles: al borrar una cuenta, la cascada
-- borra el ejercicio antes que sus rutinas y sesiones, y la FK se comprueba al confirmar la transacción.
-- Fuera de ese caso siguen impidiendo borrar un ejercicio con historial.

-- CUENTA Y PERFIL
create table public.perfiles
(
    id uuid primary key references auth.users (id) on delete cascade,
    nombre text not null default '' check (char_length(nombre) <= 80),
    avatar_ruta text,
    rol public.rol_usuario, -- null hasta que el usuario lo elige; después es inmutable (trigger)
    unidades public.sistema_unidades not null default 'metrico',
    codigo_vinculo text not null unique default privado.generar_codigo_vinculo(),
    onboarding_completado boolean not null default false,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create table public.perfiles_atleta
(
    id uuid primary key references public.perfiles (id) on delete cascade,
    nivel public.nivel,
    objetivo public.objetivo,
    estatura_cm numeric(4, 1) check (estatura_cm between 50 and 260),
    rutina_activa_id uuid, -- FK agregada después de crear rutinas (referencia circular)
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create table public.perfiles_coach
(
    id uuid primary key references public.perfiles (id) on delete cascade,
    especialidad public.especialidad,
    notif_videos boolean not null default true,
    notif_entrenos boolean not null default true,
    notif_alertas boolean not null default true,
    dias_inactividad smallint not null default 5 check (dias_inactividad between 1 and 60),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create table public.perfiles_disciplinas
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    disciplina public.disciplina not null,
    es_principal boolean not null default false,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (atleta_id, disciplina)
);

create unique index perfiles_disciplinas_una_principal on public.perfiles_disciplinas (atleta_id) where es_principal;

create table public.registros_peso
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null default current_date,
    peso_kg numeric(5, 2) not null check (peso_kg > 0 and peso_kg < 500),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (atleta_id, fecha)
);

-- CATÁLOGOS
create table public.ejercicios
(
    id uuid primary key default gen_random_uuid(),
    nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
    grupo_muscular text,
    musculo_principal text,
    propietario_id uuid references public.perfiles_atleta (id) on delete cascade, -- null = ejercicio del sistema
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique nulls not distinct (propietario_id, nombre)
);

create table public.maquinas
(
    id uuid primary key default gen_random_uuid(),
    nombre text not null unique,
    uso text not null,
    grupo text not null,
    musculos text[] not null default '{}',
    pasos text[] not null default '{}',
    errores text[] not null default '{}',
    seguridad text[] not null default '{}',
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create table public.maquinas_ejercicios
(
    id uuid primary key default gen_random_uuid(),
    maquina_id uuid not null references public.maquinas (id) on delete cascade,
    ejercicio_id uuid not null references public.ejercicios (id),
    orden smallint not null check (orden > 0),
    series_sugeridas smallint not null check (series_sugeridas > 0),
    reps_sugeridas text not null, -- texto libre del catálogo ("10–12")
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (maquina_id, ejercicio_id),
    unique (maquina_id, orden)
);

create index on public.maquinas_ejercicios (ejercicio_id);

create table public.estaciones_hyrox
(
    id uuid primary key default gen_random_uuid(),
    numero smallint not null unique check (numero between 1 and 8),
    nombre text not null,
    detalle text not null,
    unidad public.unidad_estacion not null,
    critica boolean not null default false,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

-- RUTINAS Y PLAN
create table public.rutinas
(
    id uuid primary key default gen_random_uuid(),
    propietario_id uuid references public.perfiles_atleta (id) on delete cascade, -- null = plantilla del sistema
    nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
    disciplina public.disciplina,
    nivel public.nivel,
    descripcion text,
    plantilla_origen_id uuid references public.rutinas (id) on delete set null,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique nulls not distinct (propietario_id, nombre),
    unique (id, propietario_id) -- destino de las FK compuestas de las tablas hijas
);

create index on public.rutinas (plantilla_origen_id);

alter table public.perfiles_atleta
    add foreign key (rutina_activa_id) references public.rutinas (id) on delete set null;

create index on public.perfiles_atleta (rutina_activa_id);

create table public.rutinas_dias
(
    id uuid primary key default gen_random_uuid(),
    rutina_id uuid not null references public.rutinas (id) on delete cascade,
    propietario_id uuid, -- copia del dueño de la rutina para RLS; la FK compuesta impide que diverja
    orden smallint not null check (orden between 1 and 7),
    tipo_dia public.tipo_dia not null,
    titulo text not null check (char_length(titulo) <= 80),
    detalle text not null default '',
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (rutina_id, orden),
    unique (id, propietario_id),
    foreign key (rutina_id, propietario_id) references public.rutinas (id, propietario_id) on delete cascade
);

create index on public.rutinas_dias (propietario_id);

create table public.rutinas_ejercicios
(
    id uuid primary key default gen_random_uuid(),
    dia_id uuid not null references public.rutinas_dias (id) on delete cascade,
    propietario_id uuid,
    ejercicio_id uuid not null references public.ejercicios (id) deferrable initially deferred,
    orden smallint not null check (orden > 0),
    series_objetivo smallint not null check (series_objetivo > 0),
    reps_objetivo smallint not null check (reps_objetivo > 0),
    reps_objetivo_max smallint check (reps_objetivo_max >= reps_objetivo), -- rango "8–10"
    peso_objetivo_kg numeric(6, 2) check (peso_objetivo_kg >= 0),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (dia_id, orden),
    foreign key (dia_id, propietario_id) references public.rutinas_dias (id, propietario_id) on delete cascade
);

create index on public.rutinas_ejercicios (ejercicio_id);
create index on public.rutinas_ejercicios (propietario_id);

-- ESCÁNER (antes de sesiones_ejercicios, que lo referencia)
create table public.escaneos
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    foto_ruta text not null,
    maquina_detectada_id uuid references public.maquinas (id) on delete set null,
    confianza smallint check (confianza between 0 and 100),
    resultado_ia jsonb, -- respuesta cruda del servicio de IA, solo para auditoría
    resolucion public.resolucion_escaneo not null default 'pendiente',
    maquina_final_id uuid references public.maquinas (id) on delete set null,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.escaneos (atleta_id, creado_en desc);
create index on public.escaneos (maquina_detectada_id);
create index on public.escaneos (maquina_final_id);

-- ENTRENAMIENTO
-- Proceso de la sesión de fuerza (pantalla Hoy):
--   1. Al empezar se crea la sesión en 'borrador' (máximo un borrador por atleta y día) y se va guardando
--      sola mientras el atleta captura sus series; reps y peso pueden ir vacíos.
--   2. Al terminar pasa a 'completada' con completada_en; desde ahí cuenta para récords, "última vez" e historial.
-- Las tablas hijas (sesiones_ejercicios, series) repiten atleta_id para que la RLS no tenga que hacer joins;
-- la FK compuesta (padre_id, atleta_id) garantiza que ese atleta_id siempre coincida con el del padre.
create table public.sesiones
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    rutina_dia_id uuid references public.rutinas_dias (id) on delete set null,
    fecha date not null default current_date,
    titulo text not null default '' check (char_length(titulo) <= 80),
    estado public.estado_sesion not null default 'borrador',
    duracion_min smallint check (duracion_min between 0 and 1440),
    rpe smallint check (rpe between 1 and 10),
    sensaciones smallint check (sensaciones between 1 and 10),
    pump smallint check (pump between 1 and 10),
    molestia smallint check (molestia between 1 and 10),
    notas text,
    completada_en timestamptz,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (id, atleta_id),
    check ((estado = 'completada') = (completada_en is not null))
);

create index on public.sesiones (atleta_id, fecha desc);
create index on public.sesiones (rutina_dia_id);
create unique index sesiones_un_borrador_por_dia on public.sesiones (atleta_id, fecha) where estado = 'borrador';

create table public.sesiones_ejercicios
(
    id uuid primary key default gen_random_uuid(),
    sesion_id uuid not null,
    atleta_id uuid not null,
    ejercicio_id uuid not null references public.ejercicios (id) deferrable initially deferred,
    escaneo_id uuid references public.escaneos (id) on delete set null,
    orden smallint not null check (orden > 0),
    nota text,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (sesion_id, orden),
    unique (id, atleta_id),
    foreign key (sesion_id, atleta_id) references public.sesiones (id, atleta_id) on delete cascade
);

create index on public.sesiones_ejercicios (atleta_id);
create index on public.sesiones_ejercicios (ejercicio_id);
create index on public.sesiones_ejercicios (escaneo_id);

create table public.series
(
    id uuid primary key default gen_random_uuid(),
    sesion_ejercicio_id uuid not null,
    atleta_id uuid not null,
    numero smallint not null check (numero > 0),
    reps smallint check (reps > 0), -- vacío mientras es borrador
    peso_kg numeric(6, 2) check (peso_kg >= 0),
    peso_asignado_kg numeric(6, 2) check (peso_asignado_kg >= 0),
    rpe smallint check (rpe between 1 and 10),
    completada boolean not null default false,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (sesion_ejercicio_id, numero),
    foreign key (sesion_ejercicio_id, atleta_id) references public.sesiones_ejercicios (id, atleta_id) on delete cascade,
    check (not completada or (reps is not null and peso_kg is not null))
);

create index on public.series (atleta_id);

-- RUNNING
create table public.carreras
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null default current_date,
    tipo public.tipo_carrera not null,
    titulo text not null default '' check (char_length(titulo) <= 80),
    distancia_km numeric(6, 2) not null check (distancia_km > 0),
    duracion_seg integer not null check (duracion_seg > 0),
    ritmo_seg_km integer generated always as (round(duracion_seg / distancia_km)::integer) stored,
    pulso_medio smallint check (pulso_medio between 30 and 250),
    calorias integer check (calorias >= 0),
    calorias_auto boolean not null default true,
    sensaciones smallint check (sensaciones between 1 and 10),
    notas text,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.carreras (atleta_id, fecha desc);

create table public.carreras_programadas
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null,
    tipo public.tipo_carrera not null,
    titulo text not null default '' check (char_length(titulo) <= 80),
    distancia_km numeric(6, 2) check (distancia_km > 0),
    notas text,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.carreras_programadas (atleta_id, fecha);

create table public.metas_running
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    clase public.clase_meta not null,
    periodo public.periodo_meta,
    distancia_km numeric(6, 2) check (distancia_km > 0),
    objetivo numeric(8, 2) not null check (objetivo > 0),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    -- tiempo meta: distancia sin periodo; km o carreras: periodo sin distancia
    check ((clase = 'tiempo' and distancia_km is not null and periodo is null)
        or (clase <> 'tiempo' and distancia_km is null and periodo is not null))
);

create index on public.metas_running (atleta_id);

-- HYROX
create table public.simulacros
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null default current_date,
    categoria public.categoria_hyrox not null,
    notas text,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (id, atleta_id)
);

create index on public.simulacros (atleta_id, fecha desc);

create table public.simulacros_tramos
(
    id uuid primary key default gen_random_uuid(),
    simulacro_id uuid not null,
    atleta_id uuid not null,
    tipo_tramo public.tipo_tramo not null,
    orden smallint not null check (orden between 1 and 8),
    estacion_id uuid references public.estaciones_hyrox (id),
    tiempo_seg integer not null check (tiempo_seg > 0),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (simulacro_id, tipo_tramo, orden),
    foreign key (simulacro_id, atleta_id) references public.simulacros (id, atleta_id) on delete cascade,
    check ((tipo_tramo = 'estacion') = (estacion_id is not null))
);

create index on public.simulacros_tramos (atleta_id);
create index on public.simulacros_tramos (estacion_id);

-- COACH
create table public.vinculos
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    coach_id uuid not null references public.perfiles_coach (id) on delete cascade,
    iniciado_por uuid not null,
    estado public.estado_vinculo not null default 'pendiente',
    aceptado_en timestamptz,
    finalizado_en timestamptz,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    check (iniciado_por in (atleta_id, coach_id))
);

create index on public.vinculos (coach_id, estado);
create index on public.vinculos (atleta_id, estado);
create unique index vinculos_un_coach_activo on public.vinculos (atleta_id) where estado = 'activa';
create unique index vinculos_sin_duplicados on public.vinculos (atleta_id, coach_id) where estado in ('pendiente', 'activa');

create table public.revisiones
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    coach_id uuid references public.perfiles_coach (id) on delete set null,
    ejercicio_id uuid not null references public.ejercicios (id) deferrable initially deferred,
    sesion_id uuid references public.sesiones (id) on delete set null,
    video_ruta text not null unique, -- único: la política de Storage busca por esta ruta
    peso_kg numeric(6, 2) check (peso_kg >= 0),
    reps smallint check (reps > 0),
    nota text,
    estado public.estado_revision not null default 'pendiente',
    calificacion smallint check (calificacion between 1 and 5),
    retroalimentacion text,
    revisada_en timestamptz,
    vista_por_atleta boolean not null default false,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    check (estado <> 'revisada' or calificacion is not null)
);

create index on public.revisiones (atleta_id, creado_en desc);
create index on public.revisiones (coach_id, estado, creado_en desc);
create index on public.revisiones (ejercicio_id);
create index on public.revisiones (sesion_id);

create table public.revisiones_comentarios
(
    id uuid primary key default gen_random_uuid(),
    revision_id uuid not null references public.revisiones (id) on delete cascade,
    autor_id uuid not null references public.perfiles_coach (id) on delete cascade, -- solo el coach comenta
    segundo integer not null check (segundo >= 0),
    texto text not null check (char_length(btrim(texto)) between 1 and 2000),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.revisiones_comentarios (revision_id, segundo);
create index on public.revisiones_comentarios (autor_id);

create table public.mensajes
(
    id uuid primary key default gen_random_uuid(),
    vinculo_id uuid not null references public.vinculos (id) on delete cascade,
    autor_id uuid not null references public.perfiles (id) on delete cascade,
    texto text not null check (char_length(btrim(texto)) between 1 and 2000),
    leido_en timestamptz,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.mensajes (vinculo_id, creado_en);
create index on public.mensajes (autor_id);

create table public.avisos_vistos
(
    id uuid primary key default gen_random_uuid(),
    coach_id uuid not null references public.perfiles_coach (id) on delete cascade,
    clave_evento text not null check (char_length(clave_evento) <= 200),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    unique (coach_id, clave_evento)
);

-- FOTOS
create table public.fotos_progreso
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null default current_date,
    angulo public.angulo_foto not null,
    foto_ruta text not null,
    nota text,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.fotos_progreso (atleta_id, fecha desc);
