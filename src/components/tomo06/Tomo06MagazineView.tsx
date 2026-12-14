import React from 'react';
import type { EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { Tomo06MasterPage } from './Tomo06MasterPage';

interface Tomo06MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo06MagazineView: React.FC<Tomo06MagazineViewProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  return <Tomo06MasterPage onBack={onBack} initialChapterId={initialChapterId} subViewBackHandlerRef={subViewBackHandlerRef} />;
};
