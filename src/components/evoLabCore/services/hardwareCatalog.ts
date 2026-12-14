// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — EXTENDED HARDWARE CATALOG & PROVIDER
// Architecture: HardwareCatalogProvider & Normalizer
// Principle: "NO SE ADIVINA. SE MIDE."
// ============================================================================

import {
  SubsystemType,
  EpistemicProvenance,
  BuildComponentItem,
  ComponentOwnershipState,
  HardwareGranularityKind,
  HardwareLifecycleState,
  DataVerificationStatus,
  SubsystemReplaceability,
} from '../types';
import { LOCAL_HARDWARE_SNAPSHOT } from './hardwareCatalogData';

export interface HardwareComponent {
  id: string;
  manufacturer: string;
  family?: string;
  model: string;
  variant?: string;
  partNumber?: string;
  sku?: string;
  revision?: string;
  kind?: HardwareGranularityKind;
  lifecycle?: HardwareLifecycleState;
  category: SubsystemType;
  specsSummary: string;
  specifications: Record<string, any>;
  aliases: string[];
  sources: string[];
  officialUrl?: string;
  retrievedAt: string;
  confidence?: number | null;
  status?: 'VERIFIED' | 'LOCAL_SNAPSHOT' | 'COMMUNITY' | 'ESTIMATED';
  verificationStatus?: DataVerificationStatus;
  replaceability?: SubsystemReplaceability;
  conflictingSources?: { source: string; claim: string }[];
  estimatedPriceUsd?: number;
  isDiscovered?: boolean;
}

export interface CatalogCoverage {
  manufacturersCovered: string[];
  categoriesCovered: SubsystemType[];
  modelsIndexed: number;
  lastUpdate: string;
  missingFields: string[];
  knownGaps: string[];
}

export class HardwareNormalizer {
  /**
   * Cleans and normalizes commercial or vendor strings (e.g. "12th Gen Intel(R) Core(TM) i3-1220P" -> "Intel Core i3-1220P")
   */
  static normalizeModelName(rawInput: string): string {
    if (!rawInput) return '';
    let cleaned = rawInput.trim();

    // Strip trademarks, clock speeds, and extra Windows descriptor noise
    cleaned = cleaned
      .replace(/\(R\)|\(TM\)/gi, '')
      .replace(/@\s*[\d.]+\s*(GHz|MHz)/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Handle "12th Gen Intel Core i3-1220P" -> "Intel Core i3-1220P"
    cleaned = cleaned.replace(/^\d+(?:st|nd|rd|th)\s+Gen\s+/i, '');

    // Do not insert a brand/product family from numeric substrings (e.g. Ryzen 5 7600 is not Radeon RX 7600).

    return cleaned;
  }

  /**
   * Generates a normalized signature for duplicate checking
   */
  static generateSignature(mfr: string, model: string, partNumber?: string, revision?: string): string {
    const cleanMfr = (mfr || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanModel = (model || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanPart = (partNumber || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanRev = (revision?.trim() ? revision : 'unknown-revision').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${cleanMfr}:${cleanPart || cleanModel}:${cleanRev}`;
  }
}

export class HardwareCatalogProvider {
  private static localComponents: HardwareComponent[] = [...LOCAL_HARDWARE_SNAPSHOT];

  private static STORAGE_KEY = 'evo_discovered_components_v1';

  /**
   * Load any user-discovered hardware from persistent storage
   */
  private static loadDiscovered(): HardwareComponent[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = window.localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const validCategories = new Set<SubsystemType>(['cpu', 'ram', 'gpu', 'storage', 'motherboard', 'psu', 'cooling', 'case', 'fans', 'expansion', 'peripherals', 'kernel', 'network', 'display']);
      return parsed.flatMap((entry: unknown): HardwareComponent[] => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
        const c = entry as Partial<HardwareComponent>;
        if (c.isDiscovered !== true || typeof c.id !== 'string' || typeof c.manufacturer !== 'string' || typeof c.model !== 'string' || !c.category || !validCategories.has(c.category) || typeof c.specsSummary !== 'string') return [];
        // Browser persistence is user-controlled, never proof of manufacturer verification.
        return [{
          ...c,
          id: c.id,
          manufacturer: c.manufacturer,
          model: c.model,
          category: c.category,
          specsSummary: c.specsSummary,
          specifications: c.specifications && typeof c.specifications === 'object' && !Array.isArray(c.specifications) ? c.specifications : {},
          aliases: Array.isArray(c.aliases) ? c.aliases.filter((a): a is string => typeof a === 'string') : [],
          sources: Array.isArray(c.sources) ? c.sources.filter((a): a is string => typeof a === 'string') : ['Registro local del usuario'],
          retrievedAt: typeof c.retrievedAt === 'string' ? c.retrievedAt : '',
          confidence: 0,
          status: 'COMMUNITY',
          lifecycle: c.lifecycle || 'UNKNOWN',
          replaceability: c.replaceability || 'UNKNOWN',
          verificationStatus: c.verificationStatus === 'USER_ENTERED' ? 'USER_ENTERED' : c.conflictingSources?.length ? 'CONFLICTING_DATA' : 'UNVERIFIED',
          isDiscovered: true,
        }];
      });
    } catch {
      return [];
    }
  }

  /**
   * Returns all components (built-in verified + official registry + user-discovered)
   */
  static getAllComponents(): HardwareComponent[] {
    const discovered = this.loadDiscovered();
    const existingIds = new Set(this.localComponents.map((c) => c.id));
    const discoveredFiltered = discovered.filter((d) => !existingIds.has(d.id));
    return [...this.localComponents, ...discoveredFiltered];
  }

  static getComponentsByCategory(category: SubsystemType): HardwareComponent[] {
    return this.getAllComponents().filter((c) => c.category === category);
  }

  static findComponentById(id: string): HardwareComponent | undefined {
    return this.getAllComponents().find((c) => c.id === id);
  }

  /** Exact model/alias/part-number identity; never a substring or fuzzy auto-selection. */
  static findExactBuildItem(category: SubsystemType, value: unknown): BuildComponentItem | undefined {
    if (typeof value !== 'string' || !value.trim() || /^(UNKNOWN|null|undefined)$/i.test(value.trim())) return undefined;
    const normalize = (input: string) => input.toLowerCase()
      .replace(/\(r\)|\(tm\)/gi, '').replace(/@\s*[\d.]+\s*(ghz|mhz)/gi, '').replace(/\s+/g, ' ').trim();
    const target = normalize(value);
    const found = this.getAllComponents().find(component => component.category === category && (
      normalize(component.model) === target
      || Boolean(component.partNumber && normalize(component.partNumber) === target)
      || component.aliases.some(alias => normalize(alias) === target)
    ));
    return found ? this.toBuildItem(found) : undefined;
  }

  /**
   * Checks if an incoming component already exists in the catalog (Duplicate Prevention)
   */
  static checkDuplicate(candidate: Partial<HardwareComponent>): HardwareComponent | undefined {
    const all = this.getAllComponents();
    if (candidate.id) {
      const byId = all.find((c) => c.id.toLowerCase() === candidate.id?.toLowerCase());
      if (byId) return byId;
    }

    const candidateSig = HardwareNormalizer.generateSignature(
      candidate.manufacturer || '',
      candidate.model || '',
      candidate.partNumber,
      candidate.revision
    );

    return all.find((c) => {
      const sig = HardwareNormalizer.generateSignature(
        c.manufacturer,
        c.model,
        c.partNumber,
        c.revision
      );
      return sig === candidateSig;
    });
  }

  /**
   * Searches the catalog by model name, aliases, manufacturer or part number
   */
  static searchComponents(query: string, category?: SubsystemType): HardwareComponent[] {
    const clean = query.trim().toLowerCase();
    if (!clean) return category ? this.getComponentsByCategory(category) : this.getAllComponents();

    return this.getAllComponents().filter((c) => {
      if (category && c.category !== category) return false;
      const matchModel = c.model.toLowerCase().includes(clean);
      const matchMfr = c.manufacturer.toLowerCase().includes(clean);
      const matchPart = c.partNumber?.toLowerCase().includes(clean) || false;
      const matchAliases = c.aliases.some((a) => a.toLowerCase().includes(clean));
      const matchSummary = c.specsSummary.toLowerCase().includes(clean);
      return matchModel || matchMfr || matchPart || matchAliases || matchSummary;
    });
  }

  /**
   * Incorporate a new verified component into the catalog with duplicate checking and persistence
   */
  static addComponent(component: HardwareComponent, options?: { allowDistinctUserRecord?: boolean }): HardwareComponent {
    const duplicate = options?.allowDistinctUserRecord ? undefined : this.checkDuplicate(component);
    if (duplicate) {
      // Return existing entry to avoid duplicating
      return duplicate;
    }

    const discovered = this.loadDiscovered();
    const existingIndex = discovered.findIndex((c) => c.id === component.id);

    const enriched: HardwareComponent = {
      ...component,
      isDiscovered: true,
      kind: component.kind || (component.partNumber ? 'EXACT_SKU' : 'BASE_MODEL'),
      lifecycle: component.lifecycle || 'UNKNOWN',
      retrievedAt: component.retrievedAt || new Date().toISOString(),
      status: 'COMMUNITY',
      confidence: 0,
      verificationStatus: component.verificationStatus === 'USER_ENTERED' ? 'USER_ENTERED' : component.conflictingSources?.length ? 'CONFLICTING_DATA' : 'UNVERIFIED',
    };

    if (existingIndex >= 0) {
      discovered[existingIndex] = enriched;
    } else {
      discovered.unshift(enriched);
    }

    try {
      window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(discovered));
    } catch (e) {
      console.warn('[EVO CATALOG] Failed to save discovered hardware to localStorage:', e);
    }

    // Dispatch event so any open view reactively refreshes
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('evo_catalog_updated', {
          detail: { component: enriched },
        })
      );
    }

    return enriched;
  }

  /**
   * Converts a HardwareComponent to a BuildComponentItem for the Builder & Compatibility Engine
   */
  static toBuildItem(c: HardwareComponent, ownershipState: ComponentOwnershipState = 'SELECTED'): BuildComponentItem {
    return {
      id: c.id,
      subsystem: c.category,
      model: c.model,
      manufacturer: c.manufacturer,
      family: c.family,
      partNumber: c.partNumber,
      sku: c.partNumber || c.id,
      revision: c.revision,
      kind: c.kind || (c.partNumber ? 'EXACT_SKU' : 'BASE_MODEL'),
      lifecycle: c.lifecycle || 'UNKNOWN',
      specsSummary: c.specsSummary,
      specifications: { ...c.specifications },
      estimatedPriceUsd: c.estimatedPriceUsd,
      ownershipState,
      verificationStatus: c.verificationStatus === 'MANUFACTURER_VERIFIED' && c.status === 'VERIFIED' && /^https:\/\//i.test(c.officialUrl || '')
        ? 'MANUFACTURER_VERIFIED'
        : c.verificationStatus === 'USER_ENTERED' ? 'USER_ENTERED' : c.conflictingSources?.length ? 'CONFLICTING_DATA' : 'UNVERIFIED',
      replaceability: c.replaceability || 'UNKNOWN',
      valueRating: 'UNKNOWN',
      valueRationale: c.estimatedPriceUsd === undefined
        ? 'Precio UNKNOWN: no se emite una valoración costo-rendimiento ni se asigna un default.'
        : 'Precio ingresado en un registro local; no es cotización actual. La relación costo-rendimiento requiere objetivo, carga, fecha y fuente comercial.',
      sources: c.sources,
      lastVerifiedAt: c.verificationStatus === 'MANUFACTURER_VERIFIED' && c.status === 'VERIFIED' ? c.retrievedAt : undefined,
      catalogSnapshotAt: c.retrievedAt || undefined,
      variantRequiredForPhysicalCompatibility: c.kind === 'BASE_MODEL',
      conflictingSources: c.conflictingSources,
    };
  }

  /**
   * Returns BuildComponentItems for a given category (built-in + discovered)
   */
  static getBuildItemsByCategory(category: SubsystemType): BuildComponentItem[] {
    return this.getComponentsByCategory(category).map((c) => this.toBuildItem(c));
  }

  static getCatalogCoverage(): CatalogCoverage {
    const all = this.getAllComponents();
    const manufacturers = Array.from(new Set(all.map((c) => c.manufacturer)));
    const categories = Array.from(new Set(all.map((c) => c.category)));
    return {
      manufacturersCovered: manufacturers,
      categoriesCovered: categories,
      modelsIndexed: all.length,
      lastUpdate: all.map(c => Date.parse(c.retrievedAt)).filter(Number.isFinite).sort((a, b) => b - a)[0]
        ? new Date(Math.max(...all.map(c => Date.parse(c.retrievedAt)).filter(Number.isFinite))).toISOString().slice(0, 10)
        : 'UNKNOWN',
      missingFields: ['GPU Clearance in mm for Cases', 'Exact BIOS Release Version per Board Unit'],
      knownGaps: ['Laptop Motherboards and proprietary OEM chassis dimensions require manual measurement'],
    };
  }
}
