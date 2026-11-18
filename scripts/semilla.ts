// Semilla de desarrollo: 10 atletas y 10 coaches (vínculo 1 a 1) con 12 semanas de historial en el proyecto dev.
// Uso:  npm run semilla              → borra los usuarios @example.com y vuelve a crear todo en Supabase
//       npm run semilla -- --simular → genera los datos en memoria y los revisa, sin conectarse a nada

// IMPORTACIONES
import { randomUUID } from 'node:crypto'; // Ids de las filas, generados antes de insertar
import { readFileSync } from 'node:fs'; // Archivos de muestra y tipos generados
import { createClient } from '@supabase/supabase-js'; // Cliente de Supabase
import type { SupabaseClient } from '@supabase/supabase-js'; // Tipo del cliente
import { estaciones_hyrox } from '../src/datos/estaciones_hyrox.ts'; // Las 8 estaciones en orden
import { maquinas } from '../src/datos/maquinas.ts'; // Máquinas del escáner con sus ejercicios
import { ejercicios_inferior, ejercicios_superior, factores_nivel } from '../src/datos/plantillas_rutina.ts'; // Ejercicios y multiplicador por nivel
import { validar_contrasena } from '../src/lib/cuenta.ts'; // Reglas de contraseña de Supabase Auth
import { crear_aleatorio, redondear_2_5 } from '../src/lib/numeros.ts'; // Azar con semilla y discos de 2.5 kg
import type { Database, Enums, TablesInsert } from '../src/tipos/supabase.ts'; // Tipos generados de la base de datos

// TIPOS
type Cliente = SupabaseClient<Database>;
type Tabla = keyof Database['public']['Tables'];
type Fila = Record<string, unknown>;

interface Paso
{
    tabla: Tabla;
    filas: Fila[];
}

interface ConfigAtleta
{
    nombre: string;
    disciplina: Enums<'disciplina'>;
    secundaria: Enums<'disciplina'> | null;
    nivel: Enums<'nivel'>;
    objetivo: Enums<'objetivo'>;
    estatura: number;
    peso: number;
}

interface ConfigCoach
{
    nombre: string;
    dias_inactividad: number;
}

interface EjercicioDia
{
    nombre: string;
    series: number;
    reps: number;
    peso: number;
}

interface DiaRutina
{
    orden: number;
    tipo: Enums<'tipo_dia'>;
    titulo: string;
    detalle: string;
    ejercicios: readonly EjercicioDia[];
    carrera: Enums<'tipo_carrera'> | null;
}

interface Usuario
{
    id: string;
    correo: string;
}

interface Archivo
{
    bucket: 'fotos_progreso' | 'escaneos' | 'videos_tecnica';
    ruta: string;
}

interface Catalogo
{
    pasos: Paso[];
    ejercicios: Map<string, string>;
    maquinas: Map<string, string>;
    estaciones: Map<number, string>;
    plantillas: Map<Enums<'disciplina'>, string>;
}

interface Datos
{
    pasos: Paso[];
    perfiles: TablesInsert<'perfiles'>[];
    perfiles_coach: TablesInsert<'perfiles_coach'>[];
    perfiles_atleta: TablesInsert<'perfiles_atleta'>[];
    archivos: Archivo[];
}

// VARIABLES
const ref_dev = 'frubxebuuxiqivrkelxw'; // Único proyecto donde se permite correr la semilla
const dominio_semilla = '@example.com'; // Dominio reservado: ningún correo llega a una persona real
const tam_lote = 500; // Filas por petición de insert
const semanas_historial = 12; // Semanas de historial hacia atrás
const imagen_muestra = 'public/assets/imagenes/foto_15.png'; // 17 KB
const video_muestra = 'public/assets/videos/tecnica_bucle-ligero.mp4'; // 220 KB
const buckets: readonly Archivo['bucket'][] = ['fotos_progreso', 'escaneos', 'videos_tecnica'];
const columnas_automaticas = new Set(['id', 'creado_en', 'actualizado_en', 'codigo_vinculo', 'rol', 'ritmo_seg_km']); // Las pone la base de datos
const columnas_generadas = new Set(['ritmo_seg_km']); // Insertarlas da error

// Columnas que quedan en null a propósito, con la regla que lo exige
const excepciones_null: Record<string, string> = {
    'ejercicios.propietario_id': 'null = ejercicio del sistema (catálogo)',
    'rutinas.propietario_id': 'null = rutina plantilla del sistema',
    'rutinas.plantilla_origen_id': 'una plantilla no sale de otra plantilla',
    'rutinas_dias.propietario_id': 'días de una rutina plantilla (copia el dueño null de la rutina)',
    'rutinas_ejercicios.propietario_id': 'ejercicios de una rutina plantilla (copia el dueño null de la rutina)',
    'metas_running.periodo': 'CHECK: una meta de tiempo no lleva periodo',
    'metas_running.distancia_km': 'CHECK: una meta de km o de carreras no lleva distancia',
    'simulacros_tramos.estacion_id': 'CHECK: solo los tramos de estación llevan estación (carrera y roxzone no)',
    'vinculos.finalizado_en': 'el vínculo sigue activo',
    'sesiones_ejercicios.escaneo_id': 'solo los ejercicios agregados desde un escaneo lo llevan',
};

// 10 atletas: 4 de hipertrofia, 3 de running y 3 de hyrox
const config_atletas: readonly ConfigAtleta[] = [
    { nombre: 'Sofía Ramírez Torres', disciplina: 'hipertrofia', secundaria: 'running', nivel: 'intermedio', objetivo: 'volumen', estatura: 165, peso: 61 },
    { nombre: 'Diego Hernández López', disciplina: 'hipertrofia', secundaria: null, nivel: 'avanzado', objetivo: 'volumen', estatura: 178, peso: 82 },
    { nombre: 'Valeria Martínez Cruz', disciplina: 'hipertrofia', secundaria: 'hyrox', nivel: 'principiante', objetivo: 'definicion', estatura: 160, peso: 64 },
    { nombre: 'Emiliano García Ruiz', disciplina: 'hipertrofia', secundaria: null, nivel: 'intermedio', objetivo: 'definicion', estatura: 175, peso: 88 },
    { nombre: 'Camila Flores Mendoza', disciplina: 'running', secundaria: null, nivel: 'avanzado', objetivo: 'resistencia', estatura: 163, peso: 54 },
    { nombre: 'Santiago Morales Vega', disciplina: 'running', secundaria: 'hipertrofia', nivel: 'principiante', objetivo: 'resistencia', estatura: 180, peso: 79 },
    { nombre: 'Regina Castillo Ortiz', disciplina: 'running', secundaria: null, nivel: 'intermedio', objetivo: 'definicion', estatura: 168, peso: 60 },
    { nombre: 'Mateo Jiménez Rojas', disciplina: 'hyrox', secundaria: 'running', nivel: 'avanzado', objetivo: 'resistencia', estatura: 182, peso: 80 },
    { nombre: 'Ximena Reyes Navarro', disciplina: 'hyrox', secundaria: null, nivel: 'intermedio', objetivo: 'volumen', estatura: 170, peso: 66 },
    { nombre: 'Leonardo Aguilar Soto', disciplina: 'hyrox', secundaria: 'hipertrofia', nivel: 'principiante', objetivo: 'resistencia', estatura: 176, peso: 85 },
];

// 10 coaches; el coach N entrena al atleta N y su especialidad sale de la disciplina de ese atleta
const config_coaches: readonly ConfigCoach[] = [
    { nombre: 'Andrés Domínguez Peña', dias_inactividad: 5 },
    { nombre: 'Mariana Vargas Salazar', dias_inactividad: 4 },
    { nombre: 'Ricardo Guzmán Ibarra', dias_inactividad: 7 },
    { nombre: 'Fernanda Ríos Montes', dias_inactividad: 5 },
    { nombre: 'Jorge Medina Arellano', dias_inactividad: 3 },
    { nombre: 'Daniela Cortés Fuentes', dias_inactividad: 6 },
    { nombre: 'Alejandro Pineda Lara', dias_inactividad: 4 },
    { nombre: 'Paola Sandoval Ochoa', dias_inactividad: 5 },
    { nombre: 'Héctor Valdez Cárdenas', dias_inactividad: 3 },
    { nombre: 'Lucía Espinoza Barrera', dias_inactividad: 6 },
];

// Especialidad del coach según la disciplina principal de su atleta
const especialidad_de: Record<Enums<'disciplina'>, Enums<'especialidad'>> = { hipertrofia: 'fuerza', running: 'running', hyrox: 'hyrox' };

// Nivel de la base de datos al texto que usa factores_nivel
const nivel_texto: Record<Enums<'nivel'>, keyof typeof factores_nivel> = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' };

// Grupo y músculo principal de los ejercicios de las plantillas
const musculos_plantilla: Record<string, [string, string]> = {
    'Press banca inclinado': ['Pecho', 'Pectoral superior'],
    'Remo con barra': ['Espalda', 'Dorsal ancho'],
    'Press militar': ['Hombro', 'Deltoides anterior'],
    'Dominadas lastradas': ['Espalda', 'Dorsal ancho'],
    'Curl con barra': ['Brazo', 'Bíceps'],
    'Extensión de tríceps en polea': ['Brazo', 'Tríceps'],
    'Sentadilla trasera': ['Pierna', 'Cuádriceps'],
    'Peso muerto rumano': ['Pierna', 'Isquiotibiales'],
    'Prensa de pierna 45°': ['Pierna', 'Cuádriceps'],
    'Zancadas con mancuerna': ['Pierna', 'Glúteo'],
    'Curl femoral': ['Pierna', 'Isquiotibiales'],
    'Elevación de talones': ['Pierna', 'Pantorrilla'],
    'SkiErg': ['HYROX', 'Cuerpo completo'],
    'Sled push': ['HYROX', 'Cuádriceps'],
    'Sled pull': ['HYROX', 'Espalda'],
    'Burpee broad jump': ['HYROX', 'Cuerpo completo'],
    'Remo ergómetro': ['HYROX', 'Espalda'],
    'Farmers carry': ['HYROX', 'Agarre'],
    'Sandbag lunges': ['HYROX', 'Glúteo'],
    'Wall balls': ['HYROX', 'Cuádriceps'],
};

// Ejercicios de estación HYROX (reps: metros, tramos o repeticiones; peso base en kg)
const ejercicios_estacion: Record<string, EjercicioDia> = {
    ski: { nombre: 'SkiErg', series: 4, reps: 250, peso: 0 },
    empuje: { nombre: 'Sled push', series: 4, reps: 4, peso: 100 },
    arrastre: { nombre: 'Sled pull', series: 4, reps: 4, peso: 80 },
    burpee: { nombre: 'Burpee broad jump', series: 3, reps: 10, peso: 0 },
    remo: { nombre: 'Remo ergómetro', series: 4, reps: 250, peso: 0 },
    granjero: { nombre: 'Farmers carry', series: 4, reps: 2, peso: 24 },
    zancadas: { nombre: 'Sandbag lunges', series: 3, reps: 20, peso: 15 },
    balon: { nombre: 'Wall balls', series: 4, reps: 20, peso: 6 },
};

// Ejercicios propios que algunos atletas agregan a su rutina: [nombre, grupo, músculo, series, reps, peso]
const ejercicios_propios: readonly [string, string, string, number, number, number][] = [
    ['Hip thrust con barra', 'Glúteo', 'Glúteo mayor', 3, 10, 60],
    ['Face pull', 'Hombro', 'Deltoides posterior', 3, 15, 20],
    ['Press Pallof', 'Core', 'Oblicuos', 3, 12, 15],
    ['Remo en anillas', 'Espalda', 'Romboides', 3, 12, 0],
];

// Notas de las listas de texto
const notas_sesion = ['Buena energía, subí carga en el primero.', 'Dormí poco, mantuve las cargas.', 'Técnica sólida en todo.', 'Molestia leve en el hombro, bajé el peso.', 'Sesión corta por trabajo.', 'Mucho calor en el gimnasio.'];
const notas_ejercicio = ['Controlar la bajada.', 'Subir 2.5 kg la próxima.', 'Rango completo.', 'Pausa de 2 s abajo.', 'Agarre más cerrado.'];
const notas_carrera = ['Piernas frescas, buen ritmo.', 'Viento en contra la segunda mitad.', 'Ritmo constante de principio a fin.', 'Cuesta al final, buena cadencia.', 'Mucho calor, hidraté cada 3 km.'];
const notas_simulacro = ['Me faltó aire en los wall balls.', 'Buen ritmo en la carrera, mejorar transiciones.', 'Sled push muy pesado hoy.', 'Mejor marca personal.'];
const notas_foto = ['En ayunas, misma luz que la anterior.', 'Después de entrenar.', 'Por la mañana, luz natural.'];
const notas_revision = ['¿Voy bien de profundidad?', 'Siento que se me arquea la espalda.', 'Primera vez con esta carga.', '¿Está bien la posición de los pies?'];
const retroalimentaciones = ['Buena profundidad. Mantén el pecho arriba al subir.', 'Controla la fase excéntrica, estás dejando caer el peso.', 'Excelente técnica, puedes subir 2.5 kg.', 'Abre un poco más los pies y empuja con el talón.'];
const comentarios_video = ['Aquí pierdes tensión en el core.', 'Buen bloqueo en este punto.', 'Las rodillas se van hacia dentro.', 'Bien la respiración antes de bajar.', 'Este es el ritmo que quiero en todas las reps.'];
const mensajes_atleta = ['Coach, ya terminé la sesión de hoy.', '¿Puedo cambiar el día de pierna por el sábado?', 'Me sentí muy bien en la tirada larga.', 'Tengo una molestia leve en la rodilla.', '¿Subo la carga la próxima semana?', 'Ya subí el video de la sentadilla.', 'Esta semana dormí poco, ¿ajustamos volumen?', 'Gracias por la retroalimentación.'];
const mensajes_coach = ['¡Excelente trabajo esta semana!', 'Sí, muévelo al sábado sin problema.', 'Baja un poco el volumen y avísame cómo sigues.', 'Ya revisé tu video, deja comentarios en el segundo 8.', 'La próxima semana subimos 2.5 kg.', 'Recuerda hidratarte bien antes de correr.', 'Vas muy bien con la progresión.', 'Descansa bien este fin de semana.'];

// FUNCIONES
// Fecha local en formato AAAA-MM-DD
function clave(fecha_val: Date)
{
    return `${fecha_val.getFullYear()}-${String(fecha_val.getMonth() + 1).padStart(2, '0')}-${String(fecha_val.getDate()).padStart(2, '0')}`;
}

// Fecha desplazada n días
function mas_dias(fecha_val: Date, dias_val: number)
{
    return new Date(fecha_val.getFullYear(), fecha_val.getMonth(), fecha_val.getDate() + dias_val);
}

// Marca de tiempo ISO de una fecha a cierta hora y minuto
function a_las(fecha_val: Date, hora_val: number, minuto_val = 0)
{
    return new Date(fecha_val.getFullYear(), fecha_val.getMonth(), fecha_val.getDate(), hora_val, minuto_val).toISOString();
}

// Entero entre min y max, ambos incluidos
function entero(azar_val: () => number, min_val: number, max_val: number)
{
    return min_val + Math.floor(azar_val() * (max_val - min_val + 1));
}

// Elemento al azar de una lista
function elegir<T>(azar_val: () => number, lista_val: readonly T[])
{
    return lista_val[Math.floor(azar_val() * lista_val.length)];
}

// Redondeo a 2 decimales
function dos_decimales(valor_val: number)
{
    return Math.round(valor_val * 100) / 100;
}

// Lanza un error si la condición no se cumple
function revisar(condicion_val: boolean, mensaje_val: string)
{
    if (!condicion_val)
    {
        throw new Error('Revisión de la semilla: ' + mensaje_val);
    }
}

// Convierte una tupla [nombre, series, reps, peso] de las plantillas en ejercicio del día
function de_tupla(tupla_val: readonly [string, number, number, number]): EjercicioDia
{
    return { nombre: tupla_val[0], series: tupla_val[1], reps: tupla_val[2], peso: tupla_val[3] };
}

// Días de la rutina de cada disciplina (orden = día de la semana, 1 = lunes)
function dias_de(disciplina_val: Enums<'disciplina'>): DiaRutina[]
{
    const superior_val = ejercicios_superior.map(de_tupla); // 6 de tren superior
    const inferior_val = ejercicios_inferior.map(de_tupla); // 6 de tren inferior
    const e_val = ejercicios_estacion; // Estaciones HYROX

    // Hipertrofia: 4 de fuerza y un rodaje
    if (disciplina_val === 'hipertrofia')
    {
        return [
            { orden: 1, tipo: 'fuerza', titulo: 'Upper Body', detalle: 'Hipertrofia · 6 ejercicios', ejercicios: superior_val, carrera: null },
            { orden: 2, tipo: 'fuerza', titulo: 'Lower Body', detalle: 'Hipertrofia · 6 ejercicios', ejercicios: inferior_val, carrera: null },
            { orden: 4, tipo: 'fuerza', titulo: 'Upper Body', detalle: 'Hipertrofia · 6 ejercicios', ejercicios: superior_val, carrera: null },
            { orden: 5, tipo: 'fuerza', titulo: 'Lower Body', detalle: 'Hipertrofia · 6 ejercicios', ejercicios: inferior_val, carrera: null },
            { orden: 6, tipo: 'running', titulo: 'Rodaje suave', detalle: '5 km · zona 2', ejercicios: [], carrera: 'rodaje' },
        ];
    }

    // Running: 3 de fuerza y 3 carreras
    if (disciplina_val === 'running')
    {
        return [
            { orden: 1, tipo: 'fuerza', titulo: 'Fuerza tren inferior', detalle: '5 ejercicios', ejercicios: inferior_val.slice(0, 5), carrera: null },
            { orden: 2, tipo: 'running', titulo: 'Series', detalle: '6 × 800 m', ejercicios: [], carrera: 'series' },
            { orden: 3, tipo: 'running', titulo: 'Rodaje', detalle: '8 km · zona 2', ejercicios: [], carrera: 'rodaje' },
            { orden: 4, tipo: 'fuerza', titulo: 'Upper Body', detalle: '5 ejercicios', ejercicios: superior_val.slice(0, 5), carrera: null },
            { orden: 5, tipo: 'fuerza', titulo: 'Fuerza full body', detalle: '4 ejercicios', ejercicios: [superior_val[1], inferior_val[1], superior_val[2], inferior_val[3]], carrera: null },
            { orden: 6, tipo: 'running', titulo: 'Tirada larga', detalle: '14 km', ejercicios: [], carrera: 'tirada_larga' },
        ];
    }

    // HYROX: 2 de fuerza, 2 de estaciones y 2 carreras
    return [
        { orden: 1, tipo: 'fuerza', titulo: 'Fuerza + estaciones', detalle: '6 ejercicios', ejercicios: [...inferior_val.slice(0, 4), e_val.balon, e_val.empuje], carrera: null },
        { orden: 2, tipo: 'running', titulo: 'Carrera a ritmo', detalle: '6 km', ejercicios: [], carrera: 'tempo' },
        { orden: 3, tipo: 'hyrox', titulo: 'Estaciones', detalle: 'Trineo, remo y wall balls', ejercicios: [e_val.empuje, e_val.arrastre, e_val.remo, e_val.balon], carrera: null },
        { orden: 4, tipo: 'fuerza', titulo: 'Upper Body', detalle: '6 ejercicios', ejercicios: superior_val, carrera: null },
        { orden: 5, tipo: 'hyrox', titulo: 'Compromised run', detalle: '4 × (1 km + estación)', ejercicios: [e_val.ski, e_val.burpee, e_val.granjero, e_val.zancadas], carrera: null },
        { orden: 6, tipo: 'running', titulo: 'Rodaje largo', detalle: '10 km · zona 2', ejercicios: [], carrera: 'rodaje' },
    ];
}

// Distancia en km de cada tipo de carrera, con progresión semanal
function distancia_carrera(tipo_val: Enums<'tipo_carrera'>, semana_val: number, azar_val: () => number)
{
    const base_val: Record<Enums<'tipo_carrera'>, number> = { rodaje: 6, series: 7, tempo: 6, tirada_larga: 12, competencia: 10, libre: 5 }; // km base

    if (tipo_val === 'competencia')
    {
        return 10;
    }

    return dos_decimales(base_val[tipo_val] + (tipo_val === 'tirada_larga' ? semana_val * 0.5 : 0) + azar_val() * 1.5);
}

// Catálogo completo en memoria: estaciones, ejercicios del sistema, máquinas y rutinas plantilla
function crear_catalogo_local(): Catalogo
{
    const estaciones_val = estaciones_hyrox.map((estacion_val) => ({ id: randomUUID(), numero: estacion_val.numero, nombre: estacion_val.nombre, detalle: estacion_val.detalle, unidad: estacion_val.unidad, critica: estacion_val.critica ?? false })) satisfies TablesInsert<'estaciones_hyrox'>[]; // 8 estaciones
    const ejercicios_val = new Map<string, TablesInsert<'ejercicios'>>(); // Del sistema, sin repetir nombre

    // Ejercicios de las plantillas y de las estaciones, con su músculo
    for (const [nombre_val, [grupo_val, musculo_val]] of Object.entries(musculos_plantilla))
    {
        ejercicios_val.set(nombre_val, { id: randomUUID(), nombre: nombre_val, grupo_muscular: grupo_val, musculo_principal: musculo_val, propietario_id: null });
    }

    // Ejercicios de las máquinas que aún no estén
    for (const maquina_val of maquinas)
    {
        for (const ejercicio_val of maquina_val.ejercicios)
        {
            if (!ejercicios_val.has(ejercicio_val.nombre))
            {
                ejercicios_val.set(ejercicio_val.nombre, { id: randomUUID(), nombre: ejercicio_val.nombre, grupo_muscular: maquina_val.grupo, musculo_principal: ejercicio_val.musculo, propietario_id: null });
            }
        }
    }

    const ids_ejercicio = new Map([...ejercicios_val].map(([nombre_val, fila_val]) => [nombre_val, fila_val.id as string])); // Nombre → id
    const maquinas_val: TablesInsert<'maquinas'>[] = maquinas.map((maquina_val) => ({ id: randomUUID(), nombre: maquina_val.nombre, uso: maquina_val.uso, grupo: maquina_val.grupo, musculos: maquina_val.musculos, pasos: maquina_val.pasos, errores: maquina_val.errores, seguridad: maquina_val.seguridad })); // Máquinas
    const maquinas_ejercicios_val: TablesInsert<'maquinas_ejercicios'>[] = maquinas.flatMap((maquina_val, indice_val) => maquina_val.ejercicios.map((ejercicio_val, orden_val) => ({ maquina_id: maquinas_val[indice_val].id as string, ejercicio_id: ids_ejercicio.get(ejercicio_val.nombre) as string, orden: orden_val + 1, series_sugeridas: ejercicio_val.series, reps_sugeridas: ejercicio_val.reps }))); // Ejercicios de cada máquina
    const rutinas_val: TablesInsert<'rutinas'>[] = []; // Plantillas
    const dias_val: TablesInsert<'rutinas_dias'>[] = []; // Días de las plantillas
    const ejercicios_dia_val: TablesInsert<'rutinas_ejercicios'>[] = []; // Ejercicios de las plantillas
    const plantillas_val = new Map<Enums<'disciplina'>, string>(); // Disciplina → id de la plantilla

    // Una plantilla por disciplina, con las cargas base
    for (const disciplina_val of ['hipertrofia', 'running', 'hyrox'] as const)
    {
        const rutina_id = randomUUID(); // Id de la plantilla

        plantillas_val.set(disciplina_val, rutina_id);
        rutinas_val.push({ id: rutina_id, propietario_id: null, nombre: `Plantilla ${disciplina_val}`, disciplina: disciplina_val, nivel: 'intermedio', descripcion: `Plan semanal base de ${disciplina_val} para nivel intermedio.`, plantilla_origen_id: null });

        // Días y ejercicios de la plantilla
        for (const dia_val of dias_de(disciplina_val))
        {
            const dia_id = randomUUID(); // Id del día

            dias_val.push({ id: dia_id, rutina_id: rutina_id, propietario_id: null, orden: dia_val.orden, tipo_dia: dia_val.tipo, titulo: dia_val.titulo, detalle: dia_val.detalle });
            dia_val.ejercicios.forEach((ejercicio_val, orden_val) => ejercicios_dia_val.push({ dia_id: dia_id, propietario_id: null, ejercicio_id: ids_ejercicio.get(ejercicio_val.nombre) as string, orden: orden_val + 1, series_objetivo: ejercicio_val.series, reps_objetivo: ejercicio_val.reps, reps_objetivo_max: ejercicio_val.reps + 2, peso_objetivo_kg: ejercicio_val.peso }));
        }
    }

    return {
        pasos: [
            { tabla: 'estaciones_hyrox', filas: estaciones_val },
            { tabla: 'ejercicios', filas: [...ejercicios_val.values()] },
            { tabla: 'maquinas', filas: maquinas_val },
            { tabla: 'maquinas_ejercicios', filas: maquinas_ejercicios_val },
            { tabla: 'rutinas', filas: rutinas_val },
            { tabla: 'rutinas_dias', filas: dias_val },
            { tabla: 'rutinas_ejercicios', filas: ejercicios_dia_val },
        ],
        ejercicios: ids_ejercicio,
        maquinas: new Map(maquinas_val.map((maquina_val) => [maquina_val.nombre, maquina_val.id as string])),
        estaciones: new Map(estaciones_val.map((estacion_val) => [estacion_val.numero, estacion_val.id])),
        plantillas: plantillas_val,
    };
}

// Historial completo de los 20 usuarios a partir de sus ids y del catálogo
function generar_datos(atletas_val: Usuario[], coaches_val: Usuario[], catalogo_val: Catalogo, hoy_val: Date): Datos
{
    const azar_val = crear_aleatorio('virtus-semilla'); // Mismos valores en cada corrida
    const lunes_actual = mas_dias(hoy_val, -((hoy_val.getDay() + 6) % 7)); // Lunes de esta semana
    const inicio_val = mas_dias(lunes_actual, -7 * semanas_historial); // Lunes de hace 12 semanas
    const t: { [T in Tabla]?: TablesInsert<T>[] } = {}; // Filas por tabla
    const datos_val: Datos = { pasos: [], perfiles: [], perfiles_coach: [], perfiles_atleta: [], archivos: [] };

    // Agrega filas a su tabla
    function agregar<T extends Tabla>(tabla_val: T, ...filas_val: TablesInsert<T>[])
    {
        (t[tabla_val] ??= [] as never as TablesInsert<T>[] & undefined)?.push(...filas_val);
    }

    // Perfiles de los coaches
    coaches_val.forEach((coach_val, indice_val) =>
    {
        const avatar_ruta = `${coach_val.id}/avatar.png`; // Foto de perfil dentro de su carpeta

        datos_val.archivos.push({ bucket: 'fotos_progreso', ruta: avatar_ruta });
        datos_val.perfiles.push({ id: coach_val.id, nombre: config_coaches[indice_val].nombre, avatar_ruta: avatar_ruta, unidades: 'metrico', onboarding_completado: true });
        datos_val.perfiles_coach.push({ id: coach_val.id, especialidad: especialidad_de[config_atletas[indice_val].disciplina], notif_videos: true, notif_entrenos: indice_val % 3 !== 0, notif_alertas: indice_val % 4 !== 1, dias_inactividad: config_coaches[indice_val].dias_inactividad });
    });

    // Datos de cada atleta
    atletas_val.forEach((atleta_val, indice_val) =>
    {
        const config_val = config_atletas[indice_val]; // Perfil del atleta
        const coach_val = coaches_val[indice_val]; // Su coach (1 a 1)
        const factor_val = factores_nivel[nivel_texto[config_val.nivel]] * (0.9 + azar_val() * 0.2); // Cargas según nivel y persona
        const ritmo_val = { principiante: 400, intermedio: 330, avanzado: 280 }[config_val.nivel]; // Segundos por km en rodaje
        const tendencia_val = { volumen: 0.15, definicion: -0.3, resistencia: -0.05 }[config_val.objetivo]; // kg por semana
        const hora_val = indice_val % 2 === 0 ? 7 : 19; // Entrena temprano o en la tarde
        const avatar_ruta = `${atleta_val.id}/avatar.png`; // Foto de perfil

        // Perfil y disciplinas
        datos_val.archivos.push({ bucket: 'fotos_progreso', ruta: avatar_ruta });
        datos_val.perfiles.push({ id: atleta_val.id, nombre: config_val.nombre, avatar_ruta: avatar_ruta, unidades: 'metrico', onboarding_completado: true });
        agregar('perfiles_disciplinas', { atleta_id: atleta_val.id, disciplina: config_val.disciplina, es_principal: true });

        if (config_val.secundaria)
        {
            agregar('perfiles_disciplinas', { atleta_id: atleta_val.id, disciplina: config_val.secundaria, es_principal: false });
        }

        // Pesaje semanal con tendencia según el objetivo (13 pesajes, el último hoy)
        for (let semana_val = 0; semana_val <= semanas_historial; semana_val++)
        {
            agregar('registros_peso', { atleta_id: atleta_val.id, fecha: clave(mas_dias(hoy_val, -7 * (semanas_historial - semana_val))), peso_kg: dos_decimales(config_val.peso + tendencia_val * semana_val + (azar_val() - 0.5) * 0.6) });
        }

        // Ejercicios propios: 1 o 2 por atleta, al final del primer día de fuerza
        const propios_val: EjercicioDia[] = []; // Ejercicios propios del atleta
        const ids_ejercicio = new Map(catalogo_val.ejercicios); // Catálogo más los propios

        for (let k_val = 0; k_val < (indice_val % 2 === 0 ? 2 : 1); k_val++)
        {
            const [nombre_val, grupo_val, musculo_val, series_val, reps_val, peso_val] = ejercicios_propios[(indice_val + k_val) % ejercicios_propios.length]; // Ejercicio elegido
            const ejercicio_id = randomUUID(); // Id del ejercicio propio

            ids_ejercicio.set(nombre_val, ejercicio_id);
            propios_val.push({ nombre: nombre_val, series: series_val, reps: reps_val, peso: peso_val });
            agregar('ejercicios', { id: ejercicio_id, nombre: nombre_val, grupo_muscular: grupo_val, musculo_principal: musculo_val, propietario_id: atleta_val.id });
        }

        // Rutina propia copiada de la plantilla, con los ejercicios propios en el primer día
        const rutina_id = randomUUID(); // Rutina activa
        const dias_val = dias_de(config_val.disciplina).map((dia_val, posicion_val) => ({ ...dia_val, id: randomUUID(), ejercicios: posicion_val === 0 ? [...dia_val.ejercicios, ...propios_val] : dia_val.ejercicios })); // Días con id

        agregar('rutinas', { id: rutina_id, propietario_id: atleta_val.id, nombre: `Rutina de ${config_val.nombre.split(' ')[0]}`, disciplina: config_val.disciplina, nivel: config_val.nivel, descripcion: `Rutina personal de ${config_val.disciplina}, ${dias_val.length} días por semana.`, plantilla_origen_id: catalogo_val.plantillas.get(config_val.disciplina) as string });

        // Días y ejercicios de la rutina, con cargas según el nivel
        for (const dia_val of dias_val)
        {
            agregar('rutinas_dias', { id: dia_val.id, rutina_id: rutina_id, propietario_id: atleta_val.id, orden: dia_val.orden, tipo_dia: dia_val.tipo, titulo: dia_val.titulo, detalle: dia_val.detalle });
            dia_val.ejercicios.forEach((ejercicio_val, orden_val) => agregar('rutinas_ejercicios', { dia_id: dia_val.id, propietario_id: atleta_val.id, ejercicio_id: ids_ejercicio.get(ejercicio_val.nombre) as string, orden: orden_val + 1, series_objetivo: ejercicio_val.series, reps_objetivo: ejercicio_val.reps, reps_objetivo_max: ejercicio_val.reps + 2, peso_objetivo_kg: redondear_2_5(ejercicio_val.peso * factor_val) }));
        }

        datos_val.perfiles_atleta.push({ id: atleta_val.id, nivel: config_val.nivel, objetivo: config_val.objetivo, estatura_cm: config_val.estatura, rutina_activa_id: rutina_id });

        // Escaneos: 3 o 4, el último corregido a mano
        const escaneos_val: { id: string; fecha: string; maquina: string }[] = []; // Para enlazarlos con una sesión

        for (let k_val = 0; k_val < (indice_val % 2 === 0 ? 4 : 3); k_val++)
        {
            const fecha_val = mas_dias(inicio_val, 7 * (1 + k_val * 3)); // Semanas 1, 4, 7 y 10
            const detectada_val = elegir(azar_val, maquinas); // Máquina que propone el escáner
            const manual_val = k_val === 2; // El tercero lo corrige el atleta
            const final_val = manual_val ? maquinas[(maquinas.indexOf(detectada_val) + 1) % maquinas.length] : detectada_val; // Máquina confirmada
            const confianza_val = manual_val ? entero(azar_val, 55, 69) : entero(azar_val, 80, 97); // Confianza del modelo
            const escaneo_id = randomUUID(); // Id del escaneo
            const foto_ruta = `${atleta_val.id}/${escaneo_id}.png`; // Foto en Storage

            datos_val.archivos.push({ bucket: 'escaneos', ruta: foto_ruta });
            escaneos_val.push({ id: escaneo_id, fecha: clave(fecha_val), maquina: final_val.ejercicios[0].nombre });
            agregar('escaneos', { id: escaneo_id, atleta_id: atleta_val.id, foto_ruta: foto_ruta, maquina_detectada_id: catalogo_val.maquinas.get(detectada_val.nombre) as string, confianza: confianza_val, resultado_ia: { maquina: detectada_val.nombre, confianza: confianza_val, alternativas: [final_val.nombre], modelo: 'escaner-simulado' }, resolucion: manual_val ? 'manual' : 'confirmada', maquina_final_id: catalogo_val.maquinas.get(final_val.nombre) as string, creado_en: a_las(fecha_val, 18, 30) });
        }

        // Sesiones de fuerza y estaciones: cada día de la rutina con ejercicios, hasta ayer
        const sesiones_val: { id: string; fecha: string; ejercicios: { id: string; ejercicio_id: string; series: { reps: number; peso: number }[] }[] }[] = []; // Para revisiones
        let pendiente_escaneo = 0; // Siguiente escaneo por enlazar

        for (let semana_val = 0; semana_val <= semanas_historial; semana_val++)
        {
            const omitida_val = config_val.disciplina !== 'running' && azar_val() < 0.15 ? entero(azar_val, 0, 3) : -1; // A veces falta un día (nunca baja de 3 por semana)
            let posicion_val = -1; // Posición del día de fuerza en la semana

            for (const dia_val of dias_val)
            {
                const fecha_val = mas_dias(inicio_val, 7 * semana_val + dia_val.orden - 1); // Fecha de la sesión

                if (dia_val.ejercicios.length === 0 || fecha_val >= hoy_val)
                {
                    continue;
                }

                posicion_val = posicion_val + 1;

                if (posicion_val === omitida_val)
                {
                    continue;
                }

                const sesion_id = randomUUID(); // Id de la sesión
                const duracion_val = entero(azar_val, 45, 80); // Minutos
                const progreso_val = 1 + 0.01 * semana_val; // +1 % de carga por semana
                const ejercicios_sesion = [...dia_val.ejercicios]; // Ejercicios del día
                const escaneo_val = escaneos_val[pendiente_escaneo]; // Escaneo que aún no se usa

                // El primer día de entrenamiento después de un escaneo agrega el ejercicio de esa máquina
                if (escaneo_val && clave(fecha_val) >= escaneo_val.fecha)
                {
                    ejercicios_sesion.push({ nombre: escaneo_val.maquina, series: 3, reps: 12, peso: 30 });
                }

                agregar('sesiones', { id: sesion_id, atleta_id: atleta_val.id, rutina_dia_id: dia_val.id, fecha: clave(fecha_val), titulo: dia_val.titulo, estado: 'completada', duracion_min: duracion_val, rpe: entero(azar_val, 6, 9), sensaciones: entero(azar_val, 5, 9), pump: entero(azar_val, 5, 9), molestia: entero(azar_val, 1, 3), notas: elegir(azar_val, notas_sesion), completada_en: a_las(fecha_val, hora_val + 1, duracion_val - 45 + 15) });
                sesiones_val.push({ id: sesion_id, fecha: clave(fecha_val), ejercicios: [] });

                // Ejercicios de la sesión y sus series completadas
                ejercicios_sesion.forEach((ejercicio_val, orden_val) =>
                {
                    const sesion_ejercicio_id = randomUUID(); // Id del ejercicio en la sesión
                    const es_escaneo = escaneo_val !== undefined && orden_val === dia_val.ejercicios.length; // El agregado desde el escáner
                    const asignado_val = redondear_2_5(ejercicio_val.peso * factor_val * progreso_val); // Carga planeada
                    const series_val: { reps: number; peso: number }[] = []; // Series hechas

                    agregar('sesiones_ejercicios', { id: sesion_ejercicio_id, sesion_id: sesion_id, atleta_id: atleta_val.id, ejercicio_id: ids_ejercicio.get(ejercicio_val.nombre) as string, escaneo_id: es_escaneo ? escaneo_val.id : null, orden: orden_val + 1, nota: elegir(azar_val, notas_ejercicio) });

                    // Series: la última a veces con 2.5 kg menos
                    for (let numero_val = 1; numero_val <= ejercicio_val.series; numero_val++)
                    {
                        const reps_val = Math.max(1, ejercicio_val.reps + entero(azar_val, -1, 1)); // Reps logradas
                        const peso_val = Math.max(0, numero_val === ejercicio_val.series && azar_val() < 0.3 ? asignado_val - 2.5 : asignado_val); // Peso usado

                        series_val.push({ reps: reps_val, peso: peso_val });
                        agregar('series', { sesion_ejercicio_id: sesion_ejercicio_id, atleta_id: atleta_val.id, numero: numero_val, reps: reps_val, peso_kg: peso_val, peso_asignado_kg: asignado_val, rpe: Math.min(10, 6 + numero_val + entero(azar_val, 0, 1)), completada: true });
                    }

                    sesiones_val[sesiones_val.length - 1].ejercicios.push({ id: sesion_ejercicio_id, ejercicio_id: ids_ejercicio.get(ejercicio_val.nombre) as string, series: series_val });
                });

                if (escaneo_val && clave(fecha_val) >= escaneo_val.fecha)
                {
                    pendiente_escaneo = pendiente_escaneo + 1;
                }
            }
        }

        // Carreras de cada día de running de la rutina; la tirada de la semana 8 es una competencia
        for (let semana_val = 0; semana_val <= semanas_historial; semana_val++)
        {
            for (const dia_val of dias_val)
            {
                const fecha_val = mas_dias(inicio_val, 7 * semana_val + dia_val.orden - 1); // Fecha de la carrera

                if (!dia_val.carrera || fecha_val >= hoy_val)
                {
                    continue;
                }

                const tipo_val = dia_val.carrera === 'tirada_larga' && semana_val === 8 ? 'competencia' : dia_val.carrera; // Tipo real
                const distancia_val = distancia_carrera(tipo_val, semana_val, azar_val); // km
                const ajuste_val = { rodaje: 1, series: 0.9, tempo: 0.93, tirada_larga: 1.08, competencia: 0.9, libre: 1 }[tipo_val]; // Ritmo relativo al rodaje
                const ritmo_carrera = ritmo_val * ajuste_val * (1 - 0.005 * semana_val); // seg/km con mejora semanal

                agregar('carreras', { atleta_id: atleta_val.id, fecha: clave(fecha_val), tipo: tipo_val, titulo: tipo_val === 'competencia' ? 'Carrera 10K' : `${dia_val.titulo} ${distancia_val} km`, distancia_km: distancia_val, duracion_seg: Math.round(distancia_val * ritmo_carrera), pulso_medio: entero(azar_val, tipo_val === 'rodaje' ? 135 : 150, tipo_val === 'rodaje' ? 150 : 172), calorias: Math.round(config_val.peso * distancia_val * 1.036), calorias_auto: true, sensaciones: entero(azar_val, 5, 9), notas: elegir(azar_val, notas_carrera), creado_en: a_las(fecha_val, hora_val, 50) });
            }
        }

        // Carreras programadas de las próximas 4 semanas
        for (let dia_futuro = 1; dia_futuro <= 28; dia_futuro++)
        {
            const fecha_val = mas_dias(hoy_val, dia_futuro); // Día por programar
            const dia_val = dias_val.find((dia_rutina) => dia_rutina.orden === (fecha_val.getDay() + 6) % 7 + 1 && dia_rutina.carrera); // Carrera de ese día

            if (dia_val?.carrera)
            {
                agregar('carreras_programadas', { atleta_id: atleta_val.id, fecha: clave(fecha_val), tipo: dia_val.carrera, titulo: dia_val.titulo, distancia_km: distancia_carrera(dia_val.carrera, semanas_historial, azar_val), notas: dia_val.detalle });
            }
        }

        // Metas de running: km por semana y por mes, carreras por semana y tiempo en 5 km
        const km_semana = { hipertrofia: 10, running: 30, hyrox: 20 }[config_val.disciplina]; // km por semana

        agregar('metas_running',
            { atleta_id: atleta_val.id, clase: 'km', periodo: 'semana', distancia_km: null, objetivo: km_semana },
            { atleta_id: atleta_val.id, clase: 'km', periodo: 'mes', distancia_km: null, objetivo: km_semana * 4 },
            { atleta_id: atleta_val.id, clase: 'carreras', periodo: 'semana', distancia_km: null, objetivo: dias_val.filter((dia_val) => dia_val.carrera).length },
            { atleta_id: atleta_val.id, clase: 'tiempo', periodo: null, distancia_km: 5, objetivo: Math.floor(ritmo_val * 5 * 0.97 / 15) * 15 }
        );

        // Simulacros HYROX: 4 en los atletas de hyrox, los domingos de las semanas 2, 5, 8 y 11
        if (config_val.disciplina === 'hyrox')
        {
            const base_estaciones = [270, 200, 260, 330, 280, 120, 300, 360]; // Segundos por estación en nivel intermedio
            const factor_nivel = { principiante: 1.25, intermedio: 1, avanzado: 0.85 }[config_val.nivel]; // Más lento o más rápido

            for (let k_val = 0; k_val < 4; k_val++)
            {
                const simulacro_id = randomUUID(); // Id del simulacro
                const mejora_val = 1 - 0.02 * k_val; // Cada simulacro sale un poco mejor

                agregar('simulacros', { id: simulacro_id, atleta_id: atleta_val.id, fecha: clave(mas_dias(inicio_val, 7 * (2 + k_val * 3) + 6)), categoria: config_val.nivel === 'avanzado' ? 'pro' : 'open', notas: notas_simulacro[k_val] });

                // 8 tramos de carrera, 8 estaciones y 8 roxzones
                for (let orden_val = 1; orden_val <= 8; orden_val++)
                {
                    agregar('simulacros_tramos',
                        { simulacro_id: simulacro_id, atleta_id: atleta_val.id, tipo_tramo: 'carrera', orden: orden_val, estacion_id: null, tiempo_seg: Math.round(ritmo_val * 1.05 * mejora_val + entero(azar_val, 0, 25)) },
                        { simulacro_id: simulacro_id, atleta_id: atleta_val.id, tipo_tramo: 'estacion', orden: orden_val, estacion_id: catalogo_val.estaciones.get(orden_val) as string, tiempo_seg: Math.round(base_estaciones[orden_val - 1] * factor_nivel * mejora_val + entero(azar_val, 0, 20)) },
                        { simulacro_id: simulacro_id, atleta_id: atleta_val.id, tipo_tramo: 'roxzone', orden: orden_val, estacion_id: null, tiempo_seg: entero(azar_val, 35, 70) }
                    );
                }
            }
        }

        // Fotos de avance: 4 ángulos en las semanas 0, 4 y 8, y ayer
        const fotos_val: string[] = []; // Ids, para los avisos del coach

        for (const fecha_val of [inicio_val, mas_dias(inicio_val, 28), mas_dias(inicio_val, 56), mas_dias(hoy_val, -1)])
        {
            for (const angulo_val of ['frontal', 'perfil_izquierdo', 'perfil_derecho', 'espalda'] as const)
            {
                const foto_id = randomUUID(); // Id de la foto
                const foto_ruta = `${atleta_val.id}/${foto_id}.png`; // Archivo en Storage

                fotos_val.push(foto_id);
                datos_val.archivos.push({ bucket: 'fotos_progreso', ruta: foto_ruta });
                agregar('fotos_progreso', { id: foto_id, atleta_id: atleta_val.id, fecha: clave(fecha_val), angulo: angulo_val, foto_ruta: foto_ruta, nota: elegir(azar_val, notas_foto) });
            }
        }

        // Vínculo activo con su coach desde antes del historial
        const vinculo_id = randomUUID(); // Id del vínculo

        agregar('vinculos', { id: vinculo_id, atleta_id: atleta_val.id, coach_id: coach_val.id, iniciado_por: indice_val % 2 === 0 ? atleta_val.id : coach_val.id, estado: 'activa', aceptado_en: a_las(mas_dias(inicio_val, -1), 10), finalizado_en: null, creado_en: a_las(mas_dias(inicio_val, -2), 18) });

        // Revisiones de video: el primer ejercicio de una sesión de las semanas 2, 5, 8 y 11 (3 o 4)
        for (let k_val = 0; k_val < (indice_val % 2 === 0 ? 4 : 3); k_val++)
        {
            const sesion_val = sesiones_val.find((sesion_hecha) => sesion_hecha.fecha >= clave(mas_dias(inicio_val, 7 * (2 + k_val * 3)))) ?? sesiones_val[0]; // Sesión del video
            const ejercicio_val = sesion_val.ejercicios[0]; // Ejercicio grabado
            const ultima_serie = ejercicio_val.series[ejercicio_val.series.length - 1]; // Serie del video
            const revision_id = randomUUID(); // Id de la revisión
            const video_ruta = `${atleta_val.id}/${revision_id}.mp4`; // Video en Storage
            const fecha_sesion = new Date(sesion_val.fecha + 'T00:00:00'); // Día de la sesión
            const revisada_en = a_las(mas_dias(fecha_sesion, 1), 10, 15); // Al día siguiente

            datos_val.archivos.push({ bucket: 'videos_tecnica', ruta: video_ruta });
            agregar('revisiones', { id: revision_id, atleta_id: atleta_val.id, coach_id: coach_val.id, ejercicio_id: ejercicio_val.ejercicio_id, sesion_id: sesion_val.id, video_ruta: video_ruta, peso_kg: ultima_serie.peso, reps: ultima_serie.reps, nota: elegir(azar_val, notas_revision), estado: 'revisada', calificacion: entero(azar_val, 3, 5), retroalimentacion: elegir(azar_val, retroalimentaciones), revisada_en: revisada_en, vista_por_atleta: true, creado_en: a_las(fecha_sesion, hora_val + 2) });

            // Comentarios del coach anclados a un segundo del video
            for (let c_val = 0; c_val < entero(azar_val, 2, 3); c_val++)
            {
                agregar('revisiones_comentarios', { revision_id: revision_id, autor_id: coach_val.id, segundo: 2 + c_val * 6 + entero(azar_val, 0, 3), texto: elegir(azar_val, comentarios_video), creado_en: revisada_en });
            }
        }

        // Mensajes entre atleta y coach repartidos en las 12 semanas, todos leídos
        const total_mensajes = entero(azar_val, 10, 20); // 10 a 20 por vínculo

        for (let m_val = 0; m_val < total_mensajes; m_val++)
        {
            const enviado_val = new Date(inicio_val.getTime() + (m_val * 80 / total_mensajes) * 86400000 + entero(azar_val, 8, 21) * 3600000); // Hora del mensaje
            const de_atleta = m_val % 2 === 0; // Alternan, empieza el atleta

            agregar('mensajes', { vinculo_id: vinculo_id, autor_id: de_atleta ? atleta_val.id : coach_val.id, texto: elegir(azar_val, de_atleta ? mensajes_atleta : mensajes_coach), leido_en: new Date(enviado_val.getTime() + entero(azar_val, 5, 240) * 60000).toISOString(), creado_en: enviado_val.toISOString() });
        }

        // Avisos que el coach ya vio: las fotos de su atleta y una alerta de inactividad (mismo formato que la app)
        agregar('avisos_vistos', ...fotos_val.map((foto_id) => ({ coach_id: coach_val.id, clave_evento: `f:${atleta_val.correo}:${foto_id}` })), { coach_id: coach_val.id, clave_evento: `i:${atleta_val.correo}:${clave(mas_dias(hoy_val, -7))}` });
    });

    // Orden de inserción según las dependencias
    const orden_val: Tabla[] = ['perfiles_disciplinas', 'registros_peso', 'ejercicios', 'rutinas', 'rutinas_dias', 'rutinas_ejercicios', 'escaneos', 'sesiones', 'sesiones_ejercicios', 'series', 'carreras', 'carreras_programadas', 'metas_running', 'simulacros', 'simulacros_tramos', 'fotos_progreso', 'vinculos', 'revisiones', 'revisiones_comentarios', 'mensajes', 'avisos_vistos'];

    datos_val.pasos = orden_val.map((tabla_val) => ({ tabla: tabla_val, filas: (t[tabla_val] ?? []) as Fila[] }));

    return datos_val;
}

// Columnas de cada tabla según los tipos generados (src/tipos/supabase.ts)
function leer_columnas()
{
    const texto_val = readFileSync('src/tipos/supabase.ts', 'utf8'); // Tipos generados
    const tablas_val = texto_val.slice(texto_val.indexOf('    Tables: {'), texto_val.indexOf('    Views: {')); // Solo la sección de tablas
    const columnas_val = new Map<string, string[]>(); // Tabla → columnas

    // Bloque Row de cada tabla
    for (const coincidencia_val of tablas_val.matchAll(/\n {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/g))
    {
        columnas_val.set(coincidencia_val[1], [...coincidencia_val[2].matchAll(/^ {10}(\w+):/gm)].map((columna_val) => columna_val[1]));
    }

    return columnas_val;
}

// Revisa restricciones de la base de datos y que no falte ninguna columna antes de tocar Supabase
function revisar_datos(pasos_val: Paso[], datos_val: Datos)
{
    const columnas_val = leer_columnas(); // Columnas reales de cada tabla
    const todos_val: Paso[] = [...pasos_val, { tabla: 'perfiles', filas: datos_val.perfiles }, { tabla: 'perfiles_coach', filas: datos_val.perfiles_coach }, { tabla: 'perfiles_atleta', filas: datos_val.perfiles_atleta }]; // Inserts y updates
    const filas_de = (tabla_val: Tabla) => todos_val.filter((paso_val) => paso_val.tabla === tabla_val).flatMap((paso_val) => paso_val.filas); // Todas las filas de una tabla

    // Columnas: todas presentes, ninguna generada, nulls solo en las excepciones
    for (const { tabla, filas } of todos_val)
    {
        const esperadas_val = (columnas_val.get(tabla) ?? []).filter((columna_val) => !columnas_automaticas.has(columna_val)); // Columnas que la semilla debe llenar

        revisar(columnas_val.has(tabla), `la tabla ${tabla} no está en los tipos generados`);

        for (const fila_val of filas)
        {
            for (const columna_val of esperadas_val)
            {
                revisar(columna_val in fila_val, `falta ${tabla}.${columna_val}`);
                revisar(fila_val[columna_val] !== null || `${tabla}.${columna_val}` in excepciones_null, `${tabla}.${columna_val} en null sin excepción`);
            }

            revisar(!Object.keys(fila_val).some((columna_val) => columnas_generadas.has(columna_val)), `${tabla} trae una columna generada`);
        }
    }

    // Vínculos 1 a 1
    const vinculos_val = filas_de('vinculos'); // Vínculos activos

    revisar(vinculos_val.length === 10, 'deben ser 10 vínculos');
    revisar(new Set(vinculos_val.map((fila_val) => fila_val.atleta_id)).size === 10 && new Set(vinculos_val.map((fila_val) => fila_val.coach_id)).size === 10, 'cada atleta y cada coach aparece una sola vez');
    revisar(vinculos_val.every((fila_val) => fila_val.iniciado_por === fila_val.atleta_id || fila_val.iniciado_por === fila_val.coach_id), 'iniciado_por es el atleta o el coach');

    // Únicos y CHECK
    const unico = (tabla_val: Tabla, llave_val: (fila_val: Fila) => string) => new Set(filas_de(tabla_val).map(llave_val)).size === filas_de(tabla_val).length; // ¿Sin repetidos?

    revisar(unico('registros_peso', (fila_val) => `${fila_val.atleta_id}|${fila_val.fecha}`), 'registros_peso único por (atleta, fecha)');
    revisar(unico('simulacros_tramos', (fila_val) => `${fila_val.simulacro_id}|${fila_val.tipo_tramo}|${fila_val.orden}`), 'tramo único por (simulacro, tipo, orden)');
    revisar(unico('revisiones', (fila_val) => String(fila_val.video_ruta)), 'video_ruta único');
    revisar(unico('ejercicios', (fila_val) => `${fila_val.propietario_id}|${fila_val.nombre}`), 'ejercicio único por (dueño, nombre)');
    revisar(unico('avisos_vistos', (fila_val) => `${fila_val.coach_id}|${fila_val.clave_evento}`), 'aviso único por (coach, clave)');
    revisar(filas_de('perfiles_disciplinas').filter((fila_val) => fila_val.es_principal).length === 10, 'una disciplina principal por atleta');
    revisar(filas_de('series').every((fila_val) => !fila_val.completada || (fila_val.reps !== null && fila_val.peso_kg !== null)), 'serie completada con reps y peso');
    revisar(filas_de('metas_running').every((fila_val) => (fila_val.clase === 'tiempo') === (fila_val.distancia_km !== null && fila_val.periodo === null)), 'CHECK de metas_running');
    revisar(filas_de('simulacros_tramos').every((fila_val) => (fila_val.tipo_tramo === 'estacion') === (fila_val.estacion_id !== null)), 'CHECK de simulacros_tramos');
    revisar(filas_de('rutinas_ejercicios').every((fila_val) => Number(fila_val.reps_objetivo_max) >= Number(fila_val.reps_objetivo)), 'reps_objetivo_max >= reps_objetivo');
    revisar(filas_de('sesiones').every((fila_val) => [fila_val.rpe, fila_val.sensaciones, fila_val.pump, fila_val.molestia].every((valor_val) => Number(valor_val) >= 1 && Number(valor_val) <= 10)), 'escalas de la sesión entre 1 y 10');

    // Volúmenes que pide la semilla
    const por_atleta = (tabla_val: Tabla) => new Map([...Map.groupBy(filas_de(tabla_val), (fila_val) => String(fila_val.atleta_id))].map(([id_val, filas_val]) => [id_val, filas_val.length])); // Filas por atleta
    const carreras_val = por_atleta('carreras'); // Carreras por atleta

    datos_val.perfiles_atleta.forEach((atleta_val, indice_val) =>
    {
        const total_val = carreras_val.get(atleta_val.id) ?? 0; // Carreras de este atleta

        revisar(config_atletas[indice_val].disciplina === 'hipertrofia' || (total_val >= 20 && total_val <= 40), `carreras del atleta ${indice_val + 1}: ${total_val}`);
    });
    revisar([...Map.groupBy(filas_de('mensajes'), (fila_val) => String(fila_val.vinculo_id)).values()].every((filas_val) => filas_val.length >= 10 && filas_val.length <= 20), '10 a 20 mensajes por vínculo');
}

// Sube una lista de archivos de muestra a Storage
async function subir_archivos(cliente_val: Cliente, archivos_val: Archivo[])
{
    const imagen_val = readFileSync(imagen_muestra); // Bytes de la imagen
    const video_val = readFileSync(video_muestra); // Bytes del video

    // De 10 en 10 para no saturar la API
    for (let inicio_val = 0; inicio_val < archivos_val.length; inicio_val += 10)
    {
        await Promise.all(archivos_val.slice(inicio_val, inicio_val + 10).map(async (archivo_val) =>
        {
            const es_video = archivo_val.bucket === 'videos_tecnica'; // Tipo de archivo
            const { error: error_val } = await cliente_val.storage.from(archivo_val.bucket).upload(archivo_val.ruta, es_video ? video_val : imagen_val, { contentType: es_video ? 'video/mp4' : 'image/png', upsert: true });

            if (error_val)
            {
                throw new Error(`Storage ${archivo_val.bucket}/${archivo_val.ruta}: ${error_val.message}`);
            }
        }));
    }
}

// Inserta las filas de un paso en lotes
async function insertar(cliente_val: Cliente, paso_val: Paso)
{
    for (let inicio_val = 0; inicio_val < paso_val.filas.length; inicio_val += tam_lote)
    {
        const { error: error_val } = await cliente_val.from(paso_val.tabla).insert(paso_val.filas.slice(inicio_val, inicio_val + tam_lote) as never);

        if (error_val)
        {
            throw new Error(`Insert en ${paso_val.tabla}: ${error_val.message}`);
        }
    }
}

// Actualiza las filas que crearon los triggers (perfiles y subtipos)
async function actualizar(cliente_val: Cliente, tabla_val: 'perfiles' | 'perfiles_coach' | 'perfiles_atleta', filas_val: Fila[])
{
    for (const { id, ...cambios_val } of filas_val)
    {
        const { error: error_val } = await cliente_val.from(tabla_val).update(cambios_val as never).eq('id', String(id));

        if (error_val)
        {
            throw new Error(`Update en ${tabla_val}: ${error_val.message}`);
        }
    }
}

// Borra los usuarios @example.com y sus archivos; la cascada de la base de datos se lleva sus filas
async function limpiar(cliente_val: Cliente)
{
    const semilla_val: Usuario[] = []; // Usuarios de una corrida anterior

    // Recorre todas las páginas de usuarios
    for (let pagina_val = 1; ; pagina_val++)
    {
        const { data: datos_val, error: error_val } = await cliente_val.auth.admin.listUsers({ page: pagina_val, perPage: 1000 });

        if (error_val)
        {
            throw new Error('Listar usuarios: ' + error_val.message);
        }

        semilla_val.push(...datos_val.users.filter((usuario_val) => usuario_val.email?.endsWith(dominio_semilla)).map((usuario_val) => ({ id: usuario_val.id, correo: usuario_val.email ?? '' })));

        if (datos_val.users.length < 1000)
        {
            break;
        }
    }

    // Archivos y cuenta de cada usuario
    for (const usuario_val of semilla_val)
    {
        for (const bucket_val of buckets)
        {
            const { data: archivos_val } = await cliente_val.storage.from(bucket_val).list(usuario_val.id, { limit: 1000 });

            if (archivos_val && archivos_val.length > 0)
            {
                await cliente_val.storage.from(bucket_val).remove(archivos_val.map((archivo_val) => `${usuario_val.id}/${archivo_val.name}`));
            }
        }

        const { error: error_val } = await cliente_val.auth.admin.deleteUser(usuario_val.id);

        if (error_val)
        {
            throw new Error(`Borrar ${usuario_val.correo}: ${error_val.message}`);
        }
    }

    return semilla_val.length;
}

// Usa los catálogos que ya existan y deja para insertar solo lo que falta
async function preparar_catalogo(cliente_val: Cliente, local_val: Catalogo)
{
    const [ejercicios_val, maquinas_val, estaciones_val, plantillas_val] = await Promise.all([
        cliente_val.from('ejercicios').select('id, nombre').is('propietario_id', null),
        cliente_val.from('maquinas').select('id, nombre'),
        cliente_val.from('estaciones_hyrox').select('id, numero'),
        cliente_val.from('rutinas').select('id, nombre, disciplina').is('propietario_id', null),
    ]); // Lo que ya está en la base de datos
    const error_val = ejercicios_val.error ?? maquinas_val.error ?? estaciones_val.error ?? plantillas_val.error; // Primer error

    if (error_val)
    {
        throw new Error('Leer catálogos: ' + error_val.message);
    }

    const existentes_ejercicio = new Map((ejercicios_val.data ?? []).map((fila_val) => [fila_val.nombre, fila_val.id])); // Nombre → id
    const existentes_maquina = new Map((maquinas_val.data ?? []).map((fila_val) => [fila_val.nombre, fila_val.id])); // Nombre → id
    const existentes_estacion = new Map((estaciones_val.data ?? []).map((fila_val) => [fila_val.numero, fila_val.id])); // Número → id
    const existentes_plantilla = new Map((plantillas_val.data ?? []).map((fila_val) => [fila_val.nombre, fila_val.id])); // Nombre → id
    const plantillas_nuevas = new Set<unknown>(); // Ids de plantillas que sí se insertan
    const maquinas_nuevas = new Set<unknown>(); // Ids de máquinas que sí se insertan
    const id_final = new Map<unknown, string>(); // Id local de un ejercicio → id que ya existe en la base de datos

    // Reemplaza ids locales por los existentes
    for (const [nombre_val, id_val] of existentes_ejercicio)
    {
        if (local_val.ejercicios.has(nombre_val))
        {
            id_final.set(local_val.ejercicios.get(nombre_val), id_val);
            local_val.ejercicios.set(nombre_val, id_val);
        }
    }

    for (const [numero_val, id_val] of existentes_estacion)
    {
        local_val.estaciones.set(numero_val, id_val);
    }

    // Ajusta cada paso del catálogo: quita lo que existe y apunta a sus ids
    for (const paso_val of local_val.pasos)
    {
        if (paso_val.tabla === 'estaciones_hyrox')
        {
            paso_val.filas = paso_val.filas.filter((fila_val) => !existentes_estacion.has(Number(fila_val.numero)));
        }
        else if (paso_val.tabla === 'ejercicios')
        {
            paso_val.filas = paso_val.filas.filter((fila_val) => !existentes_ejercicio.has(String(fila_val.nombre)));
        }
        else if (paso_val.tabla === 'maquinas')
        {
            paso_val.filas = paso_val.filas.filter((fila_val) => !existentes_maquina.has(String(fila_val.nombre)));
            paso_val.filas.forEach((fila_val) => maquinas_nuevas.add(fila_val.id));
        }
        else if (paso_val.tabla === 'maquinas_ejercicios')
        {
            paso_val.filas = paso_val.filas.filter((fila_val) => maquinas_nuevas.has(fila_val.maquina_id));
        }
        else if (paso_val.tabla === 'rutinas')
        {
            paso_val.filas = paso_val.filas.filter((fila_val) => !existentes_plantilla.has(String(fila_val.nombre)));
            paso_val.filas.forEach((fila_val) => plantillas_nuevas.add(fila_val.id));
        }
    }

    // Plantillas existentes: sus días y ejercicios no se insertan
    const dias_paso = local_val.pasos.find((paso_val) => paso_val.tabla === 'rutinas_dias') as Paso; // Días de plantillas
    const ejercicios_paso = local_val.pasos.find((paso_val) => paso_val.tabla === 'rutinas_ejercicios') as Paso; // Ejercicios de plantillas

    dias_paso.filas = dias_paso.filas.filter((fila_val) => plantillas_nuevas.has(fila_val.rutina_id));
    const dias_nuevos = new Set(dias_paso.filas.map((fila_val) => fila_val.id)); // Días que sí se insertan
    ejercicios_paso.filas = ejercicios_paso.filas.filter((fila_val) => dias_nuevos.has(fila_val.dia_id));

    // Los ejercicios de máquinas y plantillas nuevas apuntan al ejercicio que ya existía
    for (const paso_val of [local_val.pasos.find((paso_catalogo) => paso_catalogo.tabla === 'maquinas_ejercicios') as Paso, ejercicios_paso])
    {
        paso_val.filas = paso_val.filas.map((fila_val) => ({ ...fila_val, ejercicio_id: id_final.get(fila_val.ejercicio_id) ?? fila_val.ejercicio_id }));
    }

    for (const [disciplina_val] of local_val.plantillas)
    {
        const existente_val = existentes_plantilla.get(`Plantilla ${disciplina_val}`); // Plantilla ya guardada

        if (existente_val)
        {
            local_val.plantillas.set(disciplina_val, existente_val);
        }
    }

    for (const [nombre_val, id_val] of existentes_maquina)
    {
        local_val.maquinas.set(nombre_val, id_val);
    }
}

// Crea los 20 usuarios en Auth; los triggers crean perfiles y su subtipo con el rol
async function crear_usuarios(cliente_val: Cliente, contrasena_val: string)
{
    const atletas_val: Usuario[] = []; // Atletas creados
    const coaches_val: Usuario[] = []; // Coaches creados

    // Coaches y atletas numerados del 01 al 10
    for (let indice_val = 0; indice_val < 10; indice_val++)
    {
        const numero_val = String(indice_val + 1).padStart(2, '0'); // 01 … 10

        for (const [rol_val, nombre_val, lista_val] of [['coach', config_coaches[indice_val].nombre, coaches_val], ['atleta', config_atletas[indice_val].nombre, atletas_val]] as const)
        {
            const correo_val = `${rol_val}${numero_val}${dominio_semilla}`; // coach01@example.com
            const { data: datos_val, error: error_val } = await cliente_val.auth.admin.createUser({ email: correo_val, password: contrasena_val, email_confirm: true, user_metadata: { nombre: nombre_val, rol: rol_val, rutina: 'plantilla' } });

            if (error_val)
            {
                throw new Error(`Crear ${correo_val}: ${error_val.message}`);
            }

            lista_val.push({ id: datos_val.user.id, correo: correo_val });
        }
    }

    return { atletas_val, coaches_val };
}

// Conteo de filas por tabla para el resumen
function resumen(pasos_val: Paso[], datos_val: Datos)
{
    const conteo_val: Record<string, number> = {}; // Tabla → filas

    for (const paso_val of pasos_val)
    {
        conteo_val[paso_val.tabla] = (conteo_val[paso_val.tabla] ?? 0) + paso_val.filas.length;
    }

    conteo_val['archivos en Storage'] = datos_val.archivos.length;

    return conteo_val;
}

// COMPONENTE PRINCIPAL
async function principal()
{
    const simular_val = process.argv.includes('--simular'); // Solo genera y revisa
    const hoy_val = new Date(new Date().setHours(0, 0, 0, 0)); // Hoy a medianoche
    const catalogo_val = crear_catalogo_local(); // Catálogo en memoria

    // Modo simulación: usuarios con ids falsos, sin conexión
    if (simular_val)
    {
        const falsos_val = (rol_val: string) => Array.from({ length: 10 }, (_, indice_val) => ({ id: randomUUID(), correo: `${rol_val}${String(indice_val + 1).padStart(2, '0')}${dominio_semilla}` })); // 10 usuarios
        const datos_val = generar_datos(falsos_val('atleta'), falsos_val('coach'), catalogo_val, hoy_val); // Historial
        const pasos_val = [...catalogo_val.pasos, ...datos_val.pasos]; // Todo lo que se insertaría

        revisar_datos(pasos_val, datos_val);
        console.table(resumen(pasos_val, datos_val));
        console.log('Simulación correcta: no se conectó a Supabase.');

        return;
    }

    const url_val = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''; // Proyecto
    const clave_val = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''; // Clave de servicio (nunca se imprime)
    const contrasena_val = process.env.SEMILLA_CONTRASENA ?? ''; // Contraseña común de los usuarios de prueba

    // Solo en el proyecto dev y con las variables completas
    revisar(url_val.includes(ref_dev), `NEXT_PUBLIC_SUPABASE_URL no es el proyecto dev (${ref_dev})`);
    revisar(clave_val.length > 0, 'falta SUPABASE_SERVICE_ROLE_KEY en .env.local');
    revisar(validar_contrasena(contrasena_val) === null, 'SEMILLA_CONTRASENA falta o no cumple: 8+ caracteres, minúscula, mayúscula y número');

    const cliente_val: Cliente = createClient<Database>(url_val, clave_val, { auth: { persistSession: false, autoRefreshToken: false } }); // Cliente con la clave de servicio

    console.log(`1/6 Borrados ${await limpiar(cliente_val)} usuarios ${dominio_semilla} de una corrida anterior.`);
    await preparar_catalogo(cliente_val, catalogo_val);

    const { atletas_val, coaches_val } = await crear_usuarios(cliente_val, contrasena_val); // 20 cuentas
    console.log('2/6 Creados 10 atletas y 10 coaches.');

    const datos_val = generar_datos(atletas_val, coaches_val, catalogo_val, hoy_val); // Historial
    const pasos_val = [...catalogo_val.pasos, ...datos_val.pasos]; // Inserts en orden

    revisar_datos(pasos_val, datos_val);
    await subir_archivos(cliente_val, datos_val.archivos);
    console.log(`3/6 Subidos ${datos_val.archivos.length} archivos de muestra.`);

    for (const paso_val of pasos_val)
    {
        await insertar(cliente_val, paso_val);
    }

    console.log('4/6 Filas insertadas.');
    await actualizar(cliente_val, 'perfiles', datos_val.perfiles);
    await actualizar(cliente_val, 'perfiles_coach', datos_val.perfiles_coach);
    await actualizar(cliente_val, 'perfiles_atleta', datos_val.perfiles_atleta);
    console.log('5/6 Perfiles completos.');
    console.table(resumen(pasos_val, datos_val));
    console.log('6/6 Semilla terminada. Usuarios: atleta01…10@example.com y coach01…10@example.com con SEMILLA_CONTRASENA.');
}

principal().catch((error_val: unknown) =>
{
    console.error(error_val instanceof Error ? error_val.message : error_val);
    process.exitCode = 1;
});
