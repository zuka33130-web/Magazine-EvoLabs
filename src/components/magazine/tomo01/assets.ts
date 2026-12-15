import desktopOpen from '../../../assets/images/tomo01/desktop-open.webp';
import laptopFramework from '../../../assets/images/tomo01/laptop-framework.webp';
import miniPc from '../../../assets/images/tomo01/mini-pc.webp';
import am5Socket from '../../../assets/images/tomo01/am5-socket.webp';
import ramDdr5Sodimm from '../../../assets/images/tomo01/ram-ddr5-sodimm.webp';
import nvme980Pro from '../../../assets/images/tomo01/nvme-980-pro.webp';
import cpuCoolerWraith from '../../../assets/images/tomo01/cpu-cooler-wraith.webp';
import desktopOpenThumb from '../../../assets/images/tomo01/thumbs/desktop-open.webp';
import laptopFrameworkThumb from '../../../assets/images/tomo01/thumbs/laptop-framework.webp';
import miniPcThumb from '../../../assets/images/tomo01/thumbs/mini-pc.webp';
import am5SocketThumb from '../../../assets/images/tomo01/thumbs/am5-socket.webp';
import ramDdr5SodimmThumb from '../../../assets/images/tomo01/thumbs/ram-ddr5-sodimm.webp';
import nvme980ProThumb from '../../../assets/images/tomo01/thumbs/nvme-980-pro.webp';
import cpuCoolerWraithThumb from '../../../assets/images/tomo01/thumbs/cpu-cooler-wraith.webp';

export type Tomo01AssetId =
  | 'desktop'
  | 'laptop'
  | 'mini'
  | 'socket'
  | 'ram'
  | 'nvme'
  | 'cooler';

export interface Tomo01Asset {
  id: Tomo01AssetId;
  src: string;
  thumb: string;
  width: number;
  height: number;
  alt: string;
  shortCredit: string;
  author: string;
  license: string;
  sourceUrl: string;
  licenseUrl: string;
}

export const TOMO01_ASSETS: Record<Tomo01AssetId, Tomo01Asset> = {
  desktop: {
    id: 'desktop', src: desktopOpen, thumb: desktopOpenThumb, width: 960, height: 1109,
    alt: 'Interior real de una PC de escritorio con disipador Intel, dos módulos DDR4, SSD NVMe, placa de video, HDD y fuente visibles',
    shortCredit: 'Foto: Tobias “ToMar” Maier · CC BY-SA 3.0',
    author: 'Tobias “ToMar” Maier', license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:2017_mid_range_pc_in_late_1990s_case.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  laptop: {
    id: 'laptop', src: laptopFramework, thumb: laptopFrameworkThumb, width: 960, height: 723,
    alt: 'Interior real de una notebook Framework 13 AMD con batería, ventilador, heatpipe, SSD M.2 y placa madre',
    shortCredit: 'Foto: Ogidya · CC BY 4.0',
    author: 'Ogidya', license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Framework_Laptop_13_-_2023_AMD_Ryzen_-_Internal_motherboard_and_component_view.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  mini: {
    id: 'mini', src: miniPc, thumb: miniPcThumb, width: 960, height: 876,
    alt: 'Placa compacta real de Mini PC con ventilador tipo blower, disipador y puertos externos',
    shortCredit: 'Foto: Hannes Grobe · CC BY 4.0',
    author: 'Hannes Grobe', license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ebei-162_hg.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  socket: {
    id: 'socket', src: am5Socket, thumb: am5SocketThumb, width: 1400, height: 1867,
    alt: 'Fotografía cenital real de un socket AMD AM5 LGA abierto con su matriz de contactos y marco metálico',
    shortCredit: 'Foto: CristoCalis · CC BY-SA 4.0',
    author: 'CristoCalis', license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:AM5_Socket_Open.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  ram: {
    id: 'ram', src: ramDdr5Sodimm, thumb: ramDdr5SodimmThumb, width: 960, height: 1114,
    alt: 'Dos vistas reales de un módulo Ramaxel DDR5-5600 SO-DIMM de 16 GB para notebook',
    shortCredit: 'Foto: ITEagle Europe / S. Broekhoven · CC BY-SA 4.0',
    author: 'ITEagle Europe — Sebastiaan Broekhoven', license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ramaxel_16_GB_DDR5-5600_SO-DIMM_memory_module.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  nvme: {
    id: 'nvme', src: nvme980Pro, thumb: nvme980ProThumb, width: 1800, height: 643,
    alt: 'Fotografía real cenital de un SSD Samsung 980 PRO M.2 2280 NVMe PCIe 4.0 de 1 TB',
    shortCredit: 'Foto: D-Kuru / Wikimedia Commons · CC BY-SA 4.0',
    author: 'D-Kuru / Wikimedia Commons', license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Samsung_980_PRO_PCIe_4.0_NVMe_SSD_1TB-top_PNr%C2%B00915.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  cooler: {
    id: 'cooler', src: cpuCoolerWraith, thumb: cpuCoolerWraithThumb, width: 960, height: 720,
    alt: 'Fotografía real de un cooler AMD Wraith Spire instalado sobre una placa madre, con ventilador y disipador de aluminio',
    shortCredit: 'Foto: Ilya Plekhanov · CC BY-SA 4.0',
    author: 'Ilya Plekhanov', license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:AMD_Wraith_Spire_cooler.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
};

export const TOMO01_PRELOAD_IMAGES = Object.values(TOMO01_ASSETS).map((asset) => asset.src);
