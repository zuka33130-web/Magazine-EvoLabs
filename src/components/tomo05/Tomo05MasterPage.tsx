import React, { useState } from 'react';
import { useEvoSubViewBack, type EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { EvoTechnicalTomeReader } from '../tomes/EvoTechnicalTomeReader';
import { TOMO_05_META, TOMO_05_CHAPTERS, TOMO_05_CASES, TOMO_05_GLOSSARY } from '../../data/tomo05Data';
import { EvoNetworkForensicsLab } from '../labs/tomo05/EvoNetworkForensicsLab';

interface Tomo05MasterPageProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo05MasterPage: React.FC<Tomo05MasterPageProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  const [showLab, setShowLab] = useState(false);
  useEvoSubViewBack(subViewBackHandlerRef, showLab, () => setShowLab(false));

  if (showLab) {
    return (
      <div className="evo-framework-shell bg-[#07090e]">
        <EvoNetworkForensicsLab onClose={() => setShowLab(false)} />
      </div>
    );
  }

  return (
    <EvoTechnicalTomeReader
      tomeId="tomo-05"
      meta={TOMO_05_META}
      chapters={TOMO_05_CHAPTERS}
      cases={TOMO_05_CASES}
      glossary={TOMO_05_GLOSSARY}
      sources={TOMO_05_META.sources}
      themeColor={TOMO_05_META.themeColor}
      onBack={onBack}
      initialChapterId={initialChapterId}
      customLabAction={{
        label: 'NETWORK FORENSICS LAB',
        onClick: () => setShowLab(true),
      }}
    />
  );
};
