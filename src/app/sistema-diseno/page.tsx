// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata de la página
import { notFound } from 'next/navigation'; // 404 fuera de desarrollo
import AnimacionEntrada from './AnimacionEntrada'; // Título con animación que se puede repetir
import CatalogoComponentes from './CatalogoComponentes'; // Componentes de src/componentes/ui

// VARIABLES
// Catálogo de tokens y componentes; solo existe con npm run dev (decisión del usuario, Fase 9)
export const metadata: Metadata = {
    title: 'VIRTUS — Sistema de diseño',
};

// Paleta de marca: nombre del token y valor de legacy
const paleta_colores = [
    ['fondo', '#121212'],
    ['tarjeta', '#1A1A1A'],
    ['elevado', '#242424'],
    ['borde', '#2E2E2E'],
    ['texto', '#F5F5F5'],
    ['texto-tenue', '#A3A3A3'],
    ['acento', '#CCFF00'],
    ['acento-presionado', '#A8D400'],
    ['peligro', '#FF4D4D'],
    ['grafica-azul', '#4D9FFF'],
];

// Pesos de Archivo (100 a 900) con su clase de Tailwind
const pesos_archivo = [
    ['100', 'font-thin'],
    ['200', 'font-extralight'],
    ['300', 'font-light'],
    ['400', 'font-normal'],
    ['500', 'font-medium'],
    ['600', 'font-semibold'],
    ['700', 'font-bold'],
    ['800', 'font-extrabold'],
    ['900', 'font-black'],
];

// Anchos del eje wdth de Archivo
const anchos_archivo = [
    ['62', 'ancho-62'],
    ['100', ''],
    ['125', 'ancho-125'],
];

// Pesos de Inter que usa legacy
const pesos_inter = [
    ['300', 'font-light'],
    ['400', 'font-normal'],
    ['600', 'font-semibold'],
    ['700', 'font-bold'],
];

// FUNCIONES
// Título de cada bloque de la página
function TituloBloque({ children }: { children: React.ReactNode })
{
    return <h2 className="mb-6 text-xs font-semibold text-acento etiqueta">{children}</h2>;
}

// COMPONENTE PRINCIPAL
export default function SistemaDiseno()
{
    if (process.env.NODE_ENV === 'production')
    {
        notFound();
    }

    return (
        <main className="mx-auto flex max-w-6xl flex-col gap-16 px-10 py-16">
            <header>
                <p className="mb-3 text-xs font-semibold text-acento etiqueta">Solo en desarrollo</p>
                <h1 className="font-titulo text-5xl font-bold ancho-125">Sistema de diseño</h1>
                <p className="mt-3 text-texto-tenue">Tokens, tipografía, movimiento y componentes migrados de legacy.</p>
            </header>

            <section>
                <TituloBloque>Paleta</TituloBloque>
                <div className="grid grid-cols-5 gap-4">
                    {paleta_colores.map(([nombre_color, hex_color]) => (
                        <div key={nombre_color} className="overflow-hidden rounded-tarjeta border border-borde">
                            <div className="h-20" style={{ backgroundColor: `var(--color-${nombre_color})` }} />
                            <div className="bg-tarjeta p-3 text-sm">
                                <b className="block">{nombre_color}</b>
                                <span className="text-texto-tenue tabular-nums">{hex_color}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section>
                <TituloBloque>Archivo · pesos 100 a 900</TituloBloque>
                <div className="flex flex-col gap-2">
                    {pesos_archivo.map(([peso_val, clase_peso]) => (
                        <p key={peso_val} className={`font-titulo text-3xl ancho-125 ${clase_peso}`}>
                            {peso_val} · Menos pantalla. Más serie.
                        </p>
                    ))}
                </div>
            </section>

            <section>
                <TituloBloque>Archivo · ancho 62, 100 y 125</TituloBloque>
                <div className="flex flex-col gap-2">
                    {anchos_archivo.map(([ancho_val, clase_ancho]) => (
                        <p key={ancho_val} className={`font-titulo text-3xl font-bold ${clase_ancho}`}>
                            wdth {ancho_val} · VIRTUS
                        </p>
                    ))}
                </div>
            </section>

            <section>
                <TituloBloque>Inter · 300, 400, 600 y 700</TituloBloque>
                <div className="flex flex-col gap-2">
                    {pesos_inter.map(([peso_val, clase_peso]) => (
                        <p key={peso_val} className={`text-lg ${clase_peso}`}>
                            {peso_val} · Registra tu entrenamiento al terminar. Cada ejercicio viene con tu última vez.
                        </p>
                    ))}
                </div>
            </section>

            <section>
                <TituloBloque>Utilidades</TituloBloque>
                <div className="grid grid-cols-3 gap-4">
                    <div className="rounded-tarjeta border border-borde bg-tarjeta p-5">
                        <p className="text-xs font-semibold text-texto-tenue etiqueta">Etiqueta · .14em</p>
                    </div>
                    <div className="rounded-tarjeta border border-borde bg-tarjeta p-5">
                        <p className="font-titulo text-3xl font-bold tabular-nums">1:08:42</p>
                        <p className="text-sm text-texto-tenue">Números tabulares</p>
                    </div>
                    <div className="relative overflow-hidden rounded-tarjeta border border-borde">
                        <div className="absolute inset-0 bg-[linear-gradient(135deg,#CCFF00,#4D9FFF)]" />
                        <div className="relative m-4 rounded-tarjeta-sm p-4 vidrio">Vidrio esmerilado</div>
                    </div>
                </div>
            </section>

            <section>
                <TituloBloque>Radios</TituloBloque>
                <div className="flex items-end gap-4">
                    <span className="rounded-pildora bg-acento px-5 py-2 text-sm font-semibold text-fondo">Píldora</span>
                    <span className="rounded-tarjeta-sm border border-borde bg-tarjeta px-5 py-4 text-sm">10 px</span>
                    <span className="rounded-tarjeta border border-borde bg-tarjeta px-5 py-4 text-sm">12 px</span>
                    <span className="rounded-tarjeta-md border border-borde bg-tarjeta px-5 py-4 text-sm">14 px</span>
                    <span className="rounded-tarjeta-lg border border-borde bg-tarjeta px-5 py-4 text-sm">16 px</span>
                </div>
            </section>

            <section>
                <TituloBloque>Movimiento · reveal-down</TituloBloque>
                <AnimacionEntrada />
            </section>

            <section>
                <TituloBloque>Componentes</TituloBloque>
                <CatalogoComponentes />
            </section>
        </main>
    );
}
