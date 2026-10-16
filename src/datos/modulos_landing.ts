// TIPOS
export type ClaveModulo = 'fuerza' | 'tecnica' | 'progreso' | 'escaner' | 'running' | 'hyrox';

// Video que lleva al módulo; fin opcional en segundos (se pausa ahí)
export interface MedioVideo
{
    tipo: 'video';
    nombre: string;
    fin?: number;
}

export interface MedioImagen
{
    tipo: 'imagen';
    src: string;
}

export interface ModuloLanding
{
    clave: ClaveModulo;
    nombre: string;
    datos: readonly (readonly [string, string])[];
    entrada: MedioVideo;
    fondo: MedioVideo | null;
}

// VARIABLES
// Imagen del portal del último módulo (lleva a HYROX)
export const imagen_terminal: MedioImagen = { tipo: 'imagen', src: '/assets/imagenes/hyrox_app.jpg' };

// Los seis módulos en orden. Fondo null: se usa el video de entrada pausado en su último cuadro (modo hold).
// fuerza tiene fondo en bucle (modo loop); el preloader es su entrada (MEDIA y states de legacy).
export const modulos_landing: readonly ModuloLanding[] = [
    {
        clave: 'fuerza',
        nombre: 'Fuerza',
        datos: [
            ['Rutinas:', 'Plantillas de VIRTUS (volumen, definición, Upper/Lower) o arma las tuyas.'],
            ['Después de entrenar:', 'Vacía tu sesión completa en un solo formulario.'],
            ['Precargado:', 'Cada ejercicio viene con tus valores de la última vez.'],
            ['Registro:', 'Pump, sensaciones y molestia articular en segundos.'],
        ],
        entrada: { tipo: 'video', nombre: 'precarga' },
        fondo: { tipo: 'video', nombre: 'fuerza_bucle' },
    },
    {
        clave: 'tecnica',
        nombre: 'Técnica',
        datos: [
            ['Sube tu serie:', 'Graba tu serie pesada y súbela desde tu computadora, con ejercicio, peso y repeticiones.'],
            ['Calificación:', 'Tu coach evalúa la técnica en una escala de 5.'],
            ['Marcas:', 'Correcciones concretas en el segundo exacto del video.'],
            ['A tu ritmo:', 'Recibes el feedback sin coincidir en horario; te avisamos en tu dashboard y por correo.'],
        ],
        entrada: { tipo: 'video', nombre: 'hacia_tecnica', fin: 3.5 },
        fondo: null,
    },
    {
        clave: 'progreso',
        nombre: 'Progreso',
        datos: [
            ['Tres ángulos:', 'Frente, espalda y lateral en cada registro.'],
            ['Guía en cámara:', 'La silueta te coloca siempre en el mismo encuadre.'],
            ['Por fecha:', 'Tu cambio ordenado semana a semana.'],
            ['Privado:', 'Solo tú las ves, salvo que las compartas con tu coach.'],
        ],
        entrada: { tipo: 'video', nombre: 'hacia_progreso' },
        fondo: null,
    },
    {
        clave: 'escaner',
        nombre: 'Escáner IA',
        datos: [
            ['Identifica:', 'Sube una foto de la máquina y VIRTUS te dice qué es.'],
            ['Músculos:', 'Qué grupos trabaja, marcados en la silueta.'],
            ['Cómo usarla:', 'Tres indicaciones de postura y recorrido.'],
            ['A tu rutina:', 'Agrégala a tu sesión con un clic.'],
        ],
        entrada: { tipo: 'video', nombre: 'hacia_escaner' },
        fondo: null,
    },
    {
        clave: 'running',
        nombre: 'Running',
        datos: [
            ['Distancia:', 'Kilómetros y tiempo por salida.'],
            ['Ritmo:', 'Minutos por kilómetro, vuelta a vuelta.'],
            ['Pulso:', 'Frecuencia cardíaca registrada en cada sesión.'],
            ['Historial:', 'Tus carreras junto a tus días de fuerza, en un solo calendario.'],
        ],
        entrada: { tipo: 'video', nombre: 'hacia_running' },
        fondo: null,
    },
    {
        clave: 'hyrox',
        nombre: 'HYROX',
        datos: [
            ['Estaciones:', 'Tiempo por estación y por kilómetro de carrera.'],
            ['Simulacros:', 'Registra carreras completas o WODs parciales.'],
            ['Comparativa:', 'Estación por estación contra tu último simulacro.'],
            ['Pulso:', 'Frecuencia cardíaca en cada bloque.'],
        ],
        entrada: { tipo: 'video', nombre: 'hacia_hyrox' },
        fondo: null,
    },
];

// Fondos únicos: un elemento por archivo y modo, para no descargar dos veces el mismo video (bgIds de legacy)
export function fondos_unicos()
{
    const fondos_val: { id: string; nombre: string; modo: 'loop' | 'hold'; fin?: number }[] = []; // Fondos sin repetir

    // Cada módulo usa su fondo o su entrada pausada
    for (const modulo_val of modulos_landing)
    {
        const medio_val = modulo_val.fondo ?? modulo_val.entrada; // Medio del fondo
        const modo_val = modulo_val.fondo ? 'loop' : 'hold'; // En bucle o congelado
        const clave_val = modo_val + ':' + medio_val.nombre; // Identidad del fondo

        if (!fondos_val.some((fondo_val) => fondo_val.id === clave_val))
        {
            fondos_val.push({ id: clave_val, nombre: medio_val.nombre, modo: modo_val, fin: medio_val.fin });
        }
    }

    return fondos_val;
}
