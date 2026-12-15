import React from 'react';
import type { EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { Tomo05MasterPage } from './Tomo05MasterPage';

interface Tomo05MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo05MagazineView: React.FC<Tomo05MagazineViewProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  return <Tomo05MasterPage onBack={onBack} initialChapterId={initialChapterId} subViewBackHandlerRef={subViewBackHandlerRef} />;
};
