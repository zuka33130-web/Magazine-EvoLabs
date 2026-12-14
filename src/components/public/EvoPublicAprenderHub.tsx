import React from 'react';
import { EvoPublicTomosCatalog } from './EvoPublicTomosCatalog';
import { EvoPedagogicalManifesto } from './EvoPedagogicalManifesto';
import { EvoTaskStrip } from '../system/EvoPrimitives';
import { EvoStatusPill } from '../system/EvoPrimitives';

interface EvoPublicAprenderHubProps {
  onOpenTomo: (tomoNumber: string) => void;
  onOpenMagazineTomo01?: () => void;
  onOpenMagazineTomo02?: () => void;
  onOpenMagazineTomo03?: () => void;
  onOpenMagazineTomo04?: () => void;
  onOpenMagazineTomo08?: () => void;
}

export const EvoPublicAprenderHub: React.FC<EvoPublicAprenderHubProps> = ({ onOpenTomo, onOpenMagazineTomo01, onOpenMagazineTomo02, onOpenMagazineTomo03, onOpenMagazineTomo04, onOpenMagazineTomo08 }) => {
  const openMagazine = (tomeNum?: string) => {
    if (tomeNum === '01') onOpenMagazineTomo01?.();
    else if (tomeNum === '02') onOpenMagazineTomo02?.();
    else if (tomeNum === '03') onOpenMagazineTomo03?.();
    else if (tomeNum === '04') onOpenMagazineTomo04?.();
    else if (tomeNum === '08') onOpenMagazineTomo08?.();
    else onOpenTomo(tomeNum || '01');
  };
  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <EvoTaskStrip location="Portal público / Aprender" objective="Elegí un territorio técnico y revisá qué vas a poder comprobar." next="Abrí un tomo para ver sus capítulos, laboratorio y evaluación." onNext={() => onOpenTomo('01')} nextLabel="Empezar gratis" status={<EvoStatusPill tone="success" dot>Tomo 01 incluido</EvoStatusPill>} />
      <EvoPublicTomosCatalog onOpenTomo={onOpenTomo} onOpenMagazine={openMagazine} />
      <EvoPedagogicalManifesto />
    </div>
  );
};
