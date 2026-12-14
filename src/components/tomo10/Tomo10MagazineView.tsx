import React from 'react';
import type { EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { Tomo10MasterPage } from './Tomo10MasterPage';

interface Tomo10MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo10MagazineView: React.FC<Tomo10MagazineViewProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  return <Tomo10MasterPage onBack={onBack} initialChapterId={initialChapterId} subViewBackHandlerRef={subViewBackHandlerRef} />;
};
