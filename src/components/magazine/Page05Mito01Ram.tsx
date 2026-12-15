import React from 'react';
import { MagazineMasterPage } from './MagazineMasterPage';
import { InternetDiceEvoMide } from './InternetDiceEvoMide';
import { AlertCircle, Waves, CheckCircle2 } from 'lucide-react';

export const Page05Mito01Ram: React.FC = () => {
  return (
    <MagazineMasterPage
      pageId="magazine-page-09"
      pageNumber={9}
      totalPages={46}
      sectionTitle="DESCUBRIMIENTO METROLÓGICO"
      subSlug="EXPEDIENTE MITO-01 // TOPOLOGÍA DE MEMORIA RAM"
      accentColor="#EAB308"
    >
      <div className="flex-1 flex flex-col justify-between space-y-4">
        {/* Full-Page Dedicated Internet Dice // Evo Mide Section */}
        <InternetDiceEvoMide
          idMito="MITO-01"
          consejoPopular="Poner la memoria RAM en los slots 1 y 3 da exactamente igual que en los slots 2 y 4: mientras hagan clic y Windows sume los GB, funcionan con el mismo rendimiento."
          fuentePopular="Comentarios habituales en videos de ensamblado y redes sociales"
          realidadTecnica="En muchas placas ATX con cuatro ranuras, el fabricante recomienda A2 y B2 para dos módulos; no es una regla universal. La topología de pistas (Daisy-Chain o T-Topology), el diseño de la placa, el controlador de memoria, el número de módulos y la BIOS influyen en la estabilidad y frecuencia alcanzable. A1/B1 no implica automáticamente una pérdida fija de rendimiento ni daño. Regla EVO: identificá las ranuras por sus etiquetas impresas y seguí el diagrama del manual exacto de tu motherboard."
          experimento="Protocolo EVO: consultá el manual del modelo exacto, instalá los módulos en las ranuras primarias indicadas y verificá capacidad, frecuencia efectiva, modo de canal y estabilidad. No fuerces una disposición alternativa solo para buscar una diferencia de rendimiento."
          herramientaMedicion="Prueba de memoria (MemTest86 o Windows Memory Diagnostic) + Monitor de errores de hardware (HWiNFO64 WHEA)"
          resultado="empeoro"
          resultadoDetalle="El resultado depende de la placa y del kit: registrá si inicia, la frecuencia efectiva, los errores WHEA y el resultado de una prueba de memoria. No presupongas que una posición siempre gana."
          riesgo="Inestabilidad intermitente, cierres inesperados de aplicaciones pesadas o menor margen de overclocking si se fuerza alta frecuencia fuera de los slots primarios recomendados."
          comoRevertirlo="Consultar el diagrama de slots del manual de la placa madre. Usá las ranuras primarias que indique ese modelo; A2/B2 es frecuente, pero no universal."
          fullPage={true}
        />

        {/* Technical Deep Dive: Daisy-Chain vs T-Topology */}
        <div className="p-3.5 bg-[#0e111a] border border-zinc-800 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono-tech">
          <div className="flex items-center gap-2 text-yellow-400">
            <Waves className="w-4 h-4 shrink-0" />
            <span className="font-bold uppercase tracking-wider">EL FENÓMENO FÍSICO: "STUB TRACE REFLECTION"</span>
          </div>
          <p className="text-zinc-300 font-sans-editorial text-[11px] leading-tight max-w-xl">
            A frecuencias de 6000 MT/s, una pista de cobre de 3 centímetros sin terminar actúa como un espejo electromagnético: la onda de voltaje rebota y cancela los flancos de subida del pulso de reloj.
          </p>
        </div>
      </div>
    </MagazineMasterPage>
  );
};
