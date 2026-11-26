// IMPORTACIONES
import { metas_iniciales } from '@/lib/calculos_running'; // Metas de inicio de Running
import { crear_id } from '@/lib/numeros'; // Ids locales
import type { DatosAtleta, RegistroPeso, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
type PerfilAtleta = Omit<UsuarioAtleta, 'datos'>;

// FUNCIONES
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
