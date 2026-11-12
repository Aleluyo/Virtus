// IMPORTACIONES
import { factores_nivel, notas_demo } from '@/datos/plantillas_rutina'; // Plantillas y notas de ejemplo
import { simulacros_semilla } from '@/datos/estaciones_hyrox'; // Simulacros del dashboard HYROX
import { fotos_demo } from '@/datos/atletas_demo'; // Fotos de progreso de ejemplo
import { crear_simulacro } from '@/lib/calculos_hyrox'; // Fábrica de simulacros
import { dia_plan, ejercicios_para, ultima_vez_inicial } from '@/lib/calculos_entrenamiento'; // Plan y plantillas
import { calc_calorias, metas_iniciales, tipo_desde_titulo } from '@/lib/calculos_running'; // Running
import { clave_fecha, dias_entre, fecha_de_clave, sumar_dias } from '@/lib/fechas'; // Fechas
import { crear_aleatorio, crear_id, redondear_2_5 } from '@/lib/numeros'; // Azar con semilla e ids
import type { AnguloFoto, Carrera, DatosAtleta, EjercicioRegistrado, RecordPersonal, RegistroPeso, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
type PerfilAtleta = Omit<UsuarioAtleta, 'datos'>;

// FUNCIONES
// Detalle serie por serie de las sesiones de fuerza generadas (ensureExDetails de legacy)
function detallar_sesiones_fuerza(atleta_val: PerfilAtleta, historial_val: SesionHistorial[], hoy_val: Date)
{
    // Cada sesión de fuerza sin ejercicios
    for (const sesion_val of historial_val)
    {
        if (sesion_val.tipo !== 'Fuerza' || sesion_val.ejercicios)
        {
            continue;
        }

        const base_val = ejercicios_para(sesion_val.titulo, atleta_val.disciplina, atleta_val.nivel); // Ejercicios de la plantilla
        const azar_val = crear_aleatorio(atleta_val.correo + sesion_val.fecha + sesion_val.titulo); // Azar de esa sesión
        const semanas_val = Math.max(0, dias_entre(fecha_de_clave(sesion_val.fecha), hoy_val) / 7); // Antigüedad en semanas

        sesion_val.ejercicios = base_val.map((ejercicio_val): EjercicioRegistrado =>
        {
            const asignado_val = Math.max(0, redondear_2_5(ejercicio_val.peso * (1 - 0.012 * semanas_val))); // Carga de esa semana
            const series_val = Array.from({ length: ejercicio_val.series }, () =>
            {
                const logrado_val = azar_val() < 0.78; // Cumplió la serie

                return {
                    peso_asignado: asignado_val,
                    peso: logrado_val ? asignado_val : Math.max(0, asignado_val - 2.5),
                    reps: logrado_val ? ejercicio_val.reps : Math.max(1, ejercicio_val.reps - 1 - Math.floor(azar_val() * 2)),
                };
            }); // Series simuladas
            const todo_cumplido = series_val.every((serie_val) => serie_val.peso >= asignado_val && serie_val.reps >= ejercicio_val.reps); // Sin fallos
            const resultado_val: EjercicioRegistrado = {
                nombre: ejercicio_val.nombre,
                series_hechas: series_val.length,
                reps: Math.round(series_val.reduce((suma_val, serie_val) => suma_val + serie_val.reps, 0) / series_val.length),
                peso: Math.max(...series_val.map((serie_val) => serie_val.peso)),
                peso_asignado: asignado_val,
                reps_objetivo: String(ejercicio_val.reps),
                series: series_val,
            }; // Ejercicio registrado

            // Algunas series fallidas llevan una nota
            if (!(todo_cumplido || azar_val() < 0.4))
            {
                resultado_val.nota = notas_demo[Math.floor(azar_val() * notas_demo.length)];
            }

            return resultado_val;
        });
    }
}

// Historial de 150 a 21 días atrás con carreras del plan (primera parte de ensureRun de legacy)
function agregar_carreras_antiguas(atleta_val: PerfilAtleta, carreras_val: Omit<Carrera, 'id' | 'tipo' | 'calorias' | 'calorias_auto' | 'notas'>[], historial_val: SesionHistorial[], hoy_val: Date)
{
    const azar_val = crear_aleatorio(atleta_val.correo + ':run'); // Azar de las carreras
    const factor_val = factores_nivel[atleta_val.nivel] || 1; // Nivel del atleta

    // Un día a la vez, del más antiguo al más reciente
    for (let dias_val = 150; dias_val >= 21; dias_val--)
    {
        const fecha_val = sumar_dias(hoy_val, -dias_val); // Día generado
        const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, fecha_val); // Lo que tocaba ese día

        if (tipo_val !== 'running' || azar_val() < 0.18)
        {
            continue;
        }

        const km_val = Number((/Tirada/.test(titulo_val) ? 12 + azar_val() * 3 : /Series/.test(titulo_val) ? 6 + azar_val() : 5 + azar_val() * 3).toFixed(1)); // Distancia
        const ritmo_val = Math.round((330 - azar_val() * 25) / Math.sqrt(factor_val) * (1 + dias_val / 150 * 0.07)); // Más lento hace más tiempo
        const carrera_val = { fecha: clave_fecha(fecha_val), km: km_val, tiempo_seg: Math.round(km_val * ritmo_val), pulso: 148 + Math.floor(azar_val() * 14), titulo: titulo_val, sensaciones: 6 + Math.floor(azar_val() * 4) }; // Carrera generada

        carreras_val.push(carrera_val);
        historial_val.push({ fecha: carrera_val.fecha, tipo: 'Running', titulo: titulo_val, duracion_min: Math.round(carrera_val.tiempo_seg / 60), km: km_val, tiempo_seg: carrera_val.tiempo_seg, pulso: carrera_val.pulso, sensaciones: carrera_val.sensaciones });
    }
}

// Datos de un atleta real recién registrado: solo sus pesajes y las metas de inicio.
// Sin "última vez": cada ejercicio toma la carga sugerida por su plan hasta que registre una sesión.
export function crear_datos_vacios(atleta_val: PerfilAtleta, pesos_val: RegistroPeso[]): DatosAtleta
{
    return {
        historial: [],
        carreras: [],
        simulacros: [],
        records: [],
        videos: [],
        pesos: pesos_val,
        fotos: [],
        mensajes: [],
        ultima_vez: {},
        rutinas: [],
        plan_carreras: [],
        metas_carrera: metas_iniciales(atleta_val.disciplina, [], crear_id),
    };
}

// Datos iniciales de un atleta de ejemplo: 20 días de historial, carreras, récords, videos, pesajes y simulacros (seed + migrate + ensureRun de legacy)
export function crear_datos_atleta(atleta_val: PerfilAtleta, hoy_val: Date): DatosAtleta
{
    const azar_val = crear_aleatorio(atleta_val.correo); // Azar del atleta
    const factor_val = factores_nivel[atleta_val.nivel] || 1; // Nivel del atleta
    const historial_val: SesionHistorial[] = []; // Sesiones
    const carreras_base: Omit<Carrera, 'id' | 'tipo' | 'calorias' | 'calorias_auto' | 'notas'>[] = []; // Carreras sin completar

    // Últimos 20 días según el plan, con algunos días saltados
    for (let dias_val = 20; dias_val >= 1; dias_val--)
    {
        const fecha_val = sumar_dias(hoy_val, -dias_val); // Día generado
        const clave_val = clave_fecha(fecha_val); // Clave del día
        const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, fecha_val); // Lo que tocaba

        if (tipo_val === 'descanso' || azar_val() < 0.14)
        {
            continue;
        }

        const sensaciones_val = 6 + Math.floor(azar_val() * 4); // Sensaciones de 6 a 9

        // Fuerza
        if (tipo_val === 'fuerza')
        {
            historial_val.push({
                fecha: clave_val,
                tipo: 'Fuerza',
                titulo: titulo_val,
                duracion_min: 48 + Math.floor(azar_val() * 16),
                volumen: Math.round((6800 + azar_val() * 2600) * factor_val),
                series: 20 + Math.floor(azar_val() * 5),
                sensaciones: sensaciones_val,
                molestia: Math.floor(azar_val() * 3),
                pump: 5 + Math.floor(azar_val() * 5),
            });
        }
        else if (tipo_val === 'running')
        {
            const km_val = Number((/Tirada/.test(titulo_val) ? 13 + azar_val() * 2 : /Series/.test(titulo_val) ? 6 + azar_val() : 5 + azar_val() * 3).toFixed(1)); // Distancia
            const ritmo_val = Math.round((330 - azar_val() * 25) / Math.sqrt(factor_val)); // Segundos por km
            const tiempo_val = Math.round(km_val * ritmo_val); // Tiempo total
            const pulso_val = 148 + Math.floor(azar_val() * 14); // Pulso medio

            carreras_base.push({ fecha: clave_val, km: km_val, tiempo_seg: tiempo_val, pulso: pulso_val, titulo: titulo_val, sensaciones: sensaciones_val });
            historial_val.push({ fecha: clave_val, tipo: 'Running', titulo: titulo_val, duracion_min: Math.round(tiempo_val / 60), km: km_val, tiempo_seg: tiempo_val, pulso: pulso_val, sensaciones: sensaciones_val });
        }
        else
        {
            const tiempo_val = Math.round((2400 + azar_val() * 600) / factor_val); // Duración del bloque HYROX

            historial_val.push({ fecha: clave_val, tipo: 'HYROX', titulo: titulo_val, duracion_min: Math.round(tiempo_val / 60) + 15, tiempo_seg: tiempo_val, sensaciones: sensaciones_val });
        }
    }

    // Legacy generaba aquí 3 simulacros con el mismo azar; se consume igual para que los récords salgan idénticos
    for (let indice_val = 0; indice_val < 3 * 16; indice_val++)
    {
        azar_val();
    }

    // Récord con la marca anterior al 96 % y una fecha de las últimas 5 semanas
    function crear_record(nombre_val: string, valor_val: number): RecordPersonal
    {
        return { nombre: nombre_val, valor: valor_val, previo: redondear_2_5(valor_val * 0.96), fecha: clave_fecha(sumar_dias(hoy_val, -Math.floor(5 + azar_val() * 30))) };
    }

    const records_val = [
        crear_record('Press banca inclinado', redondear_2_5(85 * factor_val)),
        crear_record('Sentadilla trasera', redondear_2_5(120 * factor_val)),
        crear_record('Peso muerto rumano', redondear_2_5(130 * factor_val)),
        crear_record('Press militar', redondear_2_5(52.5 * factor_val)),
        crear_record('Remo con barra', redondear_2_5(75 * factor_val)),
        crear_record('Prensa de pierna 45°', redondear_2_5(220 * factor_val)),
    ]; // Récords de fuerza

    detallar_sesiones_fuerza(atleta_val, historial_val, hoy_val);
    agregar_carreras_antiguas(atleta_val, carreras_base, historial_val, hoy_val);

    // Completa cada carrera y la enlaza con su sesión del historial
    const carreras_val: Carrera[] = carreras_base.map((base_val) =>
    {
        const carrera_val: Carrera = { ...base_val, id: crear_id('r'), tipo: tipo_desde_titulo(base_val.titulo), calorias: calc_calorias(base_val.km, atleta_val.peso), calorias_auto: true, notas: '' }; // Carrera completa
        const sesion_val = historial_val.find((sesion_item) => sesion_item.tipo === 'Running' && !sesion_item.id_carrera && sesion_item.fecha === carrera_val.fecha && sesion_item.km === carrera_val.km); // Sesión de esa carrera

        if (sesion_val)
        {
            sesion_val.id_carrera = carrera_val.id;
        }

        return carrera_val;
    });

    return {
        historial: historial_val,
        carreras: carreras_val,
        simulacros: simulacros_semilla.map((semilla_val, indice_val) => crear_simulacro({ ...semilla_val, id: crear_id('s'), fecha: clave_fecha(sumar_dias(hoy_val, -3 - 14 * indice_val)), categoria: 'Open' as const })),
        records: records_val,
        videos: [
            { id: 'v1', fecha: clave_fecha(sumar_dias(hoy_val, -9)), ejercicio: 'Sentadilla trasera', peso: redondear_2_5(110 * factor_val), reps: 5, estado: 'Calificado', calificacion: 4, comentarios: [['0:03', 'Buena profundidad, mantén el pecho arriba.'], ['0:07', 'Rodillas hacia dentro al subir.']], imagen: '/assets/imagenes/foto_10.png', visto: true, coach: 'Coach VIRTUS' },
            { id: 'v2', fecha: clave_fecha(sumar_dias(hoy_val, -5)), ejercicio: 'Press banca inclinado', peso: redondear_2_5(75 * factor_val), reps: 8, estado: 'Calificado', calificacion: 3, comentarios: [['0:02', 'Codos muy abiertos en la bajada.'], ['0:05', 'Escápulas juntas antes de empujar.']], imagen: null, visto: true, coach: 'Coach VIRTUS' },
            { id: 'v3', fecha: clave_fecha(sumar_dias(hoy_val, -1)), ejercicio: 'Peso muerto rumano', peso: redondear_2_5(90 * factor_val), reps: 10, nota: 'Siento tensión en la zona lumbar.', estado: 'Pendiente', calificacion: 0, comentarios: [], imagen: null, visto: true },
        ],
        pesos: [4, 3, 2, 1, 0].map((semanas_val) => ({ fecha: clave_fecha(sumar_dias(hoy_val, -semanas_val * 7)), kg: Number((atleta_val.peso + semanas_val * 0.3 * (atleta_val.objetivo === 'Definición' ? 1 : -1)).toFixed(1)) })),
        fotos: atleta_val.demo ? fotos_demo.map(([dias_val, angulo_val, src_val], indice_val) => ({ id: 'p' + (indice_val + 1), fecha: clave_fecha(sumar_dias(hoy_val, -dias_val)), angulo: angulo_val as AnguloFoto, src: src_val })) : [],
        mensajes: [],
        ultima_vez: ultima_vez_inicial(atleta_val.disciplina, atleta_val.nivel),
        rutinas: [],
        plan_carreras: [],
        metas_carrera: metas_iniciales(atleta_val.disciplina, carreras_val, crear_id),
    };
}
