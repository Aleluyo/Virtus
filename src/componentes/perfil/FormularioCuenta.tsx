'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import { useRouter } from 'next/navigation'; // Salida a /acceso
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario from '@/componentes/ui/CampoFormulario'; // Campos
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { cerrar_sesion, eliminar_cuenta, guardar_ajustes_cuenta } from '@/servicios/cuenta'; // Cuenta
import type { Usuario } from '@/tipos/dominio'; // Usuario

// TIPOS
interface PropsFormularioCuenta
{
    usuario: Usuario;
    mutador_extra?: (usuario_val: Usuario) => void;
    children?: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Ajustes de cuenta: nombre, campos extra, cambio de contraseña, cerrar sesión y eliminar cuenta (settings-form de legacy)
export default function FormularioCuenta({ usuario, mutador_extra, children }: PropsFormularioCuenta)
{
    const router = useRouter(); // Navegación
    const [nombre_val, set_nombre_val] = useState(usuario.nombre); // Nombre
    const [actual_val, set_actual_val] = useState(''); // Contraseña actual
    const [nueva_val, set_nueva_val] = useState(''); // Contraseña nueva
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Valida y guarda
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const resultado_val = await guardar_ajustes_cuenta(nombre_val.trim(), actual_val, nueva_val, mutador_extra); // Error o null

        if (resultado_val)
        {
            set_error_val(resultado_val);

            return;
        }

        set_actual_val('');
        set_nueva_val('');
        notificar('Cambios guardados');
    }

    // Cierra la sesión (también en Supabase) y vuelve al acceso
    async function salir()
    {
        await cerrar_sesion();
        router.replace('/acceso');
    }

    // Borra la cuenta tras confirmar
    function borrar()
    {
        if (confirm('¿Eliminar tu cuenta y todos tus datos de este navegador?'))
        {
            eliminar_cuenta();
            router.replace('/acceso');
        }
    }

    // Props de un input que puede marcarse con error
    function props_campo(campo_val: string)
    {
        return { className: clsx('input', error_val.campo === campo_val && 'is-invalid'), 'aria-invalid': error_val.campo === campo_val || undefined };
    }

    return (
        <form className="card log-form" id="settings-form" noValidate onSubmit={manejar_envio} onInput={() => set_error_val({ campo: '', mensaje: '' })}>
            <p className="card-t" style={{ margin: 0 }}>Ajustes de cuenta</p>
            <div className="grid2">
                <CampoFormulario etiqueta="Nombre">
                    <input {...props_campo('nombre')} name="name" type="text" autoComplete="name" value={nombre_val} onChange={(evento_val) => set_nombre_val(evento_val.target.value)} />
                </CampoFormulario>
                <label className="field">
                    <span>Correo electrónico</span>
                    <input className="input" type="email" value={usuario.correo} disabled aria-describedby="mail-note" />
                    <span className="muted small" id="mail-note">El correo identifica tu cuenta y no se puede cambiar.</span>
                </label>
            </div>
            {children}
            <div className="grid2">
                <CampoFormulario etiqueta="Contraseña actual">
                    <input {...props_campo('actual')} name="old" type="password" autoComplete="current-password" placeholder="Solo si quieres cambiarla" value={actual_val} onChange={(evento_val) => set_actual_val(evento_val.target.value)} />
                </CampoFormulario>
                <CampoFormulario etiqueta="Nueva contraseña">
                    <input {...props_campo('nueva')} name="new" type="password" autoComplete="new-password" placeholder="8+ caracteres, mayúscula, minúscula y número" value={nueva_val} onChange={(evento_val) => set_nueva_val(evento_val.target.value)} />
                </CampoFormulario>
            </div>
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
            <div className="row wrap between">
                <Boton type="submit">Guardar cambios</Boton>
                <div className="row wrap">
                    <Boton variante="fantasma" onClick={salir}>Cerrar sesión</Boton>
                    <Boton variante="fantasma" className="danger" onClick={borrar}>Eliminar cuenta</Boton>
                </div>
            </div>
        </form>
    );
}
