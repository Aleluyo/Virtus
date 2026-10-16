'use client';

// IMPORTACIONES
import { useState } from 'react'; // Valores de los controles de ejemplo
import Avatar from '@/componentes/ui/Avatar'; // Foto o iniciales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Borrar en dos pasos
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import CasillaSerie from '@/componentes/ui/CasillaSerie'; // Marcar serie
import ChipUsuario from '@/componentes/ui/ChipUsuario'; // Chip del usuario
import Contador from '@/componentes/ui/Contador'; // − / +
import Deslizador from '@/componentes/ui/Deslizador'; // Rango 0–10
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Mensaje sin datos
import Etiqueta from '@/componentes/ui/Etiqueta'; // Tag
import GrupoChips from '@/componentes/ui/GrupoChips'; // Filtros
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Radios en píldora
import Isotipo from '@/componentes/ui/Isotipo'; // Símbolo
import Kpi, { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import Marca from '@/componentes/ui/Marca'; // Logo
import Medidor from '@/componentes/ui/Medidor'; // Barra de avance
import Modal from '@/componentes/ui/Modal'; // Diálogo
import NavegacionLateral from '@/componentes/ui/NavegacionLateral'; // Menú lateral
import Notificacion from '@/componentes/ui/Notificacion'; // Toast
import Pestanas from '@/componentes/ui/Pestanas'; // Pestañas
import Tarjeta from '@/componentes/ui/Tarjeta'; // Tarjeta
import TarjetaRecord from '@/componentes/ui/TarjetaRecord'; // Récord
import { notificar } from '@/estado/useNotificacion'; // Disparar el toast
import '@/estilos/app.css'; // Estilos de la App

// TIPOS
interface PropsBloque
{
    titulo: string;
    children: React.ReactNode;
}

// VARIABLES
// Menú de ejemplo con separador y contador
const secciones_ejemplo = [
    { href: '/sistema-diseno', etiqueta: 'Sistema de diseño' },
    { href: '/atleta/hoy', etiqueta: 'Hoy' },
    { href: '/coach/bandeja', etiqueta: 'Bandeja', contador: 3 },
    { href: '/atleta/perfil', etiqueta: 'Perfil', separador_antes: true },
];

// FUNCIONES
// Bloque con título del catálogo
function Bloque({ titulo, children }: PropsBloque)
{
    return (
        <section className="card">
            <p className="card-t">{titulo}</p>
            {children}
        </section>
    );
}

// COMPONENTE PRINCIPAL
// Catálogo de src/componentes/ui con sus variantes y estados (hover y foco se prueban con el mouse y Tab)
export default function CatalogoComponentes()
{
    const [peso_val, set_peso_val] = useState(80); // Contador
    const [rpe_val, set_rpe_val] = useState(7); // Deslizador
    const [pestana_val, set_pestana_val] = useState('login'); // Pestañas
    const [chip_val, set_chip_val] = useState('Todas'); // Chips
    const [modal_abierto, set_modal_abierto] = useState(false); // Modal
    const [series_val, set_series_val] = useState(0); // Series marcadas

    return (
        <div className="zona-app" style={{ minHeight: 0 }}>
            <div className="stack">
                <EncabezadoVista antetitulo="EncabezadoVista" titulo="Componentes de la App." entradilla="Pasa el mouse sobre los botones y recorre los campos con Tab para ver hover y foco visible." />
                <Bloque titulo="Marca, Isotipo, ChipUsuario y Avatar">
                    <div className="row wrap" style={{ gap: 24, alignItems: 'center' }}>
                        <Marca href="/sistema-diseno" />
                        <Isotipo ancho={40} alto={38} />
                        <ChipUsuario nombre="Ana Torres" href="/sistema-diseno" />
                        <Avatar nombre="Ana Torres" />
                        <Avatar nombre="Ana Torres" grande />
                    </div>
                </Bloque>
                <Bloque titulo="Boton · variantes, chico y deshabilitado">
                    <div className="row wrap">
                        <Boton>Principal</Boton>
                        <Boton variante="fantasma">Fantasma</Boton>
                        <Boton variante="contorno">Contorno</Boton>
                        <Boton variante="peligro">Peligro</Boton>
                        <Boton chico>Chico</Boton>
                        <Boton disabled>Deshabilitado</Boton>
                        <BotonConfirmar className="btn btn-ghost btn-sm" al_confirmar={() => notificar('Confirmado')}>BotonConfirmar</BotonConfirmar>
                    </div>
                </Bloque>
                <Bloque titulo="CampoFormulario, ConUnidad y Selector">
                    <div className="grid2">
                        <CampoFormulario etiqueta="Correo"><input className="input" type="email" placeholder="tu@correo.com" /></CampoFormulario>
                        <CampoFormulario etiqueta="Peso"><ConUnidad unidad="kg"><input className="input" type="number" placeholder="80" /></ConUnidad></CampoFormulario>
                        <CampoFormulario etiqueta="Inválido"><input className="input is-invalid" aria-invalid defaultValue="abc" /></CampoFormulario>
                        <CampoFormulario etiqueta="Disciplina"><Selector defaultValue="Running"><option>Hipertrofia</option><option>Running</option><option>HYROX</option></Selector></CampoFormulario>
                    </div>
                </Bloque>
                <Bloque titulo="GrupoPildoras, GrupoChips y Pestanas">
                    <div className="stack" style={{ gap: 16 }}>
                        <GrupoPildoras nombre="nivel" opciones={['Principiante', 'Intermedio', 'Avanzado']} valor_inicial="Intermedio" />
                        <GrupoPildoras nombre="plano" plano opciones={['Semanal', 'Mensual']} valor_inicial="Semanal" />
                        <GrupoChips opciones={['Todas', 'Fuerza', 'Running', 'HYROX']} valor={chip_val} etiqueta_aria="Filtro de ejemplo" al_cambiar={set_chip_val} />
                        <Pestanas opciones={[{ valor: 'login', texto: 'Iniciar sesión' }, { valor: 'registro', texto: 'Crear cuenta' }]} valor={pestana_val} etiqueta_aria="Pestañas de ejemplo" al_cambiar={set_pestana_val} />
                    </div>
                </Bloque>
                <Bloque titulo="Contador, Deslizador y CasillaSerie">
                    <div className="row wrap" style={{ gap: 24, alignItems: 'center' }}>
                        <div style={{ width: 200 }}><Contador etiqueta="Peso (kg)" valor={peso_val} paso={2.5} minimo={0} maximo={300} texto_bajar="Bajar peso" texto_subir="Subir peso" al_cambiar={set_peso_val} /></div>
                        <div style={{ width: 260 }}><Deslizador nombre="rpe" etiqueta="RPE" valor={rpe_val} al_cambiar={set_rpe_val} /></div>
                        <CasillaSerie etiqueta_aria={`Marcar serie (${series_val} marcadas)`} al_marcar={() => set_series_val(series_val + 1)} />
                        <CasillaSerie etiqueta_aria="Serie deshabilitada" deshabilitada al_marcar={() => undefined} />
                    </div>
                </Bloque>
                <Bloque titulo="RejillaKpi, Kpi (hover eleva 2 px), Medidor y Etiqueta">
                    <RejillaKpi>
                        <Kpi etiqueta="Racha" valor={12} unidad="días" nota="+3 vs. la semana pasada" nota_destacada />
                        <Kpi etiqueta="Volumen" valor="18,420" unidad="kg" />
                        <Kpi etiqueta="Sesiones" valor={24} nota="Desde mar 1 sep" />
                        <Kpi etiqueta="Kilómetros" valor="42.5" unidad="km" />
                    </RejillaKpi>
                    <div style={{ margin: '20px 0 12px' }}><Medidor porcentaje={64} etiqueta_aria="Avance de ejemplo" /></div>
                    <div className="row wrap"><Etiqueta>Normal</Etiqueta><Etiqueta destacada>Destacada</Etiqueta></div>
                </Bloque>
                <div className="two-col">
                    <Tarjeta titulo="Tarjeta"><p className="muted">Contenedor base con borde y radio de 16 px.</p></Tarjeta>
                    <TarjetaRecord nombre="Sentadilla" valor="120" unidad="kg" fecha="2026-10-12" mejora="+5 kg" />
                </div>
                <Bloque titulo="EstadoVacio, Modal y Notificacion">
                    <EstadoVacio style={{ padding: 0 }}>Aún no hay datos en esta vista.</EstadoVacio>
                    <div className="row wrap" style={{ marginTop: 16 }}>
                        <Boton variante="fantasma" onClick={() => set_modal_abierto(true)}>Abrir Modal</Boton>
                        <Boton variante="fantasma" onClick={() => notificar('Sesión guardada')}>Mostrar notificación</Boton>
                        <Boton variante="fantasma" onClick={() => notificar('Revisa los datos', 'aviso')}>Notificación de aviso</Boton>
                    </div>
                </Bloque>
                <Bloque titulo="NavegacionLateral">
                    <div style={{ maxWidth: 260 }}><NavegacionLateral secciones={secciones_ejemplo} etiqueta_aria="Menú de ejemplo" titulo="Ejemplo" /></div>
                </Bloque>
            </div>
            {modal_abierto ? (
                <Modal id_titulo="modal-ejemplo" al_cerrar={() => set_modal_abierto(false)}>
                    <div className="modal-card">
                        <h2 id="modal-ejemplo">Modal de ejemplo</h2>
                        <p className="muted">Escape, clic fuera o el botón lo cierran; el foco vuelve al botón que lo abrió.</p>
                        <Boton data-cerrar>Cerrar</Boton>
                    </div>
                </Modal>
            ) : null}
            <Notificacion />
        </div>
    );
}
