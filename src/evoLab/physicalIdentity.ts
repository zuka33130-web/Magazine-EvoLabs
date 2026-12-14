import type { Machine } from '../components/evoLabCore/types';

/** SHA-256 CIM identity or explicitly marked pre-SHA legacy platform hash. */
export const AGENT_PHYSICAL_MACHINE_ID_PATTERN = /^MCH-WIN-(?:[a-f0-9]{16}|[a-f0-9]{8}legacy)$/i;

export function hasAgentPhysicalIdentity(machine: Partial<Machine> | null | undefined): boolean {
  const declared = machine?.canonicalProvenance ?? machine?.overallProvenance;
  const agentOrigin = declared === 'AGENT_REPORTED' || declared === 'SYSTEM_REPORTED' || declared === 'MEASURED' || declared === 'DETECTED';
  return Boolean(
    agentOrigin
    && machine
    && machine.isDetected === true
    && machine.source === 'AUTODETECT'
    && typeof machine.id === 'string'
    && AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(machine.id)
    && !/^MCH-WIN-\d{10,}$/i.test(machine.id),
  );
}

function stableIdentity(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableIdentity).join(',')}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .filter(([, child]) => child !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, child]) => `${JSON.stringify(key)}:${stableIdentity(child)}`)
    .join(',')}}`;
}

/** Compatibility ID for old payloads only; new agents must supply SHA-256 CIM identity. */
export function createLegacyPhysicalMachineId(identity: unknown): string {
  const input = stableIdentity(identity);
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `MCH-WIN-${(hash >>> 0).toString(16).padStart(8, '0')}legacy`;
}
