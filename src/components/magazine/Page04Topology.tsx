import React from 'react';
import { MagazineMasterPage } from './MagazineMasterPage';
import { Cpu, Zap, HardDrive, ShieldCheck, ArrowRight } from 'lucide-react';

export const Page04Topology: React.FC = () => {
  return (
    <MagazineMasterPage
      pageId="magazine-page-08"
      pageNumber={8}
      totalPages={46}
      sectionTitle="INFOGRAFÍA PERICIAL"
      subSlug="TOPOLOGÍA DE SILICIO // RUTAS DE ALTA VELOCIDAD"
      accentColor="#EAB308"
    >
      {/* Article Header */}
      <div className="mb-4 pb-2 border-b border-zinc-800/80 flex items-baseline justify-between">
        <div>
          <span className="text-xs font-mono-tech tracking-widest text-yellow-400 uppercase font-bold">
            INFOGRAFÍA TÉCNICA // ARQUITECTURA DE LA PLACA MADRE
          </span>
          <h2 className="font-display font-black text-3xl sm:text-4xl text-white uppercase tracking-tight mt-0.5">
            Anatomía del Silicio
          </h2>
        </div>
        <span className="font-mono-tech text-[10px] text-zinc-500 uppercase tracking-wider hidden sm:inline">
          ESQUEMA DE INTERCONEXIÓN DIRECTA
        </span>
      </div>

      {/* Main Narrative Introduction */}
      <div className="mb-4 grid grid-cols-1 sm:grid-cols-[1.2fr_0.8fr] gap-3 items-center text-xs sm:text-sm text-zinc-300 font-sans-editorial leading-relaxed">
        <p className="magazine-dropcap text-zinc-200">
          Una placa madre no es simplemente una base de plástico donde atornillar componentes: es una red de pistas y enlaces eléctricos. La topología concreta depende del procesador y del modelo de placa: algunas conexiones salen directamente de la CPU y otras pasan por el chipset. La foto es una referencia visual; no representa el cableado exacto de todos los equipos.
        </p>
        <figure className="relative overflow-hidden rounded-lg border border-yellow-400/30 bg-black/40">
          <img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Computer_Motherboard_Closeup.jpg/1280px-Computer_Motherboard_Closeup.jpg" alt="Primer plano de una placa madre y sus componentes" loading="lazy" className="w-full h-28 sm:h-32 object-cover" />
          <figcaption className="px-2 py-1 text-[8px] font-mono-tech text-zinc-400">PLACA MADRE // FOTOGRAFÍA DE REFERENCIA · LENHARTH SYSTEMS / CC0</figcaption>
        </figure>
      </div>

      {/* Main Architectural Schematic / Technical Cutaway */}
      <div className="bg-[#0b0d13] border-2 border-zinc-800 rounded-xl p-4 sm:p-5 flex-1 flex flex-col justify-between shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-yellow-400 inline-block shadow-[0_0_8px_#facc15]" />
            <span className="text-xs font-mono-tech font-bold uppercase tracking-wider text-zinc-100">
              MAPA DE BUSES DIRECTOS VS BUSES COMPARTIDOS
            </span>
          </div>
          <span className="text-[10px] font-mono-tech text-zinc-500">
            EJEMPLO DE TOPOLOGÍA // VARÍA POR PLATAFORMA
          </span>
        </div>

        {/* Visual Schematic Diagram with Generous Breathing Room */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1">
          
          {/* Central CPU Block (Hero) */}
          <div className="lg:col-span-5 bg-[#121622] border-2 border-yellow-400 rounded-lg p-4 flex flex-col justify-between shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono-tech font-black text-black bg-yellow-400 px-2 py-0.5 rounded uppercase tracking-wider">
                CORAZÓN // CPU DIE
              </span>
              <span className="text-[10px] font-mono-tech text-yellow-300 font-semibold">IMC INTEGRADO</span>
            </div>

            <div className="my-3 space-y-1 text-center py-2 bg-black/40 rounded border border-yellow-400/20">
              <h4 className="font-display font-black text-lg text-white tracking-wide">
                PROCESADOR CENTRAL
              </h4>
              <p className="text-[10px] font-mono-tech text-zinc-300">
                Núcleos + Caché L1/L2/L3 + Controlador de Memoria
              </p>
            </div>

            <div className="p-3 bg-black/60 border border-zinc-800 rounded text-[10px] font-mono-tech space-y-1.5">
              <div className="flex justify-between items-center text-zinc-300 border-b border-zinc-800/80 pb-1">
                <span>LÍNEAS PCIE DIRECTAS:</span>
                <span className="text-yellow-400 font-bold">CARRILES SEGÚN CPU / PLACA</span>
              </div>
              <div className="flex justify-between items-center text-zinc-400">
                <span>ENLACE AL CHIPSET:</span>
                <span className="text-zinc-200">DMI O PCIe // GENERACIÓN VARIABLE</span>
              </div>
            </div>
          </div>

          {/* Right Direct Connections (Spacious 2x2 Grid) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* RAM Block */}
            <div className="p-3.5 bg-[#0e121a] border border-zinc-800 rounded-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono-tech text-yellow-400 font-bold">CANAL A / B</span>
                  <span className="text-[9px] font-mono-tech text-zinc-500">CANALES SEGÚN IMC</span>
                </div>
                <h5 className="font-display font-bold text-xs sm:text-sm text-zinc-100 uppercase">MEMORIA RAM DDR5</h5>
                <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed mt-1">
                  La RAM se conecta al controlador de memoria integrado (IMC). Un canal sin poblar puede reducir el ancho de banda disponible; el modo exacto depende de la plataforma y la distribución de módulos.
                </p>
              </div>
              <span className="text-[9px] font-mono-tech text-yellow-300/90 bg-yellow-400/10 border border-yellow-400/30 px-2 py-1 rounded mt-2 inline-block">
                HABITUAL (2 MÓDULOS): A2 / B2 (VER MANUAL)
              </span>
            </div>

            {/* GPU PCIe Block */}
            <div className="p-3.5 bg-[#0e121a] border border-zinc-800 rounded-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono-tech text-emerald-400 font-bold">PCIe 5.0 / 4.0 x16</span>
                  <span className="text-[9px] font-mono-tech text-zinc-500">HASTA 64 GB/s</span>
                </div>
                <h5 className="font-display font-bold text-xs sm:text-sm text-zinc-100 uppercase">GPU DEDICADA</h5>
                <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed mt-1">
                  Carril exclusivo al silicio del CPU. Cuidado: en varias placas, instalar un 2do M.2 bifurca este puerto a x8.
                </p>
              </div>
              <span className="text-[9px] font-mono-tech text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded mt-2 inline-block">
                ANCHO DE BANDA MÁXIMO
              </span>
            </div>

            {/* Direct NVMe Block */}
            <div className="p-3.5 bg-[#0e121a] border border-zinc-800 rounded-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono-tech text-sky-400 font-bold">M.2_1 PRIMARIO</span>
                  <span className="text-[9px] font-mono-tech text-zinc-500">PCIe x4 CPU</span>
                </div>
                <h5 className="font-display font-bold text-xs sm:text-sm text-zinc-100 uppercase">NVMe PRINCIPAL</h5>
                <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed mt-1">
                  El slot superior más cercano al socket va directo al microprocesador sin pasar por el cuello del chipset.
                </p>
              </div>
              <span className="text-[9px] font-mono-tech text-sky-300 bg-sky-500/10 border border-sky-500/30 px-2 py-1 rounded mt-2 inline-block">
                TRANSFERENCIA DIRECTA: 7.000+ MB/s
              </span>
            </div>

            {/* Chipset Block */}
            <div className="p-3.5 bg-[#0e121a] border border-zinc-800 rounded-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono-tech text-amber-500 font-bold">CHIPSET (PCH)</span>
                  <span className="text-[9px] font-mono-tech text-zinc-500">BUS COMPARTIDO</span>
                </div>
                <h5 className="font-display font-bold text-xs sm:text-sm text-zinc-100 uppercase">PERIFÉRICOS & RED</h5>
                <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed mt-1">
                  Puertos USB, audio, SATA, placa de red Ethernet y slots M.2 secundarios compiten por el mismo enlace de subida.
                </p>
              </div>
              <span className="text-[9px] font-mono-tech text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-1 rounded mt-2 inline-block">
                CUELLO DE BOTELLA SI SE SATURA
              </span>
            </div>

          </div>
        </div>
      </div>

      {/* Bottom Forensic Pro-Tip */}
      <div className="mt-4 p-3 bg-[#10141f] border-l-3 border-yellow-400 rounded-r text-xs text-zinc-300 font-mono-tech flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-yellow-400 font-bold uppercase tracking-wider">DESCUBRIMIENTO FORENSE:</span>
          <span>
            Verificá en GPU-Z si tu placa de video corre a <strong className="text-white">x16 4.0/5.0</strong>. Si indica <strong className="text-rose-400">x8</strong> bajo carga 3D, tu segundo NVMe está compartiendo carriles con la GPU.
          </span>
        </div>
        <span className="text-zinc-500 text-[10px] uppercase hidden md:inline shrink-0">
          SIGUIENTE: MITO 01 // SLOTS DE RAM →
        </span>
      </div>
    </MagazineMasterPage>
  );
};
