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

// Catálogo de splits de VIRTUS (Hipertrofia): días de entrenamiento y splits que los acomodan en la semana
export interface EjercicioDia
{
    nombre: string;
    series: number;
    reps: string; // Rango: "6–8"
    musculo: string; // Músculo principal
    descanso_seg: number; // Descanso entre series
    peso: number; // Peso base en kg (nivel Intermedio); 0 = lo captura el atleta
}

export interface DiaEntrenamiento
{
    nombre: string; // Único: identifica al día
    musculos: readonly string[];
    ejercicios: readonly EjercicioDia[];
}

export interface SplitVirtus
{
    id: string;
    nombre: string;
    descripcion: string;
    nivel: string;
    dias_semana: number;
    frecuencia: string;
    semana: readonly (string | null)[]; // Lunes a domingo: nombre del día de entrenamiento o null (descanso)
}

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
    id_bloque?: string; // Id del bloque HYROX rápido en Supabase
    id_sesion?: string; // Id de la sesión de fuerza en Supabase
    pendiente_nube?: boolean; // Guardada en el dispositivo, aún sin subir a Supabase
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

// Rama del simulacro: define los pesos oficiales junto con la categoría
export type RamaHyrox = 'Hombres' | 'Mujeres';

// Tiempo total objetivo de un simulacro, en segundos, por categoría (sin valor: el objetivo por defecto)
export type MetasHyrox = Partial<Record<CategoriaHyrox, number>>;

export interface Simulacro
{
    id: string;
    fecha: string;
    categoria: CategoriaHyrox;
    rama?: RamaHyrox; // Sin valor: Hombres (los simulacros anteriores a la rama)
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
    reps?: number; // Repeticiones de la serie del récord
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

// Tipo de split del plan personalizado
export type TipoSplit = 'Upper Body' | 'Lower Body' | 'Full Body' | 'Push' | 'Pull' | 'Legs' | 'Pecho' | 'Espalda' | 'Hombro' | 'Brazos' | 'Pierna';

// Split: rutina de un día con sus grupos musculares; puede haber varias variantes del mismo tipo (Upper A, Upper B)
export interface Rutina
{
    id: string;
    nombre: string;
    tipo?: TipoSplit;
    grupos?: string[];
    ejercicios: EjercicioRutina[];
}

// Plan semanal propio de lunes a domingo: id del split de cada día, o null si es descanso
export type PlanSemanalPropio = (string | null)[];

// Indicación del coach para un ejercicio, o para todo el entrenamiento si ejercicio es null
export interface NotaCoach
{
    id: string;
    fecha: string;
    coach: string;
    coach_id?: string; // Autor en Supabase
    creado?: string; // Momento exacto, para ordenar las del mismo día
    ejercicio: string | null;
    texto: string;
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
    ruta?: string; // Ruta del video en Supabase Storage
    escenario?: 'Fuerza' | 'Running' | 'HYROX'; // HYROX: video de una estación; en la base es un video de fuerza de ese ejercicio
    carrera_id?: string | null; // Carrera vinculada a un video de running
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
export type AnguloFoto = 'Frontal' | 'Perfil izquierdo' | 'Perfil derecho' | 'Espalda';

// Foto de avance: en la nube vive en Storage (ruta); las de ejemplo o las viejas de este navegador traen src
export interface FotoProgreso
{
    id: string;
    fecha: string;
    angulo: AnguloFoto;
    ruta?: string; // <atleta_id>/<id>.jpg en el bucket fotos_progreso
    src?: string; // Imagen de ejemplo o data URL antigua
    nota?: string;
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
    metas_hyrox?: MetasHyrox;
    records: RecordPersonal[];
    videos: VideoTecnica[];
    pesos: RegistroPeso[];
    fotos: FotoProgreso[];
    mensajes: Mensaje[];
    ultima_vez: Record<string, UltimaVez>;
    rutinas: Rutina[];
    plan_semanal?: PlanSemanalPropio;
    notas_coach?: NotaCoach[];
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
    id?: string; // Id de Supabase Auth; los atletas que carga el coach usan este id como correo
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
    cargado_coach?: boolean; // Copia del atleta vinculada al coach, cargada desde Supabase
    disciplina: Disciplina;
    nivel: Nivel;
    objetivo: Objetivo;
    rutina: ModoRutina;
    split?: string; // Split de la plantilla de VIRTUS (id de splits_virtus); sin valor = aún no elige (no hay predeterminado)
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
    codigo_vinculo?: string; // Código que comparte con sus atletas
    solicitudes_vinculo?: SolicitudVinculo[]; // Atletas que pidieron vincularse
}

// Solicitud de vínculo pendiente que ve el coach
export interface SolicitudVinculo
{
    id: string;
    atleta: UsuarioAtleta;
    iniciado_por: string;
    fecha: string;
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
    id_sesion?: string; // Sesión ya registrada que se está corrigiendo
    actualizado?: number; // Última edición (ms); decide qué copia gana entre dispositivos
    en_nube?: boolean; // Esta versión ya se subió a Supabase
}
