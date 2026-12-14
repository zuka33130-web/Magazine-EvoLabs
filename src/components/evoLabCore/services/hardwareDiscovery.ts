// ============================================================================
// EVO LABS — LOCAL HARDWARE CATALOG LOOKUP & USER-ENTERED INTAKE
// No network request is performed by this module. A bundled catalog snapshot is
// not live manufacturer verification; absent fields remain UNKNOWN.
// ============================================================================

import { SubsystemType } from '../types';
import { HardwareComponent, HardwareCatalogProvider } from './hardwareCatalog';

export interface DiscoveryQuery {
  rawInput: string;
  categoryHint?: SubsystemType;
}

export type ManufacturerTier = 'TIER_1_OFFICIAL' | 'TIER_2_OFFICIAL_DOCS' | 'TIER_3_SECONDARY_CROSS';

export interface SourceReference {
  name: string;
  domain: string;
  url: string;
  tier: ManufacturerTier;
  documentType: 'PRODUCT_PAGE' | 'DATASHEET_PDF' | 'QVL_SUPPORT' | 'BENCH_SPECS';
  /** Date stored in the bundled snapshot, NOT a live fetch timestamp. */
  catalogRetrievedAt: string;
  liveVerifiedAt: null;
}

export interface DisambiguationOption {
  id: string;
  exactModel: string;
  manufacturer: string;
  family?: string;
  variant?: string;
  partNumber?: string;
  category: SubsystemType;
  keyDifferentiator: string;
  specsSummary: string;
  officialUrl?: string;
}

export type PipelineStage =
  | 'USER_QUERY'
  | 'NORMALIZATION'
  | 'LOCAL_CATALOG_LOOKUP'
  | 'MANUFACTURER_IDENTIFICATION'
  | 'STRUCTURED_EXTRACTION'
  | 'VALIDATION'
  | 'USER_REVIEW'
  | 'CATALOG_INSERT';

export interface PipelineLog {
  stage: PipelineStage;
  title: string;
  detail: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'WARNING';
  timestamp: string;
}

export interface StructuredExtractionResult {
  category: SubsystemType;
  manufacturer: string;
  family?: string;
  exactModel: string;
  variant?: string;
  partNumber?: string;
  revision?: string;
  specsSummary: string;
  specifications: Record<string, unknown>;
  unknownFields: string[];
  verifiedSources: SourceReference[];
  /** No percentage is manufactured for an offline lookup or a user declaration. */
  confidencePct: null;
  catalogConfidencePct: number | null;
  catalogRetrievedAt: string | null;
  sourceComponentId?: string;
  recordOrigin: 'LOCAL_CATALOG_SNAPSHOT' | 'USER_ENTERED_MANUAL_DRAFT';
  liveVerification: 'NOT_EXECUTED';
  epistemicAuditLog: string[];
  estimatedPriceUsd?: number;
}

export interface DiscoveryExecutionResult {
  success: boolean;
  needsDisambiguation: boolean;
  disambiguationCandidates?: DisambiguationOption[];
  extractedResult?: StructuredExtractionResult;
  pipelineLogs: PipelineLog[];
  validationWarnings: string[];
}

function normalizeIdentity(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\(r\)|\(tm\)|[®™]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function tokens(value: string): string[] {
  return [...new Set(normalizeIdentity(value).split(' ').filter(token => token.length > 0))];
}

function stableValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableValue).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${key}:${stableValue(item)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function unknownSpecFields(specifications: Record<string, unknown>): string[] {
  return Object.entries(specifications).filter(([, value]) =>
    value === null || value === undefined || (typeof value === 'string' && /UNKNOWN|NO ESPECIFICADO/i.test(value))
  ).map(([key]) => key);
}

function manualSpecifications(category: SubsystemType, query: string, manufacturer: string, partNumber?: string): Record<string, unknown> {
  const identity = { manufacturer, model: query, partNumber: partNumber || 'UNKNOWN' };
  const schemas: Partial<Record<SubsystemType, Record<string, unknown>>> = {
    motherboard: { socket: 'UNKNOWN', chipset: 'UNKNOWN', ramType: 'UNKNOWN', ramSlots: 'UNKNOWN', formFactor: 'UNKNOWN', pcieGen: 'UNKNOWN', m2Slots: 'UNKNOWN', sataPorts: 'UNKNOWN', powerConnectors: 'UNKNOWN' },
    cpu: { socket: 'UNKNOWN', cores: 'UNKNOWN', threads: 'UNKNOWN', tdpW: 'UNKNOWN', hasIGPU: 'UNKNOWN' },
    gpu: { vramGb: 'UNKNOWN', powerW: 'UNKNOWN', pcieGen: 'UNKNOWN', connectors: 'UNKNOWN', lengthMm: 'UNKNOWN', isDedicated: 'UNKNOWN' },
    ram: { capacityGb: 'UNKNOWN', modules: 'UNKNOWN', ramType: 'UNKNOWN', configuredSpeedMts: 'UNKNOWN', casLatency: 'UNKNOWN' },
    storage: { interface: 'UNKNOWN', capacityGb: 'UNKNOWN', formFactor: 'UNKNOWN', pcieGen: 'UNKNOWN' },
    psu: { wattageW: 'UNKNOWN', connectors: 'UNKNOWN', rating: 'UNKNOWN' },
    cooling: { type: 'UNKNOWN', socketSupport: 'UNKNOWN', tdpCapacityW: 'UNKNOWN', heightMm: 'UNKNOWN' },
    case: { supportedFormFactors: 'UNKNOWN', gpuClearanceMm: 'UNKNOWN', coolerClearanceMm: 'UNKNOWN' },
  };
  return { ...identity, ...(schemas[category] || { keySpecs: 'UNKNOWN' }) };
}

export class HardwareDiscoveryProvider {
  static normalizeInput(input: string, categoryHint?: SubsystemType): {
    cleaned: string;
    detectedManufacturer?: string;
    detectedPartNumber?: string;
    inferredCategory: SubsystemType | null;
    isPartNumberQuery: boolean;
  } {
    const cleaned = input.trim().replace(/\s+/g, ' ');
    const normalized = normalizeIdentity(cleaned);
    const catalog = HardwareCatalogProvider.getAllComponents();
    const manufacturers = [...new Set(catalog.map(component => component.manufacturer).filter(Boolean))]
      .sort((a, b) => b.length - a.length);
    const detectedManufacturer = manufacturers.find(manufacturer => {
      const needle = normalizeIdentity(manufacturer);
      return needle.length > 1 && new RegExp(`(?:^| )${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$| )`).test(normalized);
    });
    const partNumber = catalog.map(component => component.partNumber).filter((value): value is string => Boolean(value))
      .find(value => normalizeIdentity(value) === normalized || normalized.includes(normalizeIdentity(value)));
    const categoryCounts = new Map<SubsystemType, number>();
    if (!categoryHint && cleaned) {
      for (const component of catalog) {
        const identities = [component.model, component.partNumber || '', ...component.aliases].map(normalizeIdentity);
        if (identities.some(identity => identity && (identity === normalized || identity.includes(normalized) || normalized.includes(identity)))) {
          categoryCounts.set(component.category, (categoryCounts.get(component.category) || 0) + 1);
        }
      }
    }
    const inferred = categoryHint || [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    return {
      cleaned,
      detectedManufacturer,
      detectedPartNumber: partNumber?.toUpperCase(),
      inferredCategory: inferred,
      isPartNumberQuery: Boolean(partNumber),
    };
  }

  static async discoverHardware(query: DiscoveryQuery, selectedDisambiguationId?: string): Promise<DiscoveryExecutionResult> {
    const logs: PipelineLog[] = [];
    const pushLog = (stage: PipelineStage, title: string, detail: string, status: PipelineLog['status'] = 'COMPLETED') => {
      logs.push({ stage, title, detail, status, timestamp: new Date().toISOString() });
    };
    pushLog('USER_QUERY', 'Consulta local recibida', `Entrada declarada: "${query.rawInput}". Este módulo no ejecuta solicitudes HTTP ni rastreo web.`);
    const norm = this.normalizeInput(query.rawInput, query.categoryHint);
    pushLog('NORMALIZATION', 'Normalización de identidad', `Categoría: ${norm.inferredCategory || 'UNKNOWN'} · fabricante explícito: ${norm.detectedManufacturer || 'UNKNOWN'} · part number exacto: ${norm.detectedPartNumber || 'UNKNOWN'}.`);

    const catalog = HardwareCatalogProvider.getAllComponents();
    let candidates: HardwareComponent[] = [];
    if (selectedDisambiguationId) {
      const selected = catalog.find(component => component.id === selectedDisambiguationId);
      if (selected) candidates = [selected];
    } else if (norm.cleaned) {
      const queryTokens = tokens(norm.cleaned);
      const scoped = catalog.filter(component => !query.categoryHint || component.category === query.categoryHint);
      const tokenMatches = scoped.filter(component => {
        const haystack = normalizeIdentity([component.id, component.manufacturer, component.family || '', component.model, component.variant || '', component.partNumber || '', ...component.aliases].join(' '));
        return queryTokens.every(token => new RegExp(`(?:^| )${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$| )`).test(haystack));
      });
      const exactIdentity = tokenMatches.filter(component => [component.id, component.model, component.partNumber || '', ...component.aliases]
        .some(identity => normalizeIdentity(identity) === normalizeIdentity(norm.cleaned)));
      candidates = exactIdentity.length > 0 ? exactIdentity : tokenMatches;
    }

    pushLog('LOCAL_CATALOG_LOOKUP', 'Búsqueda en snapshot local (sin red)', `${candidates.length} coincidencia(s) por identidad/tokens completos. No se afirma descarga, lectura web ni contraste secundario.`);
    if (candidates.length > 1 && !selectedDisambiguationId) {
      pushLog('VALIDATION', 'Desambiguación obligatoria', 'Hay múltiples modelos/variantes; no se selecciona por orden alfabético ni similitud.', 'WARNING');
      return {
        success: true,
        needsDisambiguation: true,
        disambiguationCandidates: candidates.map(component => this.toOption(component)),
        pipelineLogs: logs,
        validationWarnings: ['Seleccioná el SKU/variante exacto. Una familia comercial no certifica PCB, revisión, VRM, conectores ni dimensiones de todas sus unidades.'],
      };
    }
    if (candidates.length === 0) {
      pushLog('VALIDATION', 'Sin coincidencia verificable en catálogo local', 'No se fabrica ficha, URL de búsqueda, precio ni conectores. Se puede crear un borrador manual USER_ENTERED con campos UNKNOWN.', 'WARNING');
      return {
        success: false,
        needsDisambiguation: false,
        pipelineLogs: logs,
        validationWarnings: ['Sin coincidencia completa en el snapshot local. Verificación web en vivo: NO DISPONIBLE / NO EJECUTADA.', 'No se seleccionó una variante distinta por substring (por ejemplo, 1 TB ≠ 2 TB).'],
      };
    }

    const extractedResult = this.fromCatalogComponent(candidates[0]);
    const validationWarnings = this.validateCoherence(extractedResult);
    pushLog('STRUCTURED_EXTRACTION', 'Copia de especificaciones del snapshot', `Origen ${candidates[0].id}; retrievedAt=${candidates[0].retrievedAt}. Fecha actual NO utilizada como prueba de verificación.`);
    pushLog('VALIDATION', 'Auditoría de contención', validationWarnings.join(' '), validationWarnings.length ? 'WARNING' : 'COMPLETED');
    pushLog('USER_REVIEW', 'Revisión manual pendiente', 'Los valores se muestran como CATÁLOGO LOCAL, no como campos verificados en vivo. Editar crea un registro USER_ENTERED separado.', 'PENDING');
    return { success: true, needsDisambiguation: false, extractedResult, pipelineLogs: logs, validationWarnings };
  }

  static createManualDraft(query: DiscoveryQuery, category: SubsystemType): StructuredExtractionResult {
    const norm = this.normalizeInput(query.rawInput, category);
    const exactModel = norm.cleaned || 'Componente sin modelo declarado';
    const specifications = manualSpecifications(category, exactModel, norm.detectedManufacturer || 'UNKNOWN', norm.detectedPartNumber);
    return {
      category,
      manufacturer: norm.detectedManufacturer || 'UNKNOWN',
      exactModel,
      partNumber: norm.detectedPartNumber,
      specsSummary: 'FICHA MANUAL USER_ENTERED · parámetros no cargados = UNKNOWN · sin verificación web',
      specifications,
      unknownFields: unknownSpecFields(specifications),
      verifiedSources: [],
      confidencePct: null,
      catalogConfidencePct: null,
      catalogRetrievedAt: null,
      recordOrigin: 'USER_ENTERED_MANUAL_DRAFT',
      liveVerification: 'NOT_EXECUTED',
      epistemicAuditLog: [
        'Borrador creado exclusivamente a partir de texto declarado por el usuario; no hubo consulta web.',
        'No se decodificaron prestaciones ni conectores desde el part number.',
        'Completar únicamente campos respaldados por manual/caja/etiqueta; lo demás debe permanecer UNKNOWN.',
      ],
    };
  }

  private static toOption(component: HardwareComponent): DisambiguationOption {
    return {
      id: component.id,
      exactModel: component.model,
      manufacturer: component.manufacturer,
      family: component.family,
      variant: component.variant,
      partNumber: component.partNumber,
      category: component.category,
      keyDifferentiator: [component.variant, component.partNumber ? `PN ${component.partNumber}` : null, component.revision ? `Rev ${component.revision}` : null, component.isDiscovered ? 'Registro local de usuario' : 'Snapshot base'].filter(Boolean).join(' · ') || 'Variante del catálogo local',
      specsSummary: component.specsSummary,
      officialUrl: component.officialUrl,
    };
  }

  private static fromCatalogComponent(component: HardwareComponent): StructuredExtractionResult {
    const verifiedSources: SourceReference[] = [];
    if (component.officialUrl) {
      try {
        const url = new URL(component.officialUrl);
        if (url.protocol === 'https:' || url.protocol === 'http:') {
          verifiedSources.push({
            name: `Referencia oficial declarada en snapshot (${component.manufacturer})`,
            domain: url.hostname,
            url: url.toString(),
            tier: 'TIER_1_OFFICIAL',
            documentType: 'PRODUCT_PAGE',
            catalogRetrievedAt: component.retrievedAt,
            liveVerifiedAt: null,
          });
        }
      } catch { /* invalid source URL is not converted into a search URL */ }
    }
    return {
      category: component.category,
      manufacturer: component.manufacturer,
      family: component.family,
      exactModel: component.model,
      variant: component.variant,
      partNumber: component.partNumber,
      revision: component.revision,
      specsSummary: component.specsSummary,
      specifications: { ...component.specifications },
      unknownFields: unknownSpecFields(component.specifications),
      verifiedSources,
      confidencePct: null,
      catalogConfidencePct: Number.isFinite(component.confidence) ? component.confidence : null,
      catalogRetrievedAt: component.retrievedAt || null,
      sourceComponentId: component.id,
      recordOrigin: 'LOCAL_CATALOG_SNAPSHOT',
      liveVerification: 'NOT_EXECUTED',
      epistemicAuditLog: [
        `Snapshot local ${component.id}; retrievedAt=${component.retrievedAt}. No se ejecutó fetch ni revalidación con el fabricante.`,
        ...(component.sources.length ? component.sources.map(source => `Referencia textual declarada: ${source}`) : ['Sin referencias textuales adjuntas en el snapshot.']),
        'La confianza histórica del catálogo se conserva como metadato y NO se presenta como certeza actual ni pericial.',
        'Editar cualquier valor genera un registro COMMUNITY / USER_ENTERED separado; no sobrescribe el snapshot base.',
      ],
      estimatedPriceUsd: component.estimatedPriceUsd,
    };
  }

  private static validateCoherence(result: StructuredExtractionResult): string[] {
    const warnings = ['Snapshot local sin verificación web en vivo; contrastar revisión/BIOS/QVL y ficha vigente antes de comprar o energizar hardware.'];
    const specs = result.specifications;
    if (String(specs.socket || '').toUpperCase() === 'AM5' && String(specs.ramType || specs.memoryGeneration || '').toUpperCase() === 'DDR4') {
      warnings.push('Incoherencia explícita: Socket AM5 con DDR4.');
    }
    if (!result.verifiedSources.length) warnings.push('No hay URL primaria estructurada en el registro local.');
    if (result.unknownFields.length) warnings.push(`Campos UNKNOWN: ${result.unknownFields.join(', ')}.`);
    return warnings;
  }

  static commitToCatalog(extraction: StructuredExtractionResult): HardwareComponent {
    const now = new Date().toISOString();
    const source = extraction.sourceComponentId ? HardwareCatalogProvider.findComponentById(extraction.sourceComponentId) : undefined;
    const unchanged = Boolean(source && stableValue(source.specifications) === stableValue(extraction.specifications));
    if (source && unchanged) return source;

    const component: HardwareComponent = {
      id: `user-record-${extraction.category}-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`,
      manufacturer: extraction.manufacturer || 'UNKNOWN',
      family: extraction.family,
      model: extraction.exactModel,
      variant: [extraction.variant, 'Registro USER_ENTERED'].filter(Boolean).join(' · '),
      partNumber: extraction.partNumber,
      revision: extraction.revision,
      category: extraction.category,
      specsSummary: extraction.specsSummary,
      specifications: extraction.specifications,
      aliases: [extraction.exactModel, extraction.partNumber || '', `${extraction.manufacturer} ${extraction.exactModel} [USER RECORD]`].filter(Boolean),
      sources: [...extraction.verifiedSources.map(item => `SNAPSHOT_REFERENCE_NOT_LIVE_VERIFIED // ${item.url}`), 'USER_ENTERED // edición manual en laboratorio; sin certificación automática'],
      officialUrl: extraction.verifiedSources[0]?.url,
      retrievedAt: now,
      confidence: 0,
      status: 'COMMUNITY',
      verificationStatus: 'USER_ENTERED',
      kind: extraction.partNumber ? 'EXACT_SKU' : 'BASE_MODEL',
      lifecycle: 'UNKNOWN',
      isDiscovered: true,
    };
    return HardwareCatalogProvider.addComponent(component, { allowDistinctUserRecord: true });
  }
}
