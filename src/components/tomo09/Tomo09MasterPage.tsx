import React, { useState } from 'react';
import { useEvoSubViewBack, type EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { EvoTechnicalTomeReader } from '../tomes/EvoTechnicalTomeReader';
import { TOMO_09_META, TOMO_09_CHAPTERS, TOMO_09_CASES, TOMO_09_GLOSSARY } from '../../data/tomo09Data';
import { EvoCodeEngineeringLab } from '../labs/tomo09/EvoCodeEngineeringLab.tsx';

interface Tomo09MasterPageProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo09MasterPage: React.FC<Tomo09MasterPageProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  const [showLab, setShowLab] = useState(false);
  useEvoSubViewBack(subViewBackHandlerRef, showLab, () => setShowLab(false));

  if (showLab) {
    return (
      <div className="evo-framework-shell bg-[#07090e]">
        <EvoCodeEngineeringLab onClose={() => setShowLab(false)} />
      </div>
    );
  }

  return (
    <EvoTechnicalTomeReader
      tomeId="tomo-09"
      meta={TOMO_09_META}
      chapters={TOMO_09_CHAPTERS}
      cases={TOMO_09_CASES.map((c) => ({
        id: c.id,
        title: c.title,
        symptom: c.problemScenario,
        diagnosticLayer: c.programmingApproach,
        telemetryMeasured: c.realWorldImpact,
        discardedHypothesis: c.commonPitfallAvoided,
        rootCause: 'Lógica algorítmica no determinista / falta de tipado estricto',
        fixAction: c.codeImplemented,
        verificationCmd: 'Tests Unitarios & Tipado TypeScript Verificado',
      }))}
      glossary={TOMO_09_GLOSSARY.map((g) => ({
        term: g.term,
        rfcOrStandard: g.specification,
        definition: g.definition,
        practicalTip: g.practicalTip,
      }))}
      sources={TOMO_09_META.sources}
      themeColor={TOMO_09_META.themeColor}
      onBack={onBack}
      initialChapterId={initialChapterId}
      customLabAction={{
        label: 'CODE ENGINEERING LAB',
        onClick: () => setShowLab(true),
      }}
    />
  );
};
