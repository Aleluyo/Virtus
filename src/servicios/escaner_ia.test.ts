// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { maquina_del_resultado } from './escaner_ia'; // Función a probar
import { maquinas, type Maquina } from '@/datos/maquinas'; // Catálogo

// VARIABLES
// Máquina que la IA identifica fuera del catálogo, con la misma forma que las del catálogo
const maquina_dinamica: Maquina = {
    nombre: 'Sentadilla hack',
    uso: 'la sentadilla hack',
    grupo: 'Tren inferior',
    musculos: ['Cuádriceps', 'Glúteo'],
    ejercicios: [{ nombre: 'Sentadilla hack', series: 4, reps: '8–12', musculo: 'Cuádriceps' }],
    pasos: ['Apoya la espalda en el respaldo.', 'Baja controlando la rodilla.'],
    errores: ['Despegar los talones.'],
    seguridad: ['Ajusta los seguros antes de empezar.'],
};

// COMPONENTE PRINCIPAL
describe('maquina_del_resultado', () =>
{
    it('devuelve la máquina que la IA generó fuera del catálogo', () =>
    {
        const maquina_val = maquina_del_resultado({ reconocida: true, origen: 'ia_dinamica', indice_maquina: null, maquina: maquina_dinamica, confianza: 74 });

        expect(maquina_val).toEqual(maquina_dinamica);
        expect(maquina_val?.ejercicios).toEqual(maquina_dinamica.ejercicios);
    });

    it('devuelve la máquina del catálogo por su índice', () =>
    {
        expect(maquina_del_resultado({ reconocida: true, origen: 'catalogo', indice_maquina: 3, maquina: null, confianza: 91 })).toBe(maquinas[3]);
    });

    it('no devuelve nada si la foto no era una máquina', () =>
    {
        expect(maquina_del_resultado({ reconocida: false, indice_maquina: null, confianza: 0 })).toBeNull();
    });

    it('no devuelve nada si el índice no existe en el catálogo', () =>
    {
        expect(maquina_del_resultado({ reconocida: true, indice_maquina: 99, confianza: 80 })).toBeNull();
    });
});
