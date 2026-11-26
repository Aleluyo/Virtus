// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { crear_datos_vacios } from './datos_demo'; // Función a probar
import type { UsuarioAtleta } from '@/tipos/dominio'; // Perfil de atleta

// VARIABLES
// Atleta recién registrado, como lo arma cargar_usuario desde Supabase
const perfil_atleta: Omit<UsuarioAtleta, 'datos'> = {
    nombre: 'Ana',
    correo: 'ana@ejemplo.com',
    hash: null,
    foto: null,
    creado: '2026-11-03',
    rol: 'atleta',
    disciplina: 'Hipertrofia',
    nivel: 'Principiante',
    objetivo: 'Volumen',
    rutina: 'plantilla',
    peso: 70,
    estatura: 170,
};

// COMPONENTE PRINCIPAL
describe('crear_datos_vacios', () =>
{
    it('una cuenta real empieza sin sesiones, sin última vez y solo con sus pesajes', () =>
    {
        const pesos_val = [{ fecha: '2026-11-03', kg: 70 }]; // Pesaje del registro
        const datos_val = crear_datos_vacios(perfil_atleta, pesos_val);

        expect(datos_val).toMatchObject({ historial: [], carreras: [], simulacros: [], records: [], videos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [] });
        expect(datos_val.pesos).toEqual(pesos_val);
        expect(datos_val.metas_carrera.length).toBeGreaterThan(0);
    });
});
