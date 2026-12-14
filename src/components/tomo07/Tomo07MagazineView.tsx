import React from 'react';
import type { EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { Tomo07MasterPage } from './Tomo07MasterPage';

interface Tomo07MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo07MagazineView: React.FC<Tomo07MagazineViewProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  return <Tomo07MasterPage onBack={onBack} initialChapterId={initialChapterId} subViewBackHandlerRef={subViewBackHandlerRef} />;
};
