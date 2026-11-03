// IMPORTACIONES
import { beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias y simulaciones
import { completar_perfil } from './cuenta'; // Función a probar
import type { User } from '@supabase/supabase-js'; // Usuario de Supabase Auth

// TIPOS
// Escritura que registra el cliente falso
interface Escritura
{
    tabla: string;
    operacion: 'update' | 'insert';
    datos: Record<string, unknown>;
}

// VARIABLES
// vi.hoisted: el mock de supabase se evalúa antes que el resto del módulo
const { escrituras, perfil_bd } = vi.hoisted(() => ({
    escrituras: [] as Escritura[], // Escrituras hechas en cada prueba
    perfil_bd: { rol: 'atleta', onboarding_completado: false }, // Fila de perfiles que devuelve el select
}));

// Datos del registro tal como llegan en user_metadata
const meta_atleta = { nombre: 'Ana', rol: 'atleta', disciplina: 'hyrox', nivel: 'intermedio', objetivo: 'volumen', rutina: 'plantilla', peso: 70, estatura: 170 };
const meta_coach = { nombre: 'Carlos', rol: 'coach', especialidad: 'fuerza' };

// FUNCIONES
// Consulta encadenable de supabase-js: registra las escrituras y responde sin error
function crear_consulta(tabla_val: string)
{
    const consulta_val = {
        select: () => consulta_val,
        eq: () => consulta_val,
        update: (datos_val: Record<string, unknown>) =>
        {
            escrituras.push({ tabla: tabla_val, operacion: 'update', datos: datos_val });

            return consulta_val;
        },
        insert: (datos_val: Record<string, unknown>) =>
        {
            escrituras.push({ tabla: tabla_val, operacion: 'insert', datos: datos_val });

            return consulta_val;
        },
        single: () => Promise.resolve({ data: { ...perfil_bd }, error: null }),
        then: (resolver_val: (resultado_val: { error: null }) => void) => resolver_val({ error: null }),
    }; // Misma forma que el query builder

    return consulta_val;
}

// Usuario de Auth con su user_metadata
function crear_usuario(meta_val: Record<string, unknown>)
{
    return { id: 'u1', user_metadata: meta_val } as unknown as User;
}

// ¿Alguna escritura toca perfiles.rol?
function escribe_rol()
{
    return escrituras.some((escritura_val) => escritura_val.tabla === 'perfiles' && 'rol' in escritura_val.datos);
}

vi.mock('@/servicios/supabase', () => ({ obtener_supabase: () => ({ from: crear_consulta }) }));

// COMPONENTE PRINCIPAL
describe('completar_perfil', () =>
{
    beforeEach(() =>
    {
        escrituras.length = 0;
        perfil_bd.onboarding_completado = false;
    });

    // La BD ya fijó el rol (migración 6): falta guardar el onboarding
    it('atleta con rol y onboarding pendiente: guarda el registro, marca el onboarding y no escribe el rol', async () =>
    {
        perfil_bd.rol = 'atleta';

        await completar_perfil(crear_usuario(meta_atleta));

        expect(escrituras).toContainEqual({ tabla: 'perfiles_atleta', operacion: 'update', datos: { nivel: 'intermedio', objetivo: 'volumen', estatura_cm: 170 } });
        expect(escrituras).toContainEqual({ tabla: 'perfiles_disciplinas', operacion: 'insert', datos: { atleta_id: 'u1', disciplina: 'hyrox', es_principal: true } });
        expect(escrituras).toContainEqual({ tabla: 'registros_peso', operacion: 'insert', datos: { atleta_id: 'u1', peso_kg: 70 } });
        expect(escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true } });
        expect(escribe_rol()).toBe(false);
    });

    it('coach con rol y onboarding pendiente: guarda la especialidad, marca el onboarding y no escribe el rol', async () =>
    {
        perfil_bd.rol = 'coach';

        await completar_perfil(crear_usuario(meta_coach));

        expect(escrituras).toContainEqual({ tabla: 'perfiles_coach', operacion: 'update', datos: { especialidad: 'fuerza' } });
        expect(escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true } });
        expect(escribe_rol()).toBe(false);
    });

    // Segundo login y siguientes
    it('onboarding completo: no vuelve a escribir nada', async () =>
    {
        perfil_bd.rol = 'atleta';
        perfil_bd.onboarding_completado = true;

        await completar_perfil(crear_usuario(meta_atleta));

        expect(escrituras).toEqual([]);
    });
});
