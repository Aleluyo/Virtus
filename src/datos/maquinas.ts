// IMPORTACIONES
import type { Implemento, PatronMovimiento } from '@/datos/figuras_maquinas'; // Movimiento e implemento de la figura animada

// TIPOS
export interface EjercicioMaquina
{
    nombre: string;
    series: number;
    reps: string;
    musculo: string;
    patron?: PatronMovimiento; // Movimiento que anima la figura; sin él se deduce del nombre
    implemento?: Implemento;
}

export interface Maquina
{
    nombre: string;
    uso: string;
    grupo: string;
    musculos: string[];
    ejercicios: EjercicioMaquina[];
    pasos: string[];
    errores: string[];
    seguridad: string[];
}

// VARIABLES
// Máquinas que reconoce el escáner (MACHINES de legacy, generado con un script)
export const maquinas: readonly Maquina[] = [
    {
        nombre: 'Prensa de piernas 45°',
        uso: 'la prensa de piernas 45°',
        grupo: 'Tren inferior',
        musculos: ['Cuádriceps', 'Glúteo', 'Isquios', 'Pantorrilla'],
        ejercicios: [
            { nombre: 'Prensa 45° clásica', series: 4, reps: '10–12', musculo: 'Cuádriceps', patron: 'empuje_piernas', implemento: 'maquina' },
            { nombre: 'Prensa con pies altos', series: 3, reps: '10–12', musculo: 'Glúteo / Isquios', patron: 'empuje_piernas', implemento: 'maquina' },
            { nombre: 'Elevación de talones', series: 4, reps: '15', musculo: 'Pantorrilla', patron: 'gemelos', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el respaldo para que tus rodillas formen unos 90° al bajar.', 'Coloca los pies a la anchura de los hombros, centrados en la plataforma.', 'Quita los seguros laterales antes de empezar la serie.', 'Baja controlado (2–3 s) sin despegar la espalda baja del respaldo.', 'Empuja con los talones sin bloquear las rodillas y vuelve a poner los seguros al terminar.'],
        errores: ['Despegar la espalda baja y la cadera del respaldo al bajar.', 'Bloquear las rodillas al final del empuje.', 'Dejar que las rodillas se vayan hacia dentro.'],
        seguridad: ['Coloca siempre los seguros laterales al terminar la serie.', 'No cargues más peso del que puedes controlar en todo el recorrido.'],
    },
    {
        nombre: 'Jalón al pecho',
        uso: 'el jalón al pecho',
        grupo: 'Espalda',
        musculos: ['Dorsal ancho', 'Bíceps', 'Trapecio inferior'],
        ejercicios: [
            { nombre: 'Jalón al pecho agarre ancho', series: 4, reps: '8–12', musculo: 'Dorsal ancho', patron: 'tiron_vertical', implemento: 'maquina' },
            { nombre: 'Jalón agarre cerrado', series: 3, reps: '10–12', musculo: 'Dorsal / Bíceps', patron: 'tiron_vertical', implemento: 'maquina' },
            { nombre: 'Jalón a una mano', series: 3, reps: '10', musculo: 'Dorsal ancho', patron: 'tiron_vertical', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el soporte de piernas para que los muslos queden fijos bajo la almohadilla.', 'Toma la barra un poco más ancha que los hombros.', 'Saca el pecho y inclina el torso ligeramente hacia atrás.', 'Lleva la barra a la clavícula con los codos hacia abajo y atrás.', 'Sube controlado hasta estirar los brazos sin que el peso te levante.'],
        errores: ['Balancear el torso para ayudarte con impulso.', 'Jalar la barra detrás de la nuca.', 'Encoger los hombros hacia las orejas.'],
        seguridad: ['Suelta la barra de forma controlada al terminar.', 'Evita cargas que te obliguen a despegarte del asiento.'],
    },
    {
        nombre: 'Press de pecho en máquina',
        uso: 'el press de pecho en máquina',
        grupo: 'Pecho',
        musculos: ['Pectoral', 'Tríceps', 'Deltoides anterior'],
        ejercicios: [
            { nombre: 'Press de pecho en máquina', series: 4, reps: '8–12', musculo: 'Pectoral', patron: 'empuje_horizontal', implemento: 'maquina' },
            { nombre: 'Press inclinado en máquina', series: 3, reps: '10–12', musculo: 'Pecho superior', patron: 'empuje_horizontal', implemento: 'maquina' },
            { nombre: 'Press a una mano', series: 3, reps: '10', musculo: 'Pectoral', patron: 'empuje_horizontal', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el asiento para que los agarres queden a la altura del pecho.', 'Apoya la espalda completa y junta las escápulas.', 'Toma los agarres con las muñecas rectas.', 'Empuja hacia delante sin despegar la espalda del respaldo.', 'Regresa lento hasta sentir el estiramiento del pecho.'],
        errores: ['Despegar los hombros del respaldo al empujar.', 'Bloquear los codos de golpe al final.', 'Rebotar el peso en la fase de regreso.'],
        seguridad: ['Ajusta el asiento antes de cargar peso.', 'Detén la serie si sientes dolor en el hombro.'],
    },
    {
        nombre: 'Aperturas en contractora',
        uso: 'las aperturas en contractora',
        grupo: 'Pecho',
        musculos: ['Pectoral', 'Deltoides anterior'],
        ejercicios: [
            { nombre: 'Aperturas en contractora', series: 3, reps: '12–15', musculo: 'Pectoral', patron: 'aperturas', implemento: 'maquina' },
            { nombre: 'Aperturas inversas', series: 3, reps: '15', musculo: 'Deltoides posterior', patron: 'aperturas', implemento: 'maquina' },
            { nombre: 'Aperturas a una mano', series: 3, reps: '12', musculo: 'Pectoral', patron: 'aperturas', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el asiento para que los brazos queden a la altura del pecho.', 'Apoya la espalda y mantén el pecho arriba.', 'Flexiona ligeramente los codos y mantenlos así todo el recorrido.', 'Junta los brazos al frente sin chocar las manos.', 'Regresa lento hasta abrir el pecho sin pasar la línea de los hombros.'],
        errores: ['Abrir demasiado y cargar el hombro.', 'Usar impulso del torso.', 'Convertir el movimiento en un press.'],
        seguridad: ['Empieza con poco peso para cuidar el hombro.', 'No fuerces el estiramiento al final del recorrido.'],
    },
    {
        nombre: 'Remo sentado en polea',
        uso: 'el remo sentado en polea',
        grupo: 'Espalda',
        musculos: ['Dorsal ancho', 'Romboides', 'Bíceps'],
        ejercicios: [
            { nombre: 'Remo agarre neutro', series: 4, reps: '10', musculo: 'Dorsal ancho', patron: 'tiron_horizontal', implemento: 'maquina' },
            { nombre: 'Remo agarre ancho', series: 3, reps: '12', musculo: 'Romboides', patron: 'tiron_horizontal', implemento: 'maquina' },
            { nombre: 'Remo a una mano', series: 3, reps: '10', musculo: 'Dorsal ancho', patron: 'tiron_horizontal', implemento: 'maquina' },
        ],
        pasos: ['Siéntate con las rodillas ligeramente flexionadas y los pies firmes en la plataforma.', 'Mantén el pecho arriba y la espalda neutra.', 'Tira hacia el abdomen llevando los codos atrás.', 'Haz una pausa de un segundo con las escápulas juntas.', 'Regresa controlado sin encorvarte.'],
        errores: ['Redondear la espalda al estirar.', 'Balancear el torso hacia atrás para jalar.', 'Subir los hombros hacia las orejas.'],
        seguridad: ['Mantén la espalda neutra durante toda la serie.', 'Suelta el peso de forma controlada al terminar.'],
    },
    {
        nombre: 'Extensión de cuádriceps',
        uso: 'la extensión de cuádriceps',
        grupo: 'Tren inferior',
        musculos: ['Cuádriceps'],
        ejercicios: [
            { nombre: 'Extensión de cuádriceps', series: 4, reps: '12–15', musculo: 'Cuádriceps', patron: 'extension_rodilla', implemento: 'maquina' },
            { nombre: 'Extensión a una pierna', series: 3, reps: '12', musculo: 'Cuádriceps', patron: 'extension_rodilla', implemento: 'maquina' },
            { nombre: 'Extensión con pausa', series: 3, reps: '10', musculo: 'Cuádriceps', patron: 'extension_rodilla', implemento: 'maquina' },
        ],
        pasos: ['Alinea la rodilla con el eje de giro de la máquina.', 'Ajusta el respaldo para que la espalda quede apoyada.', 'Coloca la almohadilla sobre los tobillos.', 'Extiende hasta casi bloquear la rodilla.', 'Baja en tres segundos sin dejar caer el peso.'],
        errores: ['Bloquear la rodilla con fuerza arriba.', 'Levantar la cadera del asiento.', 'Soltar el peso en la bajada.'],
        seguridad: ['Evita cargas altas si tienes molestia en la rodilla.', 'Controla siempre la fase de bajada.'],
    },
    {
        nombre: 'Curl femoral sentado',
        uso: 'el curl femoral sentado',
        grupo: 'Tren inferior',
        musculos: ['Isquiotibiales', 'Pantorrilla'],
        ejercicios: [
            { nombre: 'Curl femoral sentado', series: 4, reps: '10–12', musculo: 'Isquiotibiales', patron: 'flexion_rodilla', implemento: 'maquina' },
            { nombre: 'Curl a una pierna', series: 3, reps: '12', musculo: 'Isquiotibiales', patron: 'flexion_rodilla', implemento: 'maquina' },
            { nombre: 'Curl con pausa excéntrica', series: 3, reps: '10', musculo: 'Isquiotibiales', patron: 'flexion_rodilla', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el respaldo para que la rodilla quede alineada con el eje.', 'Pega la cadera al asiento y fija el muslo bajo la almohadilla.', 'Coloca el rodillo sobre la parte baja de las pantorrillas.', 'Flexiona llevando los talones hacia los glúteos.', 'Regresa controlado sin despegar la espalda.'],
        errores: ['Levantar la cadera del asiento al flexionar.', 'Usar impulso para subir el peso.', 'Acortar el recorrido.'],
        seguridad: ['Calienta antes de usar cargas pesadas.', 'Detén la serie si sientes un tirón en el isquio.'],
    },
    {
        nombre: 'Press de hombro en máquina',
        uso: 'el press de hombro en máquina',
        grupo: 'Hombro',
        musculos: ['Deltoides', 'Tríceps', 'Trapecio'],
        ejercicios: [
            { nombre: 'Press de hombro en máquina', series: 4, reps: '8–12', musculo: 'Deltoides', patron: 'empuje_vertical', implemento: 'maquina' },
            { nombre: 'Press unilateral', series: 3, reps: '10', musculo: 'Deltoides', patron: 'empuje_vertical', implemento: 'maquina' },
            { nombre: 'Elevaciones laterales en máquina', series: 3, reps: '12–15', musculo: 'Deltoides lateral', patron: 'elevacion_lateral', implemento: 'maquina' },
        ],
        pasos: ['Ajusta el asiento para que los agarres queden junto a los hombros.', 'Apoya la espalda y mantén el abdomen firme.', 'Empuja hacia arriba sin arquear la zona lumbar.', 'Estira sin bloquear los codos.', 'Baja hasta la altura de las orejas de forma controlada.'],
        errores: ['Arquear la espalda para subir más peso.', 'Bajar demasiado y cargar el hombro.', 'Empujar con las piernas.'],
        seguridad: ['Mantén el core activo durante toda la serie.', 'No uses cargas que te obliguen a arquear la espalda.'],
    },
    {
        nombre: 'Abductores en máquina',
        uso: 'los abductores en máquina',
        grupo: 'Tren inferior',
        musculos: ['Glúteo medio', 'Glúteo mayor'],
        ejercicios: [
            { nombre: 'Abducción en máquina', series: 3, reps: '15–20', musculo: 'Glúteo medio', patron: 'abduccion', implemento: 'maquina' },
            { nombre: 'Abducción con pausa', series: 3, reps: '12', musculo: 'Glúteo medio', patron: 'abduccion', implemento: 'maquina' },
            { nombre: 'Abducción inclinado hacia delante', series: 3, reps: '15', musculo: 'Glúteo mayor', patron: 'abduccion', implemento: 'maquina' },
        ],
        pasos: ['Siéntate con la espalda recta y apoyada.', 'Coloca las piernas contra las almohadillas.', 'Abre las piernas sin impulso.', 'Haz una pausa de un segundo con las piernas abiertas.', 'Regresa lento sin que las pesas se toquen.'],
        errores: ['Usar impulso del torso para abrir.', 'Dejar caer el peso al regresar.', 'Acortar el recorrido.'],
        seguridad: ['Ajusta el ancho inicial para no forzar la cadera.', 'Controla el regreso para cuidar las articulaciones.'],
    },
    {
        nombre: 'Máquina Smith',
        uso: 'la máquina Smith',
        grupo: 'Multiuso',
        musculos: ['Cuádriceps', 'Pectoral', 'Glúteo'],
        ejercicios: [
            { nombre: 'Sentadilla en Smith', series: 4, reps: '8–10', musculo: 'Cuádriceps', patron: 'sentadilla', implemento: 'maquina' },
            { nombre: 'Press de banca en Smith', series: 4, reps: '8–10', musculo: 'Pectoral', patron: 'empuje_horizontal', implemento: 'barra' },
            { nombre: 'Zancadas en Smith', series: 3, reps: '10', musculo: 'Glúteo', patron: 'sentadilla', implemento: 'maquina' },
        ],
        pasos: ['Ajusta los topes de seguridad a tu altura de trabajo.', 'Coloca la barra a la altura correcta antes de cargarla.', 'Ubica los pies ligeramente adelante de la barra.', 'Gira las manos para soltar el gancho y haz la serie controlada.', 'Vuelve a enganchar la barra al terminar.'],
        errores: ['Dejar los pies directamente bajo la barra.', 'No usar los topes de seguridad.', 'Bloquear las articulaciones al final.'],
        seguridad: ['Usa siempre los topes de seguridad.', 'Engancha la barra antes de soltar las manos.'],
    },
];
