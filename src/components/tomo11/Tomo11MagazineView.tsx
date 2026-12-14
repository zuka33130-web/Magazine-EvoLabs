import React from 'react';
import { Tomo11MasterPage } from './Tomo11MasterPage';

interface Tomo11MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
}

export const Tomo11MagazineView: React.FC<Tomo11MagazineViewProps> = ({ onBack, initialChapterId }) => {
  return <Tomo11MasterPage onBack={onBack} initialChapterId={initialChapterId} />;
};
