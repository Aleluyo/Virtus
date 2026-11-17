// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias y simulaciones
import { marcar_importado, olvidar_importado, una_carga_por_cuenta, ya_importado } from './sincronizacion_comun'; // Funciones a probar
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa

// VARIABLES
const almacen_val = new Map<string, string>(); // localStorage simulado

// FUNCIONES
// localStorage simulado
function almacenamiento_simulado()
{
    return {
        getItem: (clave_val: string) => almacen_val.get(clave_val) ?? null,
        setItem: (clave_val: string, valor_val: string) => almacen_val.set(clave_val, valor_val),
        removeItem: (clave_val: string) => almacen_val.delete(clave_val),
    };
}

// Promesa que la prueba resuelve cuando quiere
function promesa_manual()
{
    let resolver_val: (valor_val: boolean) => void = () => undefined; // Se reemplaza al crear la promesa
    const promesa_val = new Promise<boolean>((resolver_item) =>
    {
        resolver_val = resolver_item;
    }); // Carga que no termina sola

    return { promesa_val, resolver_val };
}

// COMPONENTE PRINCIPAL
describe('servicios/sincronizacion_comun', () =>
{
    beforeEach(() =>
    {
        almacen_val.clear();
        vi.stubGlobal('window', { localStorage: almacenamiento_simulado() });
        useCuenta.setState({ usuarios: {}, correo_activo: 'ana@correo.com', hidratado: true });
    });

    afterEach(() =>
    {
        vi.unstubAllGlobals();
    });

    it('marca y olvida la importación de un correo en todos los módulos, sin tocar a otros', () =>
    {
        marcar_importado('virtus.running.importado', 'ana@correo.com');
        marcar_importado('virtus.hyrox.importado', 'ana@correo.com');
        marcar_importado('virtus.running.importado', 'otro@correo.com');

        olvidar_importado('ana@correo.com');

        expect(ya_importado('virtus.running.importado', 'ana@correo.com')).toBe(false);
        expect(ya_importado('virtus.hyrox.importado', 'ana@correo.com')).toBe(false);
        expect(ya_importado('virtus.running.importado', 'otro@correo.com')).toBe(true);
    });

    it('sin almacenamiento no marca y no falla', () =>
    {
        vi.unstubAllGlobals();

        marcar_importado('virtus.fuerza.importado', 'ana@correo.com');

        expect(ya_importado('virtus.fuerza.importado', 'ana@correo.com')).toBe(false);
    });

    it('sin sesión no carga nada', async () =>
    {
        useCuenta.setState({ correo_activo: null });
        const cargar_val = vi.fn(async () => true); // Carga simulada

        expect(await una_carga_por_cuenta(new Map(), cargar_val)).toBe(false);
        expect(cargar_val).not.toHaveBeenCalled();
    });

    it('la misma cuenta reutiliza la carga en curso', async () =>
    {
        const cargas_val = new Map<string, Promise<boolean>>(); // Cargas en curso
        const { promesa_val, resolver_val } = promesa_manual(); // Carga lenta
        const cargar_val = vi.fn(() => promesa_val); // Carga simulada

        const primera_val = una_carga_por_cuenta(cargas_val, cargar_val); // Primera llamada
        const segunda_val = una_carga_por_cuenta(cargas_val, cargar_val); // Llega mientras la primera sigue

        resolver_val(true);

        expect(await primera_val).toBe(true);
        expect(await segunda_val).toBe(true);
        expect(cargar_val).toHaveBeenCalledTimes(1);
        expect(cargas_val.size).toBe(0);
    });

    // Ana cierra sesión y entra Beto antes de que termine la carga de Ana
    it('si cambia la cuenta a mitad de una carga, la nueva cuenta hace su propia carga con su correo', async () =>
    {
        const cargas_val = new Map<string, Promise<boolean>>(); // Cargas en curso
        const { promesa_val, resolver_val } = promesa_manual(); // Carga lenta de Ana
        const correos_val: string[] = []; // Correo que recibe cada carga

        const carga_ana = una_carga_por_cuenta(cargas_val, (correo_val) =>
        {
            correos_val.push(correo_val);

            return promesa_val;
        });

        useCuenta.setState({ correo_activo: 'beto@correo.com' });

        const carga_beto = una_carga_por_cuenta(cargas_val, async (correo_val) =>
        {
            correos_val.push(correo_val);

            return true;
        });

        resolver_val(true);
        await Promise.all([carga_ana, carga_beto]);

        expect(correos_val).toEqual(['ana@correo.com', 'beto@correo.com']);
    });
});
