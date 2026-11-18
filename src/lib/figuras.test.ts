// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas
import { avanzar, distancia, posicion_hombro, posicion_mano, posicion_rodilla, posicion_tobillo } from './figuras'; // Cinemática a probar
import { figuras_hyrox } from '@/datos/figuras_hyrox'; // Figuras de HYROX
import { figura_de_maquina, figuras_maquinas } from '@/datos/figuras_maquinas'; // Figuras del escáner
import { maquinas } from '@/datos/maquinas'; // Catálogo del escáner
import type { PoseFigura } from './figuras'; // Pose de prueba

// VARIABLES
// Atleta de pie con brazos y piernas colgando
const de_pie: PoseFigura = { x: 100, y: 100, torso: 0, brazo_a: [0, 0], brazo_b: [0, 0], pierna_a: [0, 0], pierna_b: [0, 0] };

// Figuras de HYROX y de las máquinas
const todas_figuras = [...Object.values(figuras_hyrox), ...Object.values(figuras_maquinas).map((datos_val) => datos_val.figura)]; // HYROX y máquinas

// FUNCIONES
// Redondea un punto para comparar sin errores de coma flotante
function redondear(punto_val: readonly [number, number])
{
    return [Math.round(punto_val[0] * 10) / 10, Math.round(punto_val[1] * 10) / 10];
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

describe('figuras', () =>
{
    it('cada ciclo cierra en la pose inicial y dura entre 0.9 y 2.6 s', () =>
    {
        for (const figura_val of todas_figuras)
        {
            expect(figura_val.poses[figura_val.poses.length - 1]).toEqual(figura_val.poses[0]);
            expect(figura_val.poses.length).toBeGreaterThanOrEqual(3);
            expect(figura_val.poses.length).toBeLessThanOrEqual(6);
            expect(figura_val.duracion).toBeGreaterThanOrEqual(0.9);
            expect(figura_val.duracion).toBeLessThanOrEqual(2.6);
        }
    });

    it('una máquina que generó la IA usa la figura del movimiento más parecido', () =>
    {
        expect(figura_de_maquina('Sentadilla Hack')?.escena).toBe('smith');
        expect(figura_de_maquina('Prensa horizontal')?.escena).toBe('prensa');
        expect(figura_de_maquina('Remo en máquina')?.escena).toBe('remo_polea');
        expect(figura_de_maquina('Curl femoral acostado')?.escena).toBe('curl_femoral');
        expect(figura_de_maquina('Press militar en máquina')?.escena).toBe('press_hombro');
        expect(figura_de_maquina('Pec deck')?.escena).toBe('contractora');
        expect(figura_de_maquina('Máquina de aductores')?.escena).toBe('abductores');
        expect(figura_de_maquina('Máquina de tríceps')).toBeNull();
    });

    it('todas las máquinas del catálogo tienen figura', () =>
    {
        expect(Object.keys(figuras_maquinas).sort()).toEqual(maquinas.map((maquina_val) => maquina_val.nombre).sort());

        for (const maquina_val of maquinas)
        {
            expect(figura_de_maquina(maquina_val.nombre)).toBe(figuras_maquinas[maquina_val.nombre]);
        }
    });
});

describe('figuras de máquinas', () =>
{
    for (const [nombre_val, datos_val] of Object.entries(figuras_maquinas))
    {
        const poses_val = datos_val.figura.poses; // Poses de la máquina

        it(`${nombre_val}: ángulos humanos y una columna de pesas por pose`, () =>
        {
            expect(datos_val.esfuerzo).toHaveLength(poses_val.length);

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
            }
        });

        it(`${nombre_val}: la cadera se queda en el asiento y los pies en el suelo`, () =>
        {
            for (const pose_val of poses_val)
            {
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
        });
    }

    it('prensa: los pies van sobre el riel a 40° (±3 px)', () =>
    {
        const poses_val = figuras_maquinas['Prensa de piernas 45°'].figura.poses; // Poses de la prensa

        for (const pose_val of poses_val)
        {
            const [pie_x, pie_y] = posicion_tobillo(pose_val, pose_val.pierna_a); // Planta sobre la plataforma
            const riel_x = (pie_x - pose_val.x) * Math.cos(40 * Math.PI / 180) - (pie_y - pose_val.y) * Math.sin(40 * Math.PI / 180); // Avance sobre el riel
            const riel_val = avanzar([pose_val.x, pose_val.y], -130, riel_x); // Punto del riel más cercano

            expect(distancia([pie_x, pie_y], riel_val)).toBeLessThanOrEqual(3);
        }
    });

    it('Smith: la barra sube y baja en vertical y las manos quedan en ella', () =>
    {
        const poses_val = figuras_maquinas['Máquina Smith'].figura.poses; // Poses de la sentadilla

        for (const pose_val of poses_val)
        {
            const hombro_val = posicion_hombro(pose_val); // Barra sobre los hombros

            expect(Math.abs(hombro_val[0] - 96)).toBeLessThanOrEqual(1);
            expect(distancia(posicion_mano(pose_val, pose_val.brazo_a), hombro_val)).toBeLessThan(18);
        }
    });

    it('remo en polea: los pies apoyan en la plataforma', () =>
    {
        for (const pose_val of figuras_maquinas['Remo sentado en polea'].figura.poses)
        {
            const [pie_x, pie_y] = posicion_tobillo(pose_val, pose_val.pierna_a); // Tobillo; el pie llega 7 px más adelante

            expect(Math.abs(pie_x + 7 - 119)).toBeLessThanOrEqual(3);
            expect(pie_y).toBeGreaterThan(124);
            expect(pie_y).toBeLessThan(160);
        }
    });
});
