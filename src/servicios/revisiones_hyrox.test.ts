// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { cargar_ejercicio_id_bd, insertar_revision_bd, revision_desde_bd, subir_video_bd } from '@/servicios/revisiones_repositorio'; // Persistencia simulada
import { vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Vínculo activo simulado
import { enviar_video } from './revisiones'; // Servicio a probar
import type { FilaRevisionBd } from '@/servicios/revisiones_repositorio'; // Fila de Supabase
import type { DatosAtleta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El envío solo habla con los repositorios; revision_desde_bd se usa la real
vi.mock('@/servicios/revisiones_repositorio', async (original_val) => ({
    ...(await original_val<typeof import('@/servicios/revisiones_repositorio')>()),
    cargar_ejercicio_id_bd: vi.fn(),
    subir_video_bd: vi.fn(),
    insertar_revision_bd: vi.fn(),
    borrar_video_bd: vi.fn(),
}));
vi.mock('@/servicios/mensajes_repositorio', () => ({ vinculo_activo_bd: vi.fn() }));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const uuid_coach = '99999999-9999-4999-8999-999999999999'; // Coach vinculado
const uuid_ejercicio = '88888888-8888-4888-8888-888888888888'; // Estación en el catálogo

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta HYROX con cuenta de Supabase
function atleta_prueba(): UsuarioAtleta
{
    return { id: uuid_atleta, nombre: 'Atleta', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'HYROX', nivel: 'Intermedio', objetivo: 'Resistencia', rutina: 'plantilla', peso: 70, estatura: 175, datos: datos_vacios() };
}

// Fila de Supabase de una revisión de fuerza con el ejercicio indicado
function fila_prueba(nombre_val: string, datos_val: Partial<FilaRevisionBd> = {}): FilaRevisionBd
{
    return { id: 'r1', atleta_id: uuid_atleta, coach_id: uuid_coach, ejercicio_id: uuid_ejercicio, carrera_id: null, escenario: 'fuerza', sesion_id: null, video_ruta: `${uuid_atleta}/r1.mp4`, peso_kg: '152', reps: null, nota: null, estado: 'pendiente', calificacion: null, retroalimentacion: null, revisada_en: null, vista_por_atleta: false, creado_en: '2026-11-16T10:00:00Z', ejercicios: { nombre: nombre_val }, carreras: null, revisiones_comentarios: [], ...datos_val };
}

// COMPONENTE PRINCIPAL
describe('servicios/revisiones · HYROX', () =>
{
    beforeEach(() =>
    {
        vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:prueba', revokeObjectURL: () => undefined });
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(vinculo_activo_bd).mockResolvedValue({ id: 'v1', coach_id: uuid_coach });
        vi.mocked(cargar_ejercicio_id_bd).mockResolvedValue(uuid_ejercicio);
        vi.mocked(subir_video_bd).mockResolvedValue(`${uuid_atleta}/video.mp4`);
        vi.mocked(insertar_revision_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        vi.clearAllMocks();
        vi.unstubAllGlobals();
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
    });

    it('reconoce como HYROX un video de una estación y deja igual los de fuerza', () =>
    {
        expect(revision_desde_bd(fila_prueba('Sled push'))).toMatchObject({ escenario: 'HYROX', ejercicio: 'Sled push', peso: 152 });
        expect(revision_desde_bd(fila_prueba('Sentadilla trasera')).escenario).toBe('Fuerza');
        expect(revision_desde_bd(fila_prueba('Wall balls', { escenario: 'running', ejercicio_id: null, ejercicios: null, carreras: { titulo: 'Rodaje', fecha: '2026-11-16', tipo: 'rodaje' } })).escenario).toBe('Running');
    });

    it('envía el video de una estación como revisión de ese ejercicio, con su peso y sin repeticiones vacías', async () =>
    {
        const archivo_val = new File(['video'], 'sled.mp4', { type: 'video/mp4' }); // Video de prueba

        expect(await enviar_video(atleta_prueba(), archivo_val, { ejercicio: 'Sled push', peso: 152, reps: 0, nota: 'Cadera baja', escenario: 'HYROX' })).toBe(true);
        expect(cargar_ejercicio_id_bd).toHaveBeenCalledWith('Sled push');
        expect(insertar_revision_bd).toHaveBeenCalledWith(expect.objectContaining({ escenario: 'fuerza', ejercicio_id: uuid_ejercicio, coach_id: uuid_coach, peso_kg: 152, reps: null, nota: 'Cadera baja' }));
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.videos[0]).toMatchObject({ escenario: 'HYROX', ejercicio: 'Sled push', estado: 'Pendiente' });

        await enviar_video(atleta_prueba(), archivo_val, { ejercicio: 'SkiErg', peso: 0, reps: 0, nota: '', escenario: 'HYROX' }); // Estación sin peso

        expect(insertar_revision_bd).toHaveBeenLastCalledWith(expect.objectContaining({ peso_kg: null, reps: null, nota: null }));
    });
});
