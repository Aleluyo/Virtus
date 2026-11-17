'use client';

// IMPORTACIONES
import { useState } from 'react'; // Formularios
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Opciones en píldora
import Kpi, { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import FormularioCuenta from '@/componentes/perfil/FormularioCuenta'; // Ajustes de cuenta
import TarjetaPerfil from '@/componentes/perfil/TarjetaPerfil'; // Foto y datos
import { guardar_perfil_entrenamiento, useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión y perfil de entrenamiento
import { cambiar_plan_activo } from '@/servicios/entrenamiento'; // Cambio de plan activo
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { quitar_foto_progreso, registrar_medidas, subir_foto_progreso, validar_archivo_imagen } from '@/servicios/perfil'; // Medidas y fotos
import { calc_racha, plan_atleta } from '@/lib/calculos_entrenamiento'; // Racha y plan semanal
import { sesiones_de_disciplina } from '@/lib/disciplina'; // Solo la disciplina del atleta
import { fecha_de_clave, formatear_fecha, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { disciplinas, niveles, objetivos } from '@/datos/plantillas_rutina'; // Opciones del perfil
import type { AnguloFoto, Disciplina, ModoRutina, Nivel, Objetivo, Usuario } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const opciones_rutina = [['plantilla', 'Plantilla de VIRTUS'], ['propia', 'Personalizar mi plan']] as const; // Modo de rutinas
const angulos_foto: AnguloFoto[] = ['Frontal', 'Lateral', 'Espalda']; // Ángulos de las fotos

// COMPONENTE PRINCIPAL
// Perfil del atleta: métricas, pesajes, fotos de progreso y ajustes (athletePerfil de legacy)
export default function VistaPerfil()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const [medidas_val, set_medidas_val] = useState({ peso: '', estatura: '' }); // Nuevo pesaje
    const [error_medidas, set_error_medidas] = useState({ campo: '', mensaje: '' }); // Error de medidas
    const [angulo_val, set_angulo_val] = useState<AnguloFoto>('Frontal'); // Ángulo de la foto nueva
    const [error_foto, set_error_foto] = useState(''); // Error de la foto
    const [perfil_val, set_perfil_val] = useState<{ disciplina: Disciplina; nivel: Nivel; objetivo: Objetivo; rutina: ModoRutina } | null>(null); // Cambios de las píldoras

    if (!atleta_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo
    const elecciones_val = perfil_val ?? { disciplina: atleta.disciplina, nivel: atleta.nivel, objetivo: atleta.objetivo, rutina: atleta.rutina }; // Valores de las píldoras
    const historial_val = sesiones_de_disciplina(atleta.datos.historial, atleta.disciplina); // Sesiones de su disciplina
    const ultimo_mes = historial_val.filter((sesion_val) => fecha_de_clave(sesion_val.fecha) >= sumar_dias(hoy_val, -30)); // Últimos 30 días
    const fuerza_mes = ultimo_mes.filter((sesion_val) => sesion_val.tipo === 'Fuerza').length; // Entrenamientos de fuerza en 30 días
    const km_val = ultimo_mes.reduce((suma_val, sesion_val) => suma_val + (sesion_val.km ?? 0), 0); // Kilómetros en 30 días
    const imc_val = atleta.peso / Math.pow(atleta.estatura / 100, 2); // Índice de masa corporal
    const pesos_val = atleta.datos.pesos.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Pesajes recientes primero
    const primero_val = pesos_val[pesos_val.length - 1]; // Pesaje más antiguo
    const diferencia_val = primero_val ? atleta.peso - primero_val.kg : 0; // Cambio de peso
    const va_bien = atleta.objetivo === 'Definición' ? diferencia_val < 0 : diferencia_val > 0; // El cambio va con el objetivo
    const estatura_txt = medidas_val.estatura || String(atleta.estatura); // Estatura del formulario

    // Valida y registra peso y estatura
    function registrar(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const peso_val = parseFloat(medidas_val.peso); // Peso nuevo
        const estatura_val = parseInt(estatura_txt, 10); // Estatura

        if (medidas_val.peso && !(peso_val >= 30 && peso_val <= 250))
        {
            set_error_medidas({ campo: 'peso', mensaje: 'Revisa el peso (30 a 250 kg).' });

            return;
        }

        if (!(estatura_val >= 120 && estatura_val <= 230))
        {
            set_error_medidas({ campo: 'estatura', mensaje: 'Revisa la estatura (120 a 230 cm).' });

            return;
        }

        void registrar_medidas(peso_val || null, estatura_val);
        set_medidas_val({ peso: '', estatura: '' });
    }

    // Valida y sube una foto de progreso
    async function subir_foto(evento_val: React.ChangeEvent<HTMLInputElement>)
    {
        const archivo_val = evento_val.target.files?.[0]; // Foto elegida
        const mensaje_val = archivo_val ? validar_archivo_imagen(archivo_val) : ''; // Error

        set_error_foto(mensaje_val);

        if (!archivo_val || mensaje_val)
        {
            evento_val.target.value = '';

            return;
        }

        try
        {
            await subir_foto_progreso(archivo_val, angulo_val);
        }
        catch
        {
            set_error_foto('No se pudo leer la imagen.');
        }

        evento_val.target.value = '';
    }

    // Cambios extra del formulario de cuenta: disciplina, nivel, objetivo y rutinas
    function guardar_perfil(usuario_val: Usuario)
    {
        if (usuario_val.rol === 'atleta')
        {
            // El modo de rutina también va a Supabase; si no se guarda allá, al volver a entrar regresaría al anterior
            if (usuario_val.rutina !== elecciones_val.rutina)
            {
                cambiar_plan_activo(elecciones_val.rutina).then((correcto_val) =>
                {
                    if (!correcto_val)
                    {
                        notificar('No se pudo guardar el modo de rutinas en la nube.', 'aviso');
                    }
                });
            }

            // Disciplina, nivel y objetivo también van a Supabase; la disciplina decide qué módulo ve
            if (usuario_val.disciplina !== elecciones_val.disciplina || usuario_val.nivel !== elecciones_val.nivel || usuario_val.objetivo !== elecciones_val.objetivo)
            {
                guardar_perfil_entrenamiento(elecciones_val.disciplina, elecciones_val.nivel, elecciones_val.objetivo).then((correcto_val) =>
                {
                    if (!correcto_val)
                    {
                        notificar('No se pudo guardar tu disciplina, nivel u objetivo en la nube.', 'aviso');
                    }
                });
            }

            Object.assign(usuario_val, elecciones_val);
        }
    }

    return (
        <>
            <EncabezadoVista antetitulo="Perfil" titulo="Tu cuenta." />
            <div className="stack">
                <TarjetaPerfil
                    nombre={atleta.nombre}
                    correo={atleta.correo}
                    foto={atleta.foto}
                    etiquetas={[{ texto: atleta.disciplina, destacada: true }, { texto: atleta.nivel }, { texto: atleta.objetivo }, { texto: atleta.rutina === 'propia' ? 'Rutinas propias' : 'Plantillas VIRTUS' }]}
                />
                <RejillaKpi columnas={3}>
                    {atleta.disciplina === 'Hipertrofia' ? <Kpi etiqueta="Racha" valor={calc_racha(historial_val, plan_atleta(atleta), hoy_val)} unidad="días" nota="Los días de descanso no la rompen." /> : null}
                    <Kpi etiqueta="Sesiones totales" valor={historial_val.length} nota={`Desde ${formatear_fecha(atleta.creado)}`} />
                    {atleta.disciplina === 'Hipertrofia' ? <Kpi etiqueta="Fuerza · 30 días" valor={fuerza_mes} unidad="sesiones" /> : null}
                    {atleta.disciplina === 'Running' ? <Kpi etiqueta="Kilómetros · 30 días" valor={formatear_numero(km_val, 1)} unidad="km" /> : null}
                    {atleta.disciplina === 'HYROX' ? <Kpi etiqueta="HYROX · 30 días" valor={ultimo_mes.length} unidad="sesiones" /> : null}
                </RejillaKpi>
                <div className="two-col">
                    <section className="card">
                        <p className="card-t">Métricas corporales</p>
                        <div className="body-grid">
                            <Kpi etiqueta="Peso" valor={formatear_numero(atleta.peso, 1)} unidad="kg" nota={diferencia_val ? `${diferencia_val > 0 ? '+' : '−'}${formatear_numero(Math.abs(diferencia_val), 1)} kg en ${pesos_val.length - 1} semanas` : 'Sin cambios'} nota_destacada={va_bien} />
                            <Kpi etiqueta="Estatura" valor={atleta.estatura} unidad="cm" />
                            <Kpi etiqueta="IMC" valor={formatear_numero(imc_val, 1)} nota="Referencia general" />
                        </div>
                        <form className="log-form" id="weight-form" noValidate style={{ marginTop: 20 }} onSubmit={registrar}>
                            <div className="grid2">
                                <CampoFormulario etiqueta="Nuevo peso">
                                    <ConUnidad unidad="kg"><input className={clsx('input', error_medidas.campo === 'peso' && 'is-invalid')} aria-invalid={error_medidas.campo === 'peso' || undefined} name="peso" type="number" step="0.1" min="30" max="250" inputMode="decimal" placeholder={formatear_numero(atleta.peso, 1)} value={medidas_val.peso} onChange={(evento_val) => { set_error_medidas({ campo: '', mensaje: '' }); set_medidas_val({ ...medidas_val, peso: evento_val.target.value }); }} /></ConUnidad>
                                </CampoFormulario>
                                <CampoFormulario etiqueta="Estatura">
                                    <ConUnidad unidad="cm"><input className={clsx('input', error_medidas.campo === 'estatura' && 'is-invalid')} aria-invalid={error_medidas.campo === 'estatura' || undefined} name="estatura" type="number" min="120" max="230" inputMode="numeric" value={estatura_txt} onChange={(evento_val) => { set_error_medidas({ campo: '', mensaje: '' }); set_medidas_val({ ...medidas_val, estatura: evento_val.target.value }); }} /></ConUnidad>
                                </CampoFormulario>
                            </div>
                            <p className="form-msg" role="status" aria-live="polite">{error_medidas.mensaje}</p>
                            <Boton variante="fantasma" chico type="submit" style={{ width: 'max-content' }}>Registrar medidas</Boton>
                        </form>
                    </section>
                    <section className="card">
                        <p className="card-t">Pesajes</p>
                        <ul className="weights">{pesos_val.map((pesaje_val) => <li key={pesaje_val.fecha}><span>{formatear_fecha(pesaje_val.fecha)}</span><span>{formatear_numero(pesaje_val.kg, 1)} kg</span></li>)}</ul>
                    </section>
                </div>
                <section className="card">
                    <p className="card-t">Fotos de progreso</p>
                    <p className="muted small" style={{ margin: '0 0 14px' }}>Súbelas cada pocas semanas. Tu coach las ve en tu ficha.</p>
                    <div className="row wrap" style={{ marginBottom: 16 }}>
                        <span className="select-wrap" style={{ minWidth: 150 }}>
                            <select className="input" id="ph-angle" aria-label="Ángulo de la foto" style={{ height: 38 }} value={angulo_val} onChange={(evento_val) => set_angulo_val(evento_val.target.value as AnguloFoto)}>
                                {angulos_foto.map((angulo_item) => <option key={angulo_item}>{angulo_item}</option>)}
                            </select>
                        </span>
                        <label className="btn btn-ghost btn-sm photo-btn">Subir foto<input type="file" accept="image/jpeg,image/png,image/webp" id="ph-input" aria-label="Subir foto de progreso" onChange={subir_foto} /></label>
                    </div>
                    <p className="form-msg" id="ph-msg" role="status" aria-live="polite">{error_foto}</p>
                    {atleta.datos.fotos.length ? (
                        <div className="photos">
                            {atleta.datos.fotos.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)).map((foto_val) => (
                                <figure key={foto_val.id}>
                                    {/* Data URL local o imagen de ejemplo; next/image no aporta nada aquí */}
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={foto_val.src} alt={`Foto ${foto_val.angulo.toLowerCase()}`} />
                                    <figcaption>{foto_val.angulo} ({formatear_fecha(foto_val.fecha)})</figcaption>
                                    <button type="button" className="link-btn small del" onClick={() => quitar_foto_progreso(foto_val.id)}>Quitar</button>
                                </figure>
                            ))}
                        </div>
                    ) : <p className="empty" style={{ padding: 0 }}>Aún no has subido fotos.</p>}
                </section>
                <FormularioCuenta usuario={atleta} mutador_extra={guardar_perfil}>
                    <div className="field"><span className="legend">Disciplina principal</span><GrupoPildoras nombre="disciplina" opciones={disciplinas} valor={elecciones_val.disciplina} al_cambiar={(valor_nuevo) => set_perfil_val({ ...elecciones_val, disciplina: valor_nuevo as Disciplina })} /></div>
                    <div className="field"><span className="legend">Nivel</span><GrupoPildoras nombre="nivel" opciones={niveles} valor={elecciones_val.nivel} al_cambiar={(valor_nuevo) => set_perfil_val({ ...elecciones_val, nivel: valor_nuevo as Nivel })} /></div>
                    <div className="field"><span className="legend">Objetivo</span><GrupoPildoras nombre="objetivo" opciones={objetivos} valor={elecciones_val.objetivo} al_cambiar={(valor_nuevo) => set_perfil_val({ ...elecciones_val, objetivo: valor_nuevo as Objetivo })} /></div>
                    <div className="field"><span className="legend">Rutinas</span><GrupoPildoras nombre="rutina" opciones={opciones_rutina} valor={elecciones_val.rutina} al_cambiar={(valor_nuevo) => set_perfil_val({ ...elecciones_val, rutina: valor_nuevo as ModoRutina })} /></div>
                </FormularioCuenta>
            </div>
        </>
    );
}

