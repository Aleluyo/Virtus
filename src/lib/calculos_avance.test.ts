// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { angulo_a_bd, angulos_avance, cambio_entre, comparacion_inicial, dias_sin_registro, fechas_con_angulo, normalizar_angulo, peso_cercano, registros_avance } from './calculos_avance'; // Funciones a probar
import { fecha_de_clave } from './fechas'; // Fechas
import type { AnguloFoto, FotoProgreso, RegistroPeso } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Fábrica de fotos de prueba
function foto(id_val: string, fecha_val: string, angulo_val: AnguloFoto): FotoProgreso
{
    return { id: id_val, fecha: fecha_val, angulo: angulo_val, ruta: `atleta/${id_val}.jpg` };
}

const pesos: RegistroPeso[] = [
    { fecha: '2026-08-08', kg: 84 },
    { fecha: '2026-09-07', kg: 82.6 },
    { fecha: '2026-11-01', kg: 80.8 },
];

// PRUEBAS
describe('ángulos de las fotos de avance', () =>
{
    it('usa los 4 ángulos en orden y cada uno tiene su valor en Supabase', () =>
    {
        expect(angulos_avance).toEqual(['Frontal', 'Perfil izquierdo', 'Perfil derecho', 'Espalda']);
        expect(angulos_avance.map((angulo_val) => angulo_a_bd[angulo_val])).toEqual(['frontal', 'perfil_izquierdo', 'perfil_derecho', 'espalda']);
    });

    it('convierte los valores de Supabase y el "Lateral" viejo', () =>
    {
        expect(normalizar_angulo('perfil_izquierdo')).toBe('Perfil izquierdo');
        expect(normalizar_angulo('perfil_derecho')).toBe('Perfil derecho');
        expect(normalizar_angulo('frontal')).toBe('Frontal');
        expect(normalizar_angulo('Espalda')).toBe('Espalda');
        expect(normalizar_angulo('Lateral')).toBe('Perfil derecho');
        expect(normalizar_angulo('lateral')).toBe('Perfil derecho');
    });
});

describe('pesaje cercano a la foto', () =>
{
    it('toma el pesaje más cercano a una semana o menos', () =>
    {
        expect(peso_cercano(pesos, '2026-08-10')).toBe(84); // 2 días antes
        expect(peso_cercano(pesos, '2026-11-02')).toBe(80.8); // 1 día antes
    });

    it('sin pesaje cercano devuelve null', () =>
    {
        expect(peso_cercano(pesos, '2026-10-05')).toBeNull(); // El más cercano está a 28 días
        expect(peso_cercano([], '2026-10-05')).toBeNull();
    });

    it('en empate prefiere el pesaje anterior a la foto', () =>
    {
        expect(peso_cercano([{ fecha: '2026-10-07', kg: 81 }, { fecha: '2026-10-03', kg: 82 }], '2026-10-05')).toBe(82);
    });
});

describe('registros de avance', () =>
{
    const fotos_val = [
        foto('a', '2026-08-10', 'Frontal'),
        foto('b', '2026-08-10', 'Espalda'),
        foto('c', '2026-11-02', 'Frontal'),
        foto('d', '2026-11-02', 'Perfil izquierdo'),
        foto('e', '2026-10-05', 'Perfil derecho'),
    ];

    it('agrupa por día, del más reciente al más antiguo, con su peso', () =>
    {
        const registros_val = registros_avance(fotos_val, pesos); // Días con fotos

        expect(registros_val.map((registro_val) => registro_val.fecha)).toEqual(['2026-11-02', '2026-10-05', '2026-08-10']);
        expect(Object.keys(registros_val[0].fotos)).toEqual(['Frontal', 'Perfil izquierdo']);
        expect(registros_val[0].peso).toBe(80.8);
        expect(registros_val[1].peso).toBeNull();
        expect(registros_val[2].fotos.Espalda?.id).toBe('b');
    });

    it('lista los días de un ángulo y compara el primero con el último', () =>
    {
        expect(fechas_con_angulo(fotos_val, 'Frontal')).toEqual(['2026-08-10', '2026-11-02']);
        expect(comparacion_inicial(fotos_val, 'Frontal')).toEqual({ antes: '2026-08-10', despues: '2026-11-02' });
        expect(comparacion_inicial(fotos_val, 'Perfil derecho')).toBeNull(); // Un solo día: no hay con qué comparar
    });

    it('calcula días y cambio de peso entre dos registros', () =>
    {
        expect(cambio_entre('2026-08-10', '2026-11-02', pesos)).toEqual({ dias: 84, peso_antes: 84, peso_despues: 80.8, diferencia_kg: -3.2 });
        expect(cambio_entre('2026-08-10', '2026-10-05', pesos).diferencia_kg).toBeNull(); // Sin pesaje cerca del segundo día
    });

    it('cuenta los días desde el último registro', () =>
    {
        expect(dias_sin_registro(fotos_val, fecha_de_clave('2026-11-23'))).toBe(21);
        expect(dias_sin_registro([], fecha_de_clave('2026-11-23'))).toBeNull();
    });
});
