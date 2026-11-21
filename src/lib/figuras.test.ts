// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas
import { avanzar, distancia, posicion_hombro, posicion_mano, posicion_rodilla, posicion_tobillo } from './figuras'; // Cinemática a probar
import { figuras_hyrox } from '@/datos/figuras_hyrox'; // Figuras de HYROX
import { figura_de_ejercicio, implementos, musculos_de_texto, patrones_movimiento } from '@/datos/figuras_maquinas'; // Figuras del escáner
import { maquinas, type Maquina } from '@/datos/maquinas'; // Catálogo del escáner
import type { Figura, PoseFigura } from './figuras'; // Pose de prueba

// VARIABLES
// Atleta de pie con brazos y piernas colgando
const de_pie: PoseFigura = { x: 100, y: 100, torso: 0, brazo_a: [0, 0], brazo_b: [0, 0], pierna_a: [0, 0], pierna_b: [0, 0] };

// Máquina que generó la IA, sin datos que ayuden a elegir la figura
const maquina_ia: Maquina = { nombre: 'Máquina rara', uso: 'la máquina rara', grupo: 'Core', musculos: [], ejercicios: [], pasos: [], errores: [], seguridad: [] };

// Variantes de nombre que cambian los parámetros: normal, inclinado, un brazo y en banca
const variantes_nombre = ['Ejercicio', 'Ejercicio inclinado', 'Ejercicio a una mano', 'Ejercicio en banca'];

// FUNCIONES
// Redondea un punto para comparar sin errores de coma flotante
function redondear(punto_val: readonly [number, number])
{
    return [Math.round(punto_val[0] * 10) / 10, Math.round(punto_val[1] * 10) / 10];
}

// Figura del ejercicio principal de una máquina del catálogo
function figura_catalogo(nombre_val: string)
{
    const maquina_val = maquinas.find((maquina_item) => maquina_item.nombre === nombre_val) as Maquina; // Máquina del catálogo

    return figura_de_ejercicio(maquina_val.ejercicios[0], maquina_val);
}

// Figura de un ejercicio que la IA no supo clasificar: solo nombre y grupo
function figura_por_nombre(nombre_val: string, grupo_val = 'Multiuso')
{
    return figura_de_ejercicio({ nombre: nombre_val, series: 3, reps: '10', musculo: '' }, { ...maquina_ia, nombre: nombre_val, grupo: grupo_val });
}

// Ciclo cerrado, duración razonable y ángulos que un cuerpo humano puede hacer
function revisar_figura(figura_val: Figura)
{
    expect(figura_val.poses[figura_val.poses.length - 1]).toEqual(figura_val.poses[0]);
    expect(figura_val.poses.length).toBeGreaterThanOrEqual(3);
    expect(figura_val.poses.length).toBeLessThanOrEqual(6);
    expect(figura_val.duracion).toBeGreaterThanOrEqual(0.9);
    expect(figura_val.duracion).toBeLessThanOrEqual(2.6);
}

// COMPONENTE PRINCIPAL
describe('cinemática directa', () =>
{
    it('de pie: hombro sobre la cadera y mano y tobillo abajo', () =>
    {
        expect(redondear(posicion_hombro(de_pie))).toEqual([100, 54]);
        expect(redondear(posicion_mano(de_pie, de_pie.brazo_a))).toEqual([100, 100]);
        expect(redondear(posicion_rodilla(de_pie, de_pie.pierna_a))).toEqual([100, 130]);
        expect(redondear(posicion_tobillo(de_pie, de_pie.pierna_a))).toEqual([100, 160]);
    });

    it('ángulo negativo apunta hacia delante y torso positivo inclina el hombro adelante', () =>
    {
        expect(redondear(avanzar([0, 0], -90, 10))).toEqual([10, 0]);
        expect(redondear(posicion_hombro({ ...de_pie, torso: 90 }))).toEqual([146, 100]);
        expect(redondear(posicion_tobillo(de_pie, [-90, 90]))).toEqual([130, 130]);
    });
});

describe('figuras de HYROX', () =>
{
    it('cada ciclo cierra en la pose inicial y dura entre 0.9 y 2.6 s', () =>
    {
        Object.values(figuras_hyrox).forEach(revisar_figura);
    });
});

describe('figuras de ejercicios', () =>
{
    // Cada patrón con cada implemento y cada variante de nombre
    for (const patron_val of patrones_movimiento)
    {
        it(`${patron_val}: ciclo, ángulos humanos, cadera y pies en su sitio con todos los parámetros`, () =>
        {
            for (const implemento_val of implementos)
            {
                for (const nombre_val of variantes_nombre)
                {
                    const datos_val = figura_de_ejercicio({ nombre: nombre_val, series: 3, reps: '10', musculo: '', patron: patron_val, implemento: implemento_val }, maquina_ia); // Figura generada
                    const poses_val = datos_val.figura.poses; // Poses con parámetros

                    revisar_figura(datos_val.figura);
                    expect(datos_val.patron).toBe(patron_val);
                    expect(datos_val.esfuerzo).toHaveLength(poses_val.length);
                    expect(datos_val.figura.musculos.length).toBeGreaterThan(0);

                    for (const pose_val of poses_val)
                    {
                        for (const pierna_val of [pose_val.pierna_a, pose_val.pierna_b])
                        {
                            expect(pierna_val[1]).toBeGreaterThanOrEqual(0);
                            expect(pierna_val[1]).toBeLessThanOrEqual(150);
                        }

                        for (const brazo_val of [pose_val.brazo_a, pose_val.brazo_b])
                        {
                            expect(brazo_val[1]).toBeGreaterThanOrEqual(-150);
                            expect(brazo_val[1]).toBeLessThanOrEqual(0);
                        }

                        if (datos_val.cadera_fija)
                        {
                            expect([pose_val.x, pose_val.y]).toEqual([poses_val[0].x, poses_val[0].y]);
                        }

                        if (datos_val.pies_en_suelo)
                        {
                            expect(Math.abs(posicion_tobillo(pose_val, pose_val.pierna_a)[1] - 168)).toBeLessThanOrEqual(3);
                            expect(Math.abs(posicion_tobillo(pose_val, pose_val.pierna_b)[1] - 168)).toBeLessThanOrEqual(3);
                        }
                    }
                }
            }
        });
    }

    it('todos los ejercicios del catálogo traen su patrón y su implemento', () =>
    {
        for (const maquina_val of maquinas)
        {
            for (const ejercicio_val of maquina_val.ejercicios)
            {
                expect(patrones_movimiento).toContain(ejercicio_val.patron);
                expect(implementos).toContain(ejercicio_val.implemento);
                expect(figura_de_ejercicio(ejercicio_val, maquina_val).patron).toBe(ejercicio_val.patron);
            }
        }
    });

    it('sin patrón, se deduce del nombre del ejercicio', () =>
    {
        expect(figura_por_nombre('Sentadilla Hack').patron).toBe('sentadilla');
        expect(figura_por_nombre('Prensa horizontal').patron).toBe('empuje_piernas');
        expect(figura_por_nombre('Remo en máquina').patron).toBe('tiron_horizontal');
        expect(figura_por_nombre('Curl femoral acostado').patron).toBe('flexion_rodilla');
        expect(figura_por_nombre('Curl de bíceps con barra').patron).toBe('curl_biceps');
        expect(figura_por_nombre('Curl de bíceps con barra').implemento).toBe('barra');
        expect(figura_por_nombre('Press militar en máquina').patron).toBe('empuje_vertical');
        expect(figura_por_nombre('Pec deck').patron).toBe('aperturas');
        expect(figura_por_nombre('Máquina de aductores').patron).toBe('abduccion');
        expect(figura_por_nombre('Máquina de tríceps').patron).toBe('extension_triceps');
        expect(figura_por_nombre('Peso muerto rumano').patron).toBe('bisagra_cadera');
        expect(figura_por_nombre('Elevación de talones de pie').patron).toBe('gemelos');
        expect(figura_por_nombre('Press inclinado con mancuernas').patron).toBe('empuje_horizontal');
    });

    it('sin nombre conocido usa el grupo muscular, y nunca queda sin figura', () =>
    {
        expect(figura_por_nombre('Estación multiusos', 'Core').patron).toBe('abdominales');
        expect(figura_por_nombre('Estación multiusos', 'Brazos').patron).toBe('curl_biceps');
        expect(figura_por_nombre('Estación multiusos').patron).toBe('sentadilla');
        expect(figura_de_ejercicio(undefined, maquina_ia).patron).toBe('abdominales');
    });

    it('ignora un patrón o implemento que no existe (dato de la IA no confiable)', () =>
    {
        const datos_val = figura_de_ejercicio({ nombre: 'Remo con mancuerna', series: 3, reps: '10', musculo: '', patron: 'volar' as never, implemento: 'cohete' as never }, maquina_ia); // Valores fuera del enum

        expect(datos_val.patron).toBe('tiron_horizontal');
        expect(datos_val.implemento).toBe('mancuerna');
    });

    it('parámetros: inclinado recuesta 40°, en banca o con peso libre se acuesta y a una mano el brazo lejano descansa', () =>
    {
        const base_val = figura_por_nombre('Press de pecho en máquina').figura.poses[0].torso; // Torso sentado

        expect(figura_por_nombre('Press de pecho inclinado').figura.poses[0].torso).toBe(base_val - 40);
        expect(figura_por_nombre('Press de banca').figura.poses[0].torso).toBe(base_val - 84);
        expect(figura_por_nombre('Press de pecho con mancuernas').figura.poses[0].torso).toBe(base_val - 84);
        expect(figura_por_nombre('Press de hombro con mancuernas').figura.poses[0].torso).toBe(figura_por_nombre('Press de hombro en máquina').figura.poses[0].torso);

        const poses_val = figura_por_nombre('Remo a una mano').figura.poses; // Remo unilateral

        expect(poses_val.every((pose_val) => pose_val.brazo_b === poses_val[0].brazo_b)).toBe(true);
    });

    it('el remo con peso libre se hace de pie en bisagra, no sentado en la polea', () =>
    {
        expect(figura_por_nombre('Remo con barra').figura.poses[0].torso).toBe(55);
        expect(figura_por_nombre('Remo en polea').figura.poses[0].torso).toBe(-4);
    });

    it('el músculo foco del ejercicio decide qué se resalta', () =>
    {
        expect(musculos_de_texto('Glúteo / Isquios')).toEqual(['muslo', 'gluteo']);
        expect(musculos_de_texto('Deltoides posterior')).toEqual(['deltoide']);
        expect(musculos_de_texto('Dorsal / Bíceps')).toEqual(['espalda', 'brazo']);
        expect(musculos_de_texto('Principal')).toEqual([]);
        expect(figura_catalogo('Press de pecho en máquina').figura.musculos).toEqual(['pecho']);
    });
});

describe('figuras de máquinas del catálogo', () =>
{
    it('prensa: los pies van sobre el riel a 40° (±3 px)', () =>
    {
        for (const pose_val of figura_catalogo('Prensa de piernas 45°').figura.poses)
        {
            const [pie_x, pie_y] = posicion_tobillo(pose_val, pose_val.pierna_a); // Planta sobre la plataforma
            const riel_x = (pie_x - pose_val.x) * Math.cos(40 * Math.PI / 180) - (pie_y - pose_val.y) * Math.sin(40 * Math.PI / 180); // Avance sobre el riel
            const riel_val = avanzar([pose_val.x, pose_val.y], -130, riel_x); // Punto del riel más cercano

            expect(distancia([pie_x, pie_y], riel_val)).toBeLessThanOrEqual(3);
        }
    });

    it('Smith: la barra sube y baja en vertical y las manos quedan en ella', () =>
    {
        for (const pose_val of figura_catalogo('Máquina Smith').figura.poses)
        {
            const hombro_val = posicion_hombro(pose_val); // Barra sobre los hombros

            expect(Math.abs(hombro_val[0] - 96)).toBeLessThanOrEqual(1);
            expect(distancia(posicion_mano(pose_val, pose_val.brazo_a), hombro_val)).toBeLessThan(18);
        }
    });

    it('remo en polea: los pies apoyan en la plataforma', () =>
    {
        for (const pose_val of figura_catalogo('Remo sentado en polea').figura.poses)
        {
            const [pie_x, pie_y] = posicion_tobillo(pose_val, pose_val.pierna_a); // Tobillo; el pie llega 7 px más adelante

            expect(Math.abs(pie_x + 7 - 119)).toBeLessThanOrEqual(3);
            expect(pie_y).toBeGreaterThan(124);
            expect(pie_y).toBeLessThan(160);
        }
    });

    it('peso muerto: los tobillos no se mueven aunque la cadera vaya atrás', () =>
    {
        const poses_val = figura_por_nombre('Peso muerto rumano').figura.poses; // Bisagra de cadera

        for (const pose_val of poses_val)
        {
            expect(Math.abs(posicion_tobillo(pose_val, pose_val.pierna_a)[0] - 96)).toBeLessThanOrEqual(1);
        }
    });
});
