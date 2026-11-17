// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { crear_simulacro_bd } from '@/servicios/hyrox_repositorio'; // Persistencia simulada
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Sesión simulada
import { guardar_simulacro } from './hyrox'; // Servicio a probar
import { es_uuid } from '@/lib/numeros'; // Forma de los ids
import type { DatosAtleta, Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El servicio solo habla con los repositorios; Supabase no se toca en las pruebas
vi.mock('@/servicios/hyrox_repositorio', () => ({ crear_simulacro_bd: vi.fn() }));
vi.mock('@/servicios/running_repositorio', () => ({ atleta_id_actual: vi.fn() }));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const datos_simulacro: Omit<Simulacro, 'id'> = {
    fecha: '2026-11-16',
    categoria: 'Pro',
    tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290],
    splits_carrera: [248, NaN, NaN, NaN, NaN, NaN, NaN, NaN],
    tiempos_roxzone: [],
    notas: '',
}; // Captura del modal: solo estaciones y el primer km

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta de prueba
function atleta_prueba(): UsuarioAtleta
{
    return { nombre: 'Atleta', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'HYROX', nivel: 'Intermedio', objetivo: 'Resistencia', rutina: 'plantilla', peso: 70, estatura: 175, datos: datos_vacios() };
}

// Simulacros guardados en el store
function simulacros_guardados()
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.simulacros;
}

// COMPONENTE PRINCIPAL
describe('servicios/hyrox', () =>
{
    beforeEach(() =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useInterfazHyrox.setState({ categoria: 'Open', comparacion: 'anterior' });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(atleta_id_actual).mockResolvedValue(uuid_atleta);
        vi.mocked(crear_simulacro_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        vi.clearAllMocks();
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
    });

    it('guarda el simulacro completo en Supabase y en el store, y cambia a su categoría', async () =>
    {
        expect(await guardar_simulacro(datos_simulacro)).toBe(true);
        const [guardado_val] = simulacros_guardados(); // Simulacro en el store

        expect(es_uuid(guardado_val.id)).toBe(true);
        expect(guardado_val.splits_carrera).toEqual([248, 252, 252, 252, 252, 252, 252, 252]); // Km sin capturar con su valor por defecto
        expect(guardado_val.tiempos_roxzone).toEqual([32, 32, 32, 32, 32, 32, 32, 32]);
        expect(crear_simulacro_bd).toHaveBeenCalledWith(guardado_val);
        expect(useInterfazHyrox.getState().categoria).toBe('Pro');
        expect(useNotificacion.getState().tipo).toBe('ok');
    });

    it('no toca el store si Supabase rechaza la escritura', async () =>
    {
        vi.mocked(crear_simulacro_bd).mockResolvedValue(false); // Error de escritura

        expect(await guardar_simulacro(datos_simulacro)).toBe(false);
        expect(simulacros_guardados()).toEqual([]);
        expect(useInterfazHyrox.getState().categoria).toBe('Open');
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no guarda sin sesión de Supabase', async () =>
    {
        vi.mocked(atleta_id_actual).mockResolvedValue(null); // Sin sesión

        expect(await guardar_simulacro(datos_simulacro)).toBe(false);
        expect(crear_simulacro_bd).not.toHaveBeenCalled();
        expect(simulacros_guardados()).toEqual([]);
    });
});
