// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { atleta_desde_bd, comunicacion_desde_bd, historial_desde_nube } from './coach_bd'; // Adaptador del coach
import type { FilaPerfilAtletaCoach } from './coach_bd'; // Fila de Supabase
import type { Carrera, SesionHistorial } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const uuid_atleta = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; // Atleta de Supabase
const fecha_creado = new Date(2026, 0, 15, 12, 0, 0).toISOString(); // 15 de enero, hora local

// FUNCIONES
// Perfil de Supabase con los datos indicados
function fila_prueba(cambios_val: Partial<FilaPerfilAtletaCoach> = {}): FilaPerfilAtletaCoach
{
    return {
        id: uuid_atleta,
        nombre: 'Ana Torres',
        creado_en: fecha_creado,
        perfiles_atleta: {
            nivel: 'avanzado',
            objetivo: 'resistencia',
            estatura_cm: '172.5',
            perfiles_disciplinas: [{ disciplina: 'hipertrofia', es_principal: false }, { disciplina: 'running', es_principal: true }],
            registros_peso: [{ fecha: '2026-03-01', peso_kg: 68.4 }, { fecha: '2026-02-01', peso_kg: '70.20' }],
        },
        ...cambios_val,
    };
}

// Sesión de fuerza de prueba
function sesion_prueba(cambios_val: Partial<SesionHistorial> = {}): SesionHistorial
{
    return { fecha: '2026-10-01', tipo: 'Fuerza', titulo: 'Fuerza A', duracion_min: 50, sensaciones: 8, ...cambios_val };
}

// Carrera de prueba
function carrera_prueba(cambios_val: Partial<Carrera> = {}): Carrera
{
    return { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', fecha: '2026-10-10', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 576, calorias_auto: true, notas: '', sensaciones: 8, ...cambios_val };
}

// COMPONENTE PRINCIPAL
describe('lib/coach_bd', () =>
{
    it('convierte el perfil de Supabase en el atleta del coach', () =>
    {
        const atleta_val = atleta_desde_bd(fila_prueba());

        expect(atleta_val.id).toBe(uuid_atleta);
        expect(atleta_val.correo).toBe(uuid_atleta); // El id hace de clave: perfiles no guarda el correo
        expect(atleta_val.nombre).toBe('Ana Torres');
        expect(atleta_val.cargado_coach).toBe(true);
        expect(atleta_val.creado).toBe('2026-01-15');
        expect(atleta_val.disciplina).toBe('Running');
        expect(atleta_val.nivel).toBe('Avanzado');
        expect(atleta_val.objetivo).toBe('Resistencia');
        expect(atleta_val.estatura).toBe(172.5);
        expect(atleta_val.peso).toBe(68.4);
        expect(atleta_val.datos.pesos).toEqual([{ fecha: '2026-02-01', kg: 70.2 }, { fecha: '2026-03-01', kg: 68.4 }]);
        expect(atleta_val.datos.historial).toEqual([]);
    });

    it('usa valores por defecto si el atleta aún no completó su perfil', () =>
    {
        const atleta_val = atleta_desde_bd(fila_prueba({ perfiles_atleta: null }));

        expect(atleta_val.disciplina).toBe('Hipertrofia');
        expect(atleta_val.nivel).toBe('Intermedio');
        expect(atleta_val.objetivo).toBe('Volumen');
        expect(atleta_val.peso).toBe(0);
        expect(atleta_val.estatura).toBe(0);
        expect(atleta_val.datos.pesos).toEqual([]);
    });

    it('junta fuerza y running de la nube, conserva lo pendiente y descarta lo ya subido', () =>
    {
        const local_subida = sesion_prueba({ fecha: '2026-09-20', titulo: 'Local ya subida', id_sesion: 's1' }); // Está en la nube
        const local_pendiente = sesion_prueba({ fecha: '2026-09-25', titulo: 'Local pendiente', id_sesion: 's2', pendiente_nube: true }); // Aún sin subir
        const local_running = sesion_prueba({ fecha: '2026-10-12', tipo: 'Running', titulo: 'Running local', id_carrera: 'r-local' }); // La manda la nube
        const nube_s1 = sesion_prueba({ fecha: '2026-09-20', titulo: 'Nube s1', id_sesion: 's1' }); // Versión corregida
        const nube_s3 = sesion_prueba({ fecha: '2026-10-03', titulo: 'Nube s3', id_sesion: 's3' });
        const carrera_val = carrera_prueba(); // Running de la nube

        const historial_val = historial_desde_nube([local_subida, local_pendiente, local_running], [nube_s1, nube_s3], [carrera_val]);

        expect(historial_val.map((sesion_val) => sesion_val.titulo)).toEqual(['Nube s1', 'Local pendiente', 'Nube s3', 'Rodaje']);
        expect(historial_val.map((sesion_val) => sesion_val.fecha)).toEqual(['2026-09-20', '2026-09-25', '2026-10-03', '2026-10-10']);
        expect(historial_val.filter((sesion_val) => sesion_val.tipo === 'Running')).toHaveLength(1);
        expect(historial_val.find((sesion_val) => sesion_val.tipo === 'Running')?.id_carrera).toBe(carrera_val.id);
        expect(historial_val.some((sesion_val) => sesion_val.titulo === 'Local ya subida')).toBe(false);
    });

    it('deja la nube sola si este navegador no tiene datos del atleta', () =>
    {
        const sesion_val = sesion_prueba({ id_sesion: 's1' });
        const carrera_val = carrera_prueba();

        expect(historial_desde_nube([], [sesion_val], [carrera_val])).toHaveLength(2);
    });

    describe('comunicacion_desde_bd', () =>
    {
        const uuid_coach = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'; // Coach de Supabase
        const vinculos_val = [{ id: 'v1', atleta_id: uuid_atleta }]; // Vínculo coach–atleta
        const nombres_val = new Map([[uuid_coach, 'Carlos'], [uuid_atleta, 'Ana']]); // Nombres de los perfiles

        it('agrupa los mensajes del coach por atleta, en orden de envío, y marca los leídos', () =>
        {
            const mensajes_val = [
                { id: 'm2', vinculo_id: 'v1', autor_id: uuid_coach, texto: 'Segundo', leido_en: null, creado_en: '2026-01-16T10:00:00Z' },
                { id: 'm1', vinculo_id: 'v1', autor_id: uuid_coach, texto: 'Primero', leido_en: '2026-01-15T11:00:00Z', creado_en: '2026-01-15T10:00:00Z' },
            ];

            const resultado_val = comunicacion_desde_bd(vinculos_val, mensajes_val, [], nombres_val);

            expect(resultado_val.mensajes.get(uuid_atleta)).toMatchObject([
                { id: 'm1', de: 'Carlos', texto: 'Primero', visto: true },
                { id: 'm2', de: 'Carlos', texto: 'Segundo', visto: false },
            ]);
        });

        // La app solo tiene mensajes coach → atleta; los del atleta (por ejemplo, de la semilla) no se muestran
        it('ignora los mensajes que escribe el atleta y los de vínculos ajenos', () =>
        {
            const mensajes_val = [
                { id: 'm1', vinculo_id: 'v1', autor_id: uuid_atleta, texto: 'Hola coach', leido_en: null, creado_en: '2026-01-15T10:00:00Z' },
                { id: 'm2', vinculo_id: 'v9', autor_id: uuid_coach, texto: 'Otro vínculo', leido_en: null, creado_en: '2026-01-15T10:00:00Z' },
            ];

            expect(comunicacion_desde_bd(vinculos_val, mensajes_val, [], nombres_val).mensajes.size).toBe(0);
        });

        it('agrupa las notas por atleta con el nombre del coach', () =>
        {
            const notas_val = [{ id: 'n1', vinculo_id: 'v1', atleta_id: uuid_atleta, coach_id: uuid_coach, ejercicio: 'Sentadilla', texto: 'Baja más la cadera', creado_en: '2026-01-15T10:00:00Z' }];

            expect(comunicacion_desde_bd(vinculos_val, [], notas_val, nombres_val).notas.get(uuid_atleta)).toMatchObject([{ id: 'n1', coach: 'Carlos', ejercicio: 'Sentadilla', texto: 'Baja más la cadera' }]);
        });
    });
});
