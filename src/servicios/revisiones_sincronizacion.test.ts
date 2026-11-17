// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias y simulaciones
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { cargar_comunicacion_bd, vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Mensajes y vínculo simulados
import { cargar_revisiones_atleta_bd } from '@/servicios/revisiones_repositorio'; // Revisiones simuladas
import { sincronizar_revisiones } from './revisiones_sincronizacion'; // Servicio a probar
import type { DatosAtleta, Mensaje, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// La sincronización solo habla con los repositorios; Supabase no se toca en las pruebas
vi.mock('@/servicios/mensajes_repositorio', () => ({
    vinculo_activo_bd: vi.fn(),
    cargar_comunicacion_bd: vi.fn(),
}));

vi.mock('@/servicios/revisiones_repositorio', () => ({
    cargar_revisiones_atleta_bd: vi.fn(),
}));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const mensaje_local: Mensaje = { id: 'mmmmmmmm-mmmm-4mmm-8mmm-mmmmmmmmmmmm', fecha: '2026-10-01', de: 'Coach', texto: 'Ya guardado', visto: true }; // Mensaje que ya estaba en el navegador

// FUNCIONES
// Atleta de prueba con un mensaje ya cargado
function atleta_prueba(): UsuarioAtleta
{
    const datos_val: DatosAtleta = { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [mensaje_local], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] }; // Datos mínimos

    return { id: uuid_atleta, nombre: 'Ana', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Volumen', rutina: 'plantilla', peso: 70, estatura: 170, datos: datos_val };
}

// Mensajes guardados del atleta
function mensajes_guardados()
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.mensajes;
}

// COMPONENTE PRINCIPAL
describe('servicios/revisiones_sincronizacion', () =>
{
    beforeEach(() =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        vi.mocked(cargar_revisiones_atleta_bd).mockResolvedValue([]);
        vi.mocked(vinculo_activo_bd).mockResolvedValue({ id: 'v1', coach_id: 'c1' });
        vi.mocked(cargar_comunicacion_bd).mockResolvedValue({ mensajes: new Map(), notas: new Map() });
    });

    afterEach(() =>
    {
        vi.clearAllMocks();
    });

    it('trae los mensajes y notas del vínculo activo', async () =>
    {
        const mensaje_nube: Mensaje = { id: 'nnnnnnnn-nnnn-4nnn-8nnn-nnnnnnnnnnnn', fecha: '2026-10-05', de: 'Coach', texto: 'Nuevo', visto: false }; // Mensaje en Supabase
        vi.mocked(cargar_comunicacion_bd).mockResolvedValue({ mensajes: new Map([[uuid_atleta, [mensaje_nube]]]), notas: new Map() });

        expect(await sincronizar_revisiones()).toBe(true);
        expect(cargar_comunicacion_bd).toHaveBeenCalledWith([{ id: 'v1', atleta_id: uuid_atleta }]);
        expect(mensajes_guardados()).toEqual([mensaje_nube]);
    });

    it('sin coach activo deja la bandeja vacía', async () =>
    {
        vi.mocked(vinculo_activo_bd).mockResolvedValue(null);

        expect(await sincronizar_revisiones()).toBe(true);
        expect(cargar_comunicacion_bd).not.toHaveBeenCalled();
        expect(mensajes_guardados()).toEqual([]);
    });

    // Un fallo de red no debe borrar lo que el atleta ya tenía
    it('si no se puede leer el vínculo o los mensajes, conserva los que había', async () =>
    {
        vi.mocked(vinculo_activo_bd).mockResolvedValue(undefined);
        expect(await sincronizar_revisiones()).toBe(true);
        expect(mensajes_guardados()).toEqual([mensaje_local]);

        vi.mocked(vinculo_activo_bd).mockResolvedValue({ id: 'v1', coach_id: 'c1' });
        vi.mocked(cargar_comunicacion_bd).mockResolvedValue(null);
        expect(await sincronizar_revisiones()).toBe(true);
        expect(mensajes_guardados()).toEqual([mensaje_local]);
    });
});
