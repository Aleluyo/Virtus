// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { a_valor_bd, decidir_redireccion, desde_valor_bd, leer_rol, validar_contrasena, validar_correo, validar_siguiente, valor_de_opcion } from './cuenta'; // Funciones a probar

// COMPONENTE PRINCIPAL
describe('cuenta', () =>
{
    it('acepta correos con usuario, dominio y extensión', () =>
    {
        expect(validar_correo('ana@correo.com')).toBe(true);
        expect(validar_correo('alumno@itt.edu.mx')).toBe(true);
        expect(validar_correo('Ana.Lopez+gym@Gmail.COM')).toBe(true);
    });

    it('rechaza correos sin @, sin dominio o sin extensión', () =>
    {
        expect(validar_correo('anacorreo.com')).toBe(false);
        expect(validar_correo('ana@')).toBe(false);
        expect(validar_correo('ana@correo')).toBe(false);
        expect(validar_correo('ana@correo.c')).toBe(false);
        expect(validar_correo('ana@correo.123')).toBe(false);
        expect(validar_correo('ana@.com')).toBe(false);
        expect(validar_correo('ana @correo.com')).toBe(false);
    });

    it('pide 8 caracteres con minúscula, mayúscula y número', () =>
    {
        expect(validar_contrasena('Virtus2026')).toBeNull();
        expect(validar_contrasena('Vi2026')).toMatch('8 caracteres');
        expect(validar_contrasena('VIRTUS2026')).toMatch('minúscula');
        expect(validar_contrasena('virtus2026')).toMatch('mayúscula');
        expect(validar_contrasena('VirtusVirtus')).toMatch('número');
    });

    it('convierte entre texto visible y enum de la base de datos', () =>
    {
        expect(a_valor_bd('Definición')).toBe('definicion');
        expect(a_valor_bd('HYROX')).toBe('hyrox');
        expect(desde_valor_bd(['Volumen', 'Definición'] as const, 'definicion', 'Volumen')).toBe('Definición');
        expect(desde_valor_bd(['Volumen', 'Definición'] as const, null, 'Volumen')).toBe('Volumen');
    });

    // user_metadata lo escribe el cliente: un valor fuera de la lista no debe llegar a la BD
    it('acepta un valor de enum solo si es una opción de la app', () =>
    {
        expect(valor_de_opcion(['Volumen', 'Definición'], 'definicion')).toBe('definicion');
        expect(valor_de_opcion(['Volumen', 'Definición'], 'Definición')).toBeNull();
        expect(valor_de_opcion(['Volumen', 'Definición'], 'admin')).toBeNull();
        expect(valor_de_opcion(['Volumen', 'Definición'], 3)).toBeNull();
        expect(valor_de_opcion(['Volumen', 'Definición'], undefined)).toBeNull();
    });

    it('solo reconoce los roles atleta y coach escritos tal cual', () =>
    {
        expect(leer_rol('atleta')).toBe('atleta');
        expect(leer_rol('coach')).toBe('coach');
        expect(leer_rol('Coach')).toBeNull();
        expect(leer_rol('admin')).toBeNull();
        expect(leer_rol(undefined)).toBeNull();
        expect(leer_rol(1)).toBeNull();
    });

    it('acepta como siguiente solo rutas internas del propio rol', () =>
    {
        expect(validar_siguiente('/atleta/historial', 'atleta')).toBe('/atleta/historial');
        expect(validar_siguiente('/atleta', 'atleta')).toBe('/atleta');
        expect(validar_siguiente('/coach/atletas?id=1', 'coach')).toBe('/coach/atletas?id=1');
        expect(validar_siguiente('/coach/bandeja', 'atleta')).toBeNull();
        expect(validar_siguiente('/atletas-falsos', 'atleta')).toBeNull();
        expect(validar_siguiente('//evil.com/atleta', 'atleta')).toBeNull();
        expect(validar_siguiente('/\\evil.com', 'atleta')).toBeNull();
        expect(validar_siguiente('https://evil.com/atleta', 'atleta')).toBeNull();
        expect(validar_siguiente('javascript:alert(1)', 'atleta')).toBeNull();
        expect(validar_siguiente('', 'atleta')).toBeNull();
        expect(validar_siguiente(null, 'atleta')).toBeNull();
    });

    // El navegador resuelve .. y %2e%2e: /atleta/../coach termina en el área del otro rol
    it('rechaza como siguiente las rutas que salen de su sección con ..', () =>
    {
        expect(validar_siguiente('/atleta/../coach/bandeja', 'atleta')).toBeNull();
        expect(validar_siguiente('/atleta/%2e%2e/coach', 'atleta')).toBeNull();
        expect(validar_siguiente('/atleta/../../\\evil.com', 'atleta')).toBeNull();
        expect(validar_siguiente('/atleta/hoy/../historial', 'atleta')).toBe('/atleta/historial');
    });

    it('conserva query y fragmento de un siguiente válido', () =>
    {
        expect(validar_siguiente('/atleta/hoy?vista=semana#dia', 'atleta')).toBe('/atleta/hoy?vista=semana#dia');
        expect(validar_siguiente('/atleta?next=//evil.com', 'atleta')).toBe('/atleta?next=//evil.com');
    });

    it('sin sesión manda las rutas privadas al login con la ruta pedida', () =>
    {
        expect(decidir_redireccion('/atleta/hoy', '', null)).toBe('/acceso?siguiente=%2Fatleta%2Fhoy');
        expect(decidir_redireccion('/coach/atletas', '?id=1', null)).toBe('/acceso?siguiente=%2Fcoach%2Fatletas%3Fid%3D1');
        expect(decidir_redireccion('/onboarding', '', null)).toBe('/acceso?siguiente=%2Fonboarding');
        expect(decidir_redireccion('/acceso', '', null)).toBeNull();
        expect(decidir_redireccion('/acceso', '?modo=registro', null)).toBeNull();
        expect(decidir_redireccion('/atletas-falsos', '', null)).toBeNull();
        expect(decidir_redireccion('/', '', null)).toBeNull();
    });

    it('con sesión manda a cada rol a su área', () =>
    {
        expect(decidir_redireccion('/coach/bandeja', '', { rol: 'atleta' })).toBe('/atleta/hoy');
        expect(decidir_redireccion('/atleta/hoy', '', { rol: 'coach' })).toBe('/coach/bandeja');
        expect(decidir_redireccion('/atleta/hoy', '', { rol: 'atleta' })).toBeNull();
        expect(decidir_redireccion('/acceso', '', { rol: 'coach' })).toBe('/coach/bandeja');
        expect(decidir_redireccion('/acceso', '?modo=registro&rol=coach', { rol: 'atleta' })).toBe('/atleta/hoy');
    });

    it('con sesión deja pasar la recuperación, el callback y las sesiones sin rol', () =>
    {
        expect(decidir_redireccion('/acceso/recuperar/nueva', '', { rol: 'atleta' })).toBeNull();
        expect(decidir_redireccion('/acceso/callback', '?code=x', { rol: 'atleta' })).toBeNull();
        expect(decidir_redireccion('/coach/bandeja', '', { rol: null })).toBeNull();
        expect(decidir_redireccion('/acceso', '', { rol: null })).toBeNull();
    });

    it('trata la raíz de cada sección y la barra final como parte de la sección', () =>
    {
        expect(decidir_redireccion('/coach', '', { rol: 'atleta' })).toBe('/atleta/hoy');
        expect(decidir_redireccion('/atleta', '', { rol: 'coach' })).toBe('/coach/bandeja');
        expect(decidir_redireccion('/atleta/', '', null)).toBe('/acceso?siguiente=%2Fatleta%2F');
        expect(decidir_redireccion('/coach-falso', '', { rol: 'atleta' })).toBeNull();
    });

    it('codifica el siguiente aunque la query ya venga codificada', () =>
    {
        expect(decidir_redireccion('/atleta/hoy', '?b=%2F%2Fevil', null)).toBe('/acceso?siguiente=%2Fatleta%2Fhoy%3Fb%3D%252F%252Fevil');
    });
});
