import tomo01 from '../assets/evo-platform/tomo-01.jpg';
import tomo02 from '../assets/evo-platform/tomo-02.jpg';
import tomo03 from '../assets/evo-platform/tomo-03.jpg';
import tomo04 from '../assets/evo-platform/tomo-04.jpg';
import tomo05 from '../assets/evo-platform/tomo-05.jpg';
import tomo06 from '../assets/evo-platform/tomo-06.jpg';
import tomo07 from '../assets/evo-platform/tomo-07.jpg';
import tomo08 from '../assets/evo-platform/tomo-08.jpg';
import tomo09 from '../assets/evo-platform/tomo-09.jpg';
import tomo10 from '../assets/evo-platform/tomo-10.svg';
import tomo11 from '../assets/evo-platform/tomo-11.svg';
import tomo12 from '../assets/evo-platform/tomo-12.svg';

/** Text-free platform artwork. Editorial/PDF covers remain in tomoCoversData.ts. */
export const ALL_TOMO_KEY_ART: Record<string, string> = {
  '01': tomo01, '02': tomo02, '03': tomo03, '04': tomo04, '05': tomo05, '06': tomo06,
  '07': tomo07, '08': tomo08, '09': tomo09, '10': tomo10, '11': tomo11, '12': tomo12,
};
Object.entries(ALL_TOMO_KEY_ART).forEach(([number, source]) => { ALL_TOMO_KEY_ART[`tomo-${number}`] = source; });

export function getTomeKeyArt(tomeNumber: string | number): string {
  return ALL_TOMO_KEY_ART[String(tomeNumber).replace(/\D/g, '').padStart(2, '0')] || tomo01;
}
