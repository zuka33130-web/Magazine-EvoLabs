// ============================================================================
// EVO DATA CORE V1 — HARDWARE INVENTORY TYPES
// ============================================================================

import type { Machine } from '../../components/evoLabCore/types';
import type { UniversalDataField } from './provenance.types';
import type { NormalizedNetworkAdapter } from './process.types';

export interface HardwareRamModule {
  capacityGb: UniversalDataField<number>;
  manufacturer: UniversalDataField<string>;
  partNumber: UniversalDataField<string>;
  configuredClockMhz: UniversalDataField<number>;
  speedMhz: UniversalDataField<number>;
  deviceLocator: UniversalDataField<string>;
  bankLabel: UniversalDataField<string>;
  memoryType: UniversalDataField<string>;
}

export interface HardwareGpuAdapter {
  name: UniversalDataField<string>;
  driverVersion: UniversalDataField<string>;
  vramGb: UniversalDataField<number>;
  isDedicated: UniversalDataField<boolean>;
  resolution: UniversalDataField<string>;
  refreshRateHz: UniversalDataField<number>;
}

export interface HardwareStorageDrive {
  model: UniversalDataField<string>;
  interfaceType: UniversalDataField<string>;
  mediaType: UniversalDataField<string>;
  storageType: UniversalDataField<string>;
  sizeGb: UniversalDataField<number>;
}

export interface HardwareCategorySnapshot {
  category: 'hardware';
  capturedAtUtc: string;
  sessionId: string;
  sequence: number;
  agentConnected: boolean;
  error: string | null;
  cpu: {
    model: UniversalDataField<string>;
    cores: UniversalDataField<number>;
    threads: UniversalDataField<number>;
    maxClockMhz: UniversalDataField<number>;
    currentClockMhz: UniversalDataField<number>;
    socket: UniversalDataField<string>;
    architecture: UniversalDataField<string>;
  };
  gpu: {
    primaryModel: UniversalDataField<string>;
    vramGb: UniversalDataField<number>;
    isDedicated: UniversalDataField<boolean>;
    driverVersion: UniversalDataField<string>;
    adapters: HardwareGpuAdapter[];
  };
  ram: {
    totalGb: UniversalDataField<number>;
    totalBytes: UniversalDataField<number>;
    modulesCount: UniversalDataField<number>;
    configuredSpeedMts: UniversalDataField<number>;
    spdSpeedMts: UniversalDataField<number>;
    type: UniversalDataField<string>;
    channels: UniversalDataField<number>;
    modules: HardwareRamModule[];
  };
  storage: {
    primaryModel: UniversalDataField<string>;
    primaryCapacityGb: UniversalDataField<number>;
    primaryType: UniversalDataField<string>;
    totalCapacityGb: UniversalDataField<number>;
    drives: HardwareStorageDrive[];
  };
  motherboard: {
    manufacturer: UniversalDataField<string>;
    model: UniversalDataField<string>;
    version: UniversalDataField<string>;
  };
  bios: {
    vendor: UniversalDataField<string>;
    version: UniversalDataField<string>;
    releaseDate: UniversalDataField<string>;
  };
  os: {
    caption: UniversalDataField<string>;
    version: UniversalDataField<string>;
    buildNumber: UniversalDataField<string>;
    architecture: UniversalDataField<string>;
    lastBootUpTime: UniversalDataField<string>;
  };
  network: {
    adaptersCount: UniversalDataField<number>;
    adapters: NormalizedNetworkAdapter[];
  };
  temperatures: {
    cpuPackageCelsius: UniversalDataField<number>;
    gpuCoreCelsius: UniversalDataField<number>;
    systemAmbientCelsius: UniversalDataField<number>;
  };
  canonicalMachine: Machine | null;
  fields: Record<string, UniversalDataField>;
}
