import React from 'react';
import type { EvoSubViewBackHandlerRef } from '../navigation/useEvoSubViewBack';
import { Tomo09MasterPage } from './Tomo09MasterPage';

interface Tomo09MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
  subViewBackHandlerRef?: EvoSubViewBackHandlerRef;
}

export const Tomo09MagazineView: React.FC<Tomo09MagazineViewProps> = ({ onBack, initialChapterId, subViewBackHandlerRef }) => {
  return <Tomo09MasterPage onBack={onBack} initialChapterId={initialChapterId} subViewBackHandlerRef={subViewBackHandlerRef} />;
};
