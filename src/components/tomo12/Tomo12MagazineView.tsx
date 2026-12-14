import React from 'react';
import { Tomo12MasterPage } from './Tomo12MasterPage';

interface Tomo12MagazineViewProps {
  onBack?: () => void;
  initialChapterId?: string;
}

export const Tomo12MagazineView: React.FC<Tomo12MagazineViewProps> = ({ onBack, initialChapterId }) => {
  return <Tomo12MasterPage onBack={onBack} initialChapterId={initialChapterId} />;
};
