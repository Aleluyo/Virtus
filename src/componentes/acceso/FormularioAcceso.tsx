'use client';

// IMPORTACIONES
import { useEffect, useLayoutEffect, useState } from 'react'; // Estado de los formularios y limpieza al ocultarse
import Image from 'next/image'; // Imagen optimizada
import Link from 'next/link'; // Navegación interna
import { useRouter, useSearchParams } from 'next/navigation'; // Modo y rol desde la URL
import clsx from 'clsx'; // Composición de clases condicionales
import AvisoEscritorio from '@/componentes/ui/AvisoEscritorio'; // Aviso bajo 1024 px
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Campos con etiqueta
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Opciones en píldora
import Marca from '@/componentes/ui/Marca'; // Logo
import Pestanas from '@/componentes/ui/Pestanas'; // Iniciar sesión / Crear cuenta
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { iniciar_sesion, registrar_atleta, registrar_coach } from '@/servicios/cuenta'; // Cuentas en Supabase
import type { ResultadoAcceso } from '@/servicios/cuenta'; // Resultado del login o registro
import { inicio_rol, validar_contrasena, validar_correo, validar_siguiente } from '@/lib/cuenta'; // Reglas de correo, contraseña y redirección
import { disciplinas, especialidades, niveles, objetivos } from '@/datos/plantillas_rutina'; // Opciones del onboarding
import type { Disciplina, Especialidad, ModoRutina, Nivel, Objetivo } from '@/tipos/dominio'; // Tipos del perfil

// TIPOS
type Modo = 'login' | 'registro';

// Mensaje bajo el formulario: error (por defecto) o confirmación
interface MensajeAcceso
{
    texto: string;
    error: boolean;
}

interface PropsMensajeFormulario
{
    mensaje: MensajeAcceso;
    titulo?: string;
}

// VARIABLES
// Opciones de rutinas: [valor, texto]
const opciones_rutina = [['plantilla', 'Usar la plantilla de VIRTUS'], ['propia', 'Personalizar mi plan']] as const;

// FUNCIONES
// Mensaje del formulario: los errores salen en un recuadro rojo con ícono y título para que no pasen desapercibidos
function MensajeFormulario({ mensaje, titulo }: PropsMensajeFormulario)
{
    const es_error = Boolean(mensaje.texto) && mensaje.error; // Hay un error que mostrar

    return (
        <p className={clsx('form-msg', es_error && 'is-error')} role="status" aria-live="polite">
            {es_error && titulo ? <strong className="form-msg-titulo">{titulo}</strong> : null}
            {mensaje.texto}
        </p>
    );
}

// COMPONENTE PRINCIPAL
// Acceso a la cuenta: iniciar sesión o crear cuenta en dos pasos (#auth de legacy)
export default function FormularioAcceso()
{
    const router = useRouter(); // Navegación
    const parametros_val = useSearchParams(); // ?modo=registro&rol=coach
    const modo_val: Modo = parametros_val.get('modo') === 'registro' ? 'registro' : 'login'; // Pestaña activa
    const [paso_val, set_paso_val] = useState(1); // Paso del registro
    const [mensaje_val, set_mensaje_val] = useState<MensajeAcceso>({ texto: '', error: true }); // Mensaje del formulario visible
    const [invalido_val, set_invalido_val] = useState(''); // Campo marcado en error
    const [enviando_val, set_enviando_val] = useState(false); // Esperando a Supabase
    const [login_val, set_login_val] = useState({ correo: '', contrasena: '' }); // Datos de inicio de sesión
    const [registro_val, set_registro_val] = useState({
        nombre: '',
        correo: '',
        contrasena: '',
        rol: parametros_val.get('rol') === 'coach' ? 'coach' : 'atleta',
        disciplina: 'Hipertrofia' as Disciplina,
        nivel: 'Intermedio' as Nivel,
        objetivo: 'Volumen' as Objetivo,
        rutina: 'plantilla' as ModoRutina,
        peso: '',
        estatura: '',
        especialidad: 'Fuerza' as Especialidad,
    }); // Datos del registro
    const es_coach = registro_val.rol === 'coach'; // Registro de coach

    // Activity conserva /acceso oculta: al salir (login, registro o navegación) se borran las contraseñas; el correo se queda
    useLayoutEffect(() =>
    {
        return () =>
        {
            set_login_val((previo_val) => ({ ...previo_val, contrasena: '' }));
            set_registro_val((previo_val) => ({ ...previo_val, contrasena: '' }));
        };
    }, []);

    // Título de la pestaña según el modo
    useEffect(() =>
    {
        document.title = modo_val === 'registro' ? 'VIRTUS — Crear cuenta' : 'VIRTUS — Iniciar sesión';
    }, [modo_val]);

    // Marca un campo con error y muestra el mensaje
    function marcar_error(campo_val: string, texto_val: string)
    {
        set_invalido_val(campo_val);
        set_mensaje_val({ texto: texto_val, error: true });
    }

    // Limpia el error al escribir
    function limpiar_error()
    {
        set_invalido_val('');
        set_mensaje_val({ texto: '', error: true });
    }

    // Props comunes de un input con error
    function props_campo(campo_val: string)
    {
        const invalido_campo = invalido_val === campo_val || (invalido_val === 'credenciales' && campo_val.startsWith('login_')); // ¿Este campo está en error?

        return { className: clsx('input', invalido_campo && 'is-invalid'), 'aria-invalid': invalido_campo || undefined };
    }

    // Cambia de pestaña y reinicia el registro al paso 1
    function cambiar_modo(modo_nuevo: string)
    {
        limpiar_error();
        set_paso_val(1);
        router.replace(modo_nuevo === 'registro' ? '/acceso?modo=registro' : '/acceso', { scroll: false });
    }

    // Abre la sesión y lleva a la página que pidió antes del login (?siguiente=, solo dentro de su rol) o a su área
    function entrar(rol_val: 'atleta' | 'coach')
    {
        router.replace(validar_siguiente(parametros_val.get('siguiente'), rol_val) ?? inicio_rol[rol_val]);
    }

    // Inicio de sesión
    async function manejar_login(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const correo_val = login_val.correo.trim().toLowerCase(); // Correo normalizado

        if (!validar_correo(correo_val))
        {
            marcar_error('login_correo', 'Escribe un correo válido.');

            return;
        }

        if (!login_val.contrasena)
        {
            marcar_error('login_contrasena', 'Escribe tu contraseña.');

            return;
        }

        set_enviando_val(true);

        const resultado_val = await iniciar_sesion(correo_val, login_val.contrasena); // Respuesta de Supabase

        set_enviando_val(false);

        if (resultado_val.estado === 'ok')
        {
            entrar(resultado_val.usuario.rol);

            return;
        }

        // Credenciales rechazadas: se marcan los dos campos, porque no se sabe cuál de los dos está mal
        if (resultado_val.estado === 'error')
        {
            marcar_error(resultado_val.error.campo === 'credenciales' ? 'credenciales' : '', resultado_val.error.mensaje);
        }
    }

    // Valida el paso 1 y avanza (si el correo ya existe, Supabase lo avisa al crear la cuenta)
    function continuar()
    {
        const correo_val = registro_val.correo.trim().toLowerCase(); // Correo normalizado
        const error_contrasena = validar_contrasena(registro_val.contrasena); // Primera regla que no cumple

        if (registro_val.nombre.trim().length < 2)
        {
            marcar_error('nombre', 'Escribe tu nombre.');

            return;
        }

        if (!validar_correo(correo_val))
        {
            marcar_error('correo', 'Escribe un correo válido, como nombre@correo.com.');

            return;
        }

        if (error_contrasena)
        {
            marcar_error('contrasena', error_contrasena);

            return;
        }

        limpiar_error();
        set_paso_val(2);
    }

    // Reacciona a la respuesta del registro: entra, pide confirmar el correo o muestra el error
    function atender_registro(resultado_val: ResultadoAcceso, nombre_val: string)
    {
        // Cuenta creada con sesión abierta
        if (resultado_val.estado === 'ok')
        {
            notificar(`Cuenta creada. Bienvenido, ${nombre_val.split(' ')[0]}.`);
            entrar(resultado_val.usuario.rol);

            return;
        }

        // Cuenta creada, falta confirmar el correo: pasa al login con el correo listo
        if (resultado_val.estado === 'confirmar_correo')
        {
            cambiar_modo('login');
            set_login_val({ correo: registro_val.correo.trim().toLowerCase(), contrasena: '' });
            set_mensaje_val({ texto: 'Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.', error: false });

            return;
        }

        // Error de correo o contraseña: regresa al paso 1 y marca el campo
        if (resultado_val.error.campo === 'correo' || resultado_val.error.campo === 'contrasena')
        {
            set_paso_val(1);
            marcar_error(resultado_val.error.campo, resultado_val.error.mensaje);

            return;
        }

        set_mensaje_val({ texto: resultado_val.error.mensaje, error: true });
    }

    // Crea la cuenta (Enter en el paso 1 solo avanza)
    async function manejar_registro(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        if (paso_val === 1)
        {
            continuar();

            return;
        }

        const base_val = { nombre: registro_val.nombre.trim(), correo: registro_val.correo.trim().toLowerCase(), contrasena: registro_val.contrasena }; // Datos de acceso

        // Coach
        if (es_coach)
        {
            set_enviando_val(true);
            atender_registro(await registrar_coach({ ...base_val, especialidad: registro_val.especialidad }), base_val.nombre);
            set_enviando_val(false);

            return;
        }

        const peso_val = parseFloat(registro_val.peso); // Peso capturado
        const estatura_val = parseInt(registro_val.estatura, 10); // Estatura capturada

        if (!(peso_val >= 30 && peso_val <= 250))
        {
            marcar_error('peso', 'Revisa tu peso (30 a 250 kg).');

            return;
        }

        if (!(estatura_val >= 120 && estatura_val <= 230))
        {
            marcar_error('estatura', 'Revisa tu estatura (120 a 230 cm).');

            return;
        }

        set_enviando_val(true);
        atender_registro(await registrar_atleta({ ...base_val, disciplina: registro_val.disciplina, nivel: registro_val.nivel, objetivo: registro_val.objetivo, rutina: registro_val.rutina, peso: peso_val, estatura: estatura_val }), base_val.nombre);
        set_enviando_val(false);
    }

    // Actualiza un campo del registro
    function cambiar_registro(campo_val: string, valor_val: string)
    {
        limpiar_error();
        set_registro_val({ ...registro_val, [campo_val]: valor_val });
    }

    return (
        <div className="zona-app">
            <AvisoEscritorio />
            <div className="auth" id="auth">
                <div className="auth-visual">
                    <Image src="/assets/imagenes/foto_10.png" alt="Atleta en sentadilla con barra frente a la cámara" fill priority sizes="55vw" />
                    <Marca />
                    <p className="auth-claim">Menos pantalla. <span>Más serie.</span></p>
                </div>
                <div className="auth-side">
                    <div className="auth-top"><Link href="/">Volver al inicio</Link></div>
                    <div className="auth-box">
                        <Pestanas
                            etiqueta_aria="Acceso a tu cuenta"
                            valor={modo_val}
                            al_cambiar={cambiar_modo}
                            opciones={[
                                { valor: 'login', texto: 'Iniciar sesión', id: 'tab-login', controla: 'login-form' },
                                { valor: 'registro', texto: 'Crear cuenta', id: 'tab-registro', controla: 'register-form' },
                            ]}
                        />

                        {modo_val === 'login' ? (
                            <form className="auth-form" id="login-form" noValidate onSubmit={manejar_login}>
                                <div><h1 className="h1">Bienvenido de vuelta.</h1></div>
                                <p className="lead">Necesitas una cuenta para entrar. Tu plan de hoy te está esperando.</p>
                                <CampoFormulario etiqueta="Correo electrónico">
                                    <input {...props_campo('login_correo')} name="email" type="email" autoComplete="email" placeholder="tu@correo.com" required value={login_val.correo} onChange={(evento_val) => { limpiar_error(); set_login_val({ ...login_val, correo: evento_val.target.value }); }} />
                                </CampoFormulario>
                                <CampoFormulario etiqueta="Contraseña">
                                    <input {...props_campo('login_contrasena')} name="password" type="password" autoComplete="current-password" placeholder="Tu contraseña" required value={login_val.contrasena} onChange={(evento_val) => { limpiar_error(); set_login_val({ ...login_val, contrasena: evento_val.target.value }); }} />
                                </CampoFormulario>
                                <MensajeFormulario mensaje={mensaje_val} titulo="No pudimos iniciar sesión" />
                                <Boton type="submit" ancho_completo disabled={enviando_val}>{enviando_val ? 'Entrando…' : 'Entrar'}</Boton>
                                <p className="switch-note">¿No tienes cuenta? <button type="button" onClick={() => cambiar_modo('registro')}>Crea una</button></p>
                            </form>
                        ) : (
                            <form className="auth-form" id="register-form" noValidate onSubmit={manejar_registro}>
                                <div className="steps-ind" aria-hidden="true"><i className="on" /><i className={clsx(paso_val === 2 && 'on')} /></div>

                                {paso_val === 1 ? (
                                    <div className="auth-form">
                                        <h1 className="h1">Crea tu cuenta.</h1>
                                        <p className="lead">Paso 1 de 2 · Tus datos de acceso. Necesitas una cuenta para usar VIRTUS.</p>
                                        <CampoFormulario etiqueta="Nombre">
                                            <input {...props_campo('nombre')} name="name" type="text" autoComplete="name" placeholder="Tu nombre" required value={registro_val.nombre} onChange={(evento_val) => cambiar_registro('nombre', evento_val.target.value)} />
                                        </CampoFormulario>
                                        <CampoFormulario etiqueta="Correo electrónico">
                                            <input {...props_campo('correo')} name="email" type="email" autoComplete="email" placeholder="tu@correo.com" required value={registro_val.correo} onChange={(evento_val) => cambiar_registro('correo', evento_val.target.value)} />
                                        </CampoFormulario>
                                        <CampoFormulario etiqueta="Contraseña">
                                            <input {...props_campo('contrasena')} name="password" type="password" autoComplete="new-password" placeholder="8+ caracteres, mayúscula, minúscula y número" minLength={8} required value={registro_val.contrasena} onChange={(evento_val) => cambiar_registro('contrasena', evento_val.target.value)} />
                                        </CampoFormulario>
                                        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                            <legend className="legend" style={{ marginBottom: 10 }}>Soy</legend>
                                            <GrupoPildoras nombre="role" opciones={[['atleta', 'Atleta'], ['coach', 'Coach']]} valor={registro_val.rol} al_cambiar={(valor_nuevo) => cambiar_registro('rol', valor_nuevo)} />
                                        </fieldset>
                                        <MensajeFormulario mensaje={mensaje_val} />
                                        <Boton ancho_completo onClick={continuar}>Continuar</Boton>
                                        <p className="switch-note">¿Ya tienes cuenta? <button type="button" onClick={() => cambiar_modo('login')}>Inicia sesión</button></p>
                                    </div>
                                ) : (
                                    <div className="auth-form">
                                        <h1 className="h1" id="reg2-h">{es_coach ? 'Cuéntanos cómo coacheas.' : 'Cuéntanos cómo entrenas.'}</h1>
                                        <p className="lead" id="reg2-lead">{es_coach ? 'Paso 2 de 2 · Con esto tus clientes te conocen.' : 'Paso 2 de 2 · Con esto armamos tu plan.'}</p>

                                        {es_coach ? (
                                            <div className="auth-form">
                                                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                                    <legend className="legend" style={{ marginBottom: 10 }}>Especialidad</legend>
                                                    <GrupoPildoras nombre="especialidad" opciones={especialidades} valor={registro_val.especialidad} al_cambiar={(valor_nuevo) => cambiar_registro('especialidad', valor_nuevo)} />
                                                </fieldset>
                                                <p className="muted small">Entrarás directo a tu panel de clientes: notificaciones, fotos de progreso, rutinas y pesos, videos y mensajes.</p>
                                            </div>
                                        ) : (
                                            <div className="auth-form">
                                                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                                    <legend className="legend" style={{ marginBottom: 10 }}>Disciplina principal</legend>
                                                    <GrupoPildoras nombre="disciplina" opciones={disciplinas} valor={registro_val.disciplina} al_cambiar={(valor_nuevo) => cambiar_registro('disciplina', valor_nuevo)} />
                                                </fieldset>
                                                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                                    <legend className="legend" style={{ marginBottom: 10 }}>Nivel</legend>
                                                    <GrupoPildoras nombre="nivel" opciones={niveles} valor={registro_val.nivel} al_cambiar={(valor_nuevo) => cambiar_registro('nivel', valor_nuevo)} />
                                                </fieldset>
                                                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                                    <legend className="legend" style={{ marginBottom: 10 }}>Objetivo</legend>
                                                    <GrupoPildoras nombre="objetivo" opciones={objetivos} valor={registro_val.objetivo} al_cambiar={(valor_nuevo) => cambiar_registro('objetivo', valor_nuevo)} />
                                                </fieldset>
                                                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                                                    <legend className="legend" style={{ marginBottom: 10 }}>¿Cómo quieres armar tu semana?</legend>
                                                    <GrupoPildoras nombre="rutina" opciones={opciones_rutina} valor={registro_val.rutina} al_cambiar={(valor_nuevo) => cambiar_registro('rutina', valor_nuevo)} />
                                                    <p className="muted small" style={{ marginTop: 8 }}>Con la plantilla, VIRTUS te asigna cada día. Si personalizas, tú creas tus splits y decides qué entrenar cada día. Puedes cambiarlo después en tu Perfil.</p>
                                                </fieldset>
                                                <div className="grid2">
                                                    <CampoFormulario etiqueta="Peso">
                                                        <ConUnidad unidad="kg"><input {...props_campo('peso')} name="peso" type="number" inputMode="decimal" min={30} max={250} step={0.1} placeholder="75" value={registro_val.peso} onChange={(evento_val) => cambiar_registro('peso', evento_val.target.value)} /></ConUnidad>
                                                    </CampoFormulario>
                                                    <CampoFormulario etiqueta="Estatura">
                                                        <ConUnidad unidad="cm"><input {...props_campo('estatura')} name="estatura" type="number" inputMode="numeric" min={120} max={230} step={1} placeholder="175" value={registro_val.estatura} onChange={(evento_val) => cambiar_registro('estatura', evento_val.target.value)} /></ConUnidad>
                                                    </CampoFormulario>
                                                </div>
                                            </div>
                                        )}

                                        <MensajeFormulario mensaje={mensaje_val} />
                                        <div className="form-foot">
                                            <Boton variante="fantasma" disabled={enviando_val} onClick={() => { limpiar_error(); set_paso_val(1); }}>Atrás</Boton>
                                            <Boton type="submit" disabled={enviando_val}>{enviando_val ? 'Creando cuenta…' : 'Crear cuenta'}</Boton>
                                        </div>
                                    </div>
                                )}
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
