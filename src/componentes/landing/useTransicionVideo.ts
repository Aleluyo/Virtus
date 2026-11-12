'use client';

// IMPORTACIONES
import { useEffect, useRef, useState } from 'react'; // Módulo visible y ciclo del motor
import { flushSync } from 'react-dom'; // El motor necesita el DOM actualizado al instante
import { useRouter } from 'next/navigation'; // Salida del último módulo
import { iniciar_motor_landing } from '@/componentes/landing/motor_landing'; // Portal y viaje en video
import type { MotorLanding } from '@/componentes/landing/motor_landing'; // API del motor
import type { ClaveModulo } from '@/datos/modulos_landing'; // Claves de módulo

// COMPONENTE PRINCIPAL
// Transición en video entre módulos: arranca el motor del portal al montar, lo limpia al desmontar
// y entrega el módulo visible y la función para viajar.
export function useTransicionVideo(ref_raiz: React.RefObject<HTMLElement | null>)
{
    const router = useRouter(); // Navegación al terminar el recorrido
    const ref_motor = useRef<MotorLanding | null>(null); // Motor en ejecución
    const [actual, set_actual] = useState<ClaveModulo>('fuerza'); // Módulo visible
    const ref_actual = useRef<ClaveModulo>('fuerza'); // Módulo pintado, para no forzar render dentro del efecto

    // Arranca el motor al montar y lo limpia al desmontar
    useEffect(() =>
    {
        if (!ref_raiz.current)
        {
            return;
        }

        const motor_val = iniciar_motor_landing({
            raiz: ref_raiz.current,
            al_cambiar_modulo: (clave_val) =>
            {
                // El primer pintado ocurre dentro de este efecto y repite el módulo inicial; flushSync no se permite ahí
                if (clave_val === ref_actual.current)
                {
                    return;
                }

                ref_actual.current = clave_val;
                flushSync(() => set_actual(clave_val));
            },
            al_terminal: () => router.push('/atleta/hyrox/resumen'),
        }); // Motor de la landing

        ref_motor.current = motor_val;

        return () => motor_val.limpiar();
    }, [ref_raiz, router]);

    // Viaja al módulo indicado, o al siguiente si no se indica
    function viajar(destino_val?: ClaveModulo)
    {
        ref_motor.current?.viajar(destino_val);
    }

    return { actual, viajar };
}
