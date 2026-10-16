// TIPOS
// Perfil
export type Rol = 'atleta' | 'coach';
export type Disciplina = 'Hipertrofia' | 'Running' | 'HYROX';
export type Nivel = 'Principiante' | 'Intermedio' | 'Avanzado';
export type Objetivo = 'Volumen' | 'Definición' | 'Resistencia';
export type ModoRutina = 'plantilla' | 'propia';
export type Especialidad = 'Fuerza' | 'Running' | 'HYROX';

// Plan semanal: [tipo de día, título, detalle]
export type TipoDia = 'fuerza' | 'running' | 'hyrox' | 'descanso';
export type DiaPlan = readonly [TipoDia, string, string];

// Historial de sesiones
export type TipoSesion = 'Fuerza' | 'Running' | 'HYROX';

export interface SerieRegistrada
{
    peso_asignado: number;
    peso: number;
    reps: number;
}

export interface EjercicioRegistrado
{
    nombre: string;
    series_hechas: number;
    reps: number;
    peso: number;
    peso_asignado: number;
    reps_objetivo: string;
    series: SerieRegistrada[];
    nota?: string;
}

export interface SesionHistorial
{
    fecha: string;
    tipo: TipoSesion;
    titulo: string;
    duracion_min: number;
    sensaciones: number;
    volumen?: number;
    series?: number;
    km?: number;
    tiempo_seg?: number;
    pulso?: number;
    molestia?: number;
    pump?: number;
    rpe?: number | null;
    notas?: string;
    ejercicios?: EjercicioRegistrado[];
    id_carrera?: string;
}

// Running
export type TipoCarrera = 'Rodaje' | 'Series' | 'Tempo' | 'Tirada larga' | 'Competencia' | 'Libre';

export interface Carrera
{
    id: string;
    fecha: string;
    km: number;
    tiempo_seg: number;
    pulso: number;
    titulo: string;
    tipo: TipoCarrera;
    calorias: number;
    calorias_auto: boolean;
    notas: string;
    sensaciones: number;
}

export interface CarreraProgramada
{
    id: string;
    fecha: string;
    tipo: TipoCarrera;
    titulo: string;
    km: number | null;
    notas: string;
}

export type PeriodoMeta = 'semana' | 'mes';

export interface MetaCarrera
{
    id: string;
    clase: 'km' | 'carreras' | 'tiempo';
    periodo?: PeriodoMeta;
    distancia?: number;
    objetivo: number;
}

// HYROX
export type CategoriaHyrox = 'Open' | 'Pro' | 'Doubles' | 'Relay';

export interface Simulacro
{
    id: string;
    fecha: string;
    categoria: CategoriaHyrox;
    tiempos_estaciones: number[];
    splits_carrera: number[];
    tiempos_roxzone: number[];
    notas: string;
}

// Fuerza
export interface RecordPersonal
{
    nombre: string;
    valor: number;
    previo: number;
    fecha: string;
}

export interface UltimaVez
{
    series: number;
    reps: number;
    peso: number;
    fecha?: string;
}

export interface EjercicioRutina
{
    nombre: string;
    series: number;
    reps: number;
    reps_objetivo?: string;
    peso: number;
}

export interface Rutina
{
    id: string;
    nombre: string;
    ejercicios: EjercicioRutina[];
}

// Coaching
export type EstadoVideo = 'Pendiente' | 'Calificado';

export interface VideoTecnica
{
    id: string;
    fecha: string;
    ejercicio: string;
    peso: number;
    reps: number;
    nota?: string;
    estado: EstadoVideo;
    calificacion: number;
    comentarios: [string, string][];
    imagen: string | null;
    visto: boolean;
    coach?: string;
    archivo?: string;
    retroalimentacion?: string;
    revisado?: string;
}

export interface Mensaje
{
    id: string;
    fecha: string;
    de: string;
    texto: string;
    visto: boolean;
}

// Perfil y progreso
export type AnguloFoto = 'Frontal' | 'Lateral' | 'Espalda';

export interface FotoProgreso
{
    id: string;
    fecha: string;
    angulo: AnguloFoto;
    src: string;
}

export interface RegistroPeso
{
    fecha: string;
    kg: number;
}

export interface DatosAtleta
{
    historial: SesionHistorial[];
    carreras: Carrera[];
    simulacros: Simulacro[];
    records: RecordPersonal[];
    videos: VideoTecnica[];
    pesos: RegistroPeso[];
    fotos: FotoProgreso[];
    mensajes: Mensaje[];
    ultima_vez: Record<string, UltimaVez>;
    rutinas: Rutina[];
    plan_carreras: CarreraProgramada[];
    metas_carrera: MetaCarrera[];
}

export interface PreferenciasCoach
{
    videos: boolean;
    entrenos: boolean;
    alertas: boolean;
    fotos: boolean;
    inactividad: number;
}

interface UsuarioBase
{
    nombre: string;
    correo: string;
    hash: string | null;
    foto: string | null;
    creado: string;
}

export interface UsuarioAtleta extends UsuarioBase
{
    rol: 'atleta';
    demo?: boolean;
    disciplina: Disciplina;
    nivel: Nivel;
    objetivo: Objetivo;
    rutina: ModoRutina;
    peso: number;
    estatura: number;
    datos: DatosAtleta;
}

export interface UsuarioCoach extends UsuarioBase
{
    rol: 'coach';
    especialidad: Especialidad;
    preferencias?: Partial<PreferenciasCoach>;
    notificaciones_vistas?: string[];
}

export type Usuario = UsuarioAtleta | UsuarioCoach;

// Borrador de la sesión de fuerza en curso
export interface SerieBorrador
{
    peso_asignado: number;
    peso: number | '';
    reps: number | '';
}

export interface EjercicioBorrador
{
    nombre: string;
    reps_objetivo: string;
    peso_asignado: number;
    series: SerieBorrador[];
    pista: string;
    nota?: string;
}

export interface Borrador
{
    fecha: string;
    clave: string;
    titulo: string;
    duracion_min: number;
    ejercicios: EjercicioBorrador[];
    notas: string;
    rpe: number | null;
    guardado_en: string | null;
}
