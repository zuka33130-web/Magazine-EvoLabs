import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CANONICAL_LABS, CANONICAL_TOMES } from '../src/data/evoCatalog.ts';
import { EVO_MASTER_TOOLS_CATALOG } from '../src/data/evoToolsData.ts';
import { EVO_SCHOOL_LEVELS, EVO_TOMES_PEDAGOGY, EVO_LAB_GUIDES } from '../src/data/evoLearningPaths.ts';
import { TOME_DETAILED_CURRICULUM } from '../src/data/tomeDetailedCurriculum.ts';
import { ALL_EXAM_BANKS } from '../src/components/exam/data/index.ts';
import { auditCatalogCapabilities, SURFACE_CAPABILITIES, TOOL_SURFACE_BINDINGS, LAB_SURFACE_BINDINGS } from '../src/evoLab/capabilities.ts';
import { EVO_MAGAZINE_200_TITLES } from '../src/data/tomo02Magazine200.ts';
import { EVO_WINDOWS_40_ARTICLES } from '../src/data/tomo02Magazine40.ts';
import { TOMO_02_LEGACY_REUSE_MAP } from '../src/data/tomo02LegacyReuseMap.ts';
import { EvoCurriculumEngine } from '../src/education/curriculumEngine.ts';
import { EvoContentFactory } from '../src/authoring/factory.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (file: string) => path.relative(root, file).split(path.sep).join('/');
const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
const traversalSkip = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next']);
const inactiveInventoryDirs = new Set(['archive']);
const rootGeneratedOutputDirs = new Set(['artifacts']);
const compareFiles = (a: string, b: string) => rel(a) < rel(b) ? -1 : rel(a) > rel(b) ? 1 : 0;

function walk(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).flatMap(name => {
    if (traversalSkip.has(name) || (path.resolve(directory) === root && rootGeneratedOutputDirs.has(name))) return [];
    const absolute = path.join(directory, name);
    return statSync(absolute).isDirectory() ? walk(absolute) : [absolute];
  });
}

const generatedInventoryFiles = new Set(['docs/architecture/EVO_SYSTEM_INVENTORY.json', 'docs/architecture/EVO_SYSTEM_INVENTORY.md'].map(file => path.resolve(root, file)));
const isSkippedPath = (file: string) => {
  const segments = rel(file).split('/');
  return segments.some(segment => traversalSkip.has(segment) || inactiveInventoryDirs.has(segment)) || rootGeneratedOutputDirs.has(segments[0]);
};

// Git is authoritative when available: ignored editor/OS/test artifacts must never
// alter an inventory that CI reproduces from a clean checkout. The filesystem walk
// remains an explicit fallback for source archives distributed without .git.
let selectionSource: 'GIT_LS_FILES' | 'FILESYSTEM_FALLBACK' = 'FILESYSTEM_FALLBACK';
let versionableFiles: string[] | null = null;
try {
  const output = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  versionableFiles = [...new Set(output.split('\0').filter(Boolean).map(file => path.resolve(root, file)))]
    .filter(file => file.startsWith(`${root}${path.sep}`) && existsSync(file) && statSync(file).isFile())
    .sort(compareFiles);
  selectionSource = 'GIT_LS_FILES';
} catch { /* Source tarball without Git metadata: deterministic recursive walk. */ }

const selectedFiles = versionableFiles ?? walk(root).sort(compareFiles);
const activeVersionableFiles = selectedFiles.filter(file => !isSkippedPath(file) && !generatedInventoryFiles.has(path.resolve(file)));
const allFiles = [...activeVersionableFiles];
const archivedFiles = selectedFiles.filter(file => rel(file).split('/').includes('archive'));
const generatedPresent = selectedFiles.filter(file => generatedInventoryFiles.has(path.resolve(file)));
const otherExcludedFiles = selectedFiles.filter(file => isSkippedPath(file) && !rel(file).split('/').includes('archive') && !generatedInventoryFiles.has(path.resolve(file)));
const filesystemActive = new Set(walk(root).filter(file => !isSkippedPath(file) && !generatedInventoryFiles.has(path.resolve(file))).map(file => path.resolve(file)));
const gitActive = new Set(activeVersionableFiles.map(file => path.resolve(file)));
const gitOnlyMissingFromFilesystemWalk = versionableFiles ? [...gitActive].filter(file => !filesystemActive.has(file)).map(rel).sort() : [];
const reconciliationBalanced = selectedFiles.length === allFiles.length + archivedFiles.length + generatedPresent.length + otherExcludedFiles.length
  && gitOnlyMissingFromFilesystemWalk.length === 0;
const fileReconciliation = {
  selectionSource,
  equation: 'versionableFiles = activeInventoryFiles + archiveReserveFiles + generatedInventoryFiles + otherSkippedPathFiles',
  versionableFiles: selectedFiles.length,
  activeInventoryFiles: allFiles.length,
  archiveReserveFiles: archivedFiles.length,
  generatedInventoryFiles: generatedPresent.length,
  otherSkippedPathFiles: otherExcludedFiles.length,
  ignoredFilesystemEntriesExcluded: versionableFiles !== null,
  gitOnlyMissingFromFilesystemWalk,
  status: reconciliationBalanced ? 'PASS' : 'FAIL',
};
if (!reconciliationBalanced) throw new Error(`INVENTORY_RECONCILIATION_FAILED: ${JSON.stringify(fileReconciliation)}`);
const filesUnder = (prefix: string) => allFiles.filter(file => rel(file) === prefix || rel(file).startsWith(`${prefix}/`));
const sourceFiles = allFiles.filter(file => /^src\/.*\.(ts|tsx)$/.test(rel(file)) && !/\.test\.(ts|tsx)$/.test(rel(file)));
const consumers = new Map<string, Set<string>>();
const unresolvedImports: { file: string; specifier: string }[] = [];

function resolveImport(fromFile: string, specifier: string): string | null {
  let base: string | null = null;
  if (specifier.startsWith('.')) base = path.resolve(path.dirname(fromFile), specifier);
  else if (specifier.startsWith('@/')) base = path.resolve(root, specifier.slice(2));
  else if (specifier.startsWith('/components/')) base = path.resolve(root, 'src/components', specifier.slice('/components/'.length));
  else if (specifier === '/components') base = path.resolve(root, 'src/components');
  else if (specifier.startsWith('components/')) base = path.resolve(root, 'src', specifier);
  else return null; // package or browser URL
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.mjs`, `${base}.css`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')];
  return candidates.find(candidate => existsSync(candidate) && statSync(candidate).isFile()) || null;
}

function importsOf(file: string, includeTypeOnly = true): string[] {
  let text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  if (!includeTypeOnly) text = text.replace(/(?:import|export)\s+type\s+[^'";]*?\s+from\s*['"][^'"]+['"]\s*;?/g, '');
  const specifiers = new Set<string>();
  for (const match of text.matchAll(/(?:import|export)\s+(?:type\s+)?[^'";]*?\s+from\s*['"]([^'"]+)['"]/g)) specifiers.add(match[1]);
  for (const match of text.matchAll(/import\s*['"]([^'"]+)['"]/g)) specifiers.add(match[1]);
  for (const match of text.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) specifiers.add(match[1]);
  return [...specifiers];
}

for (const file of sourceFiles) {
  for (const specifier of importsOf(file)) {
    const resolved = resolveImport(file, specifier);
    if (!resolved) {
      if (specifier.startsWith('.') || specifier.startsWith('@/') || specifier.includes('components')) unresolvedImports.push({ file: rel(file), specifier });
      continue;
    }
    const key = path.resolve(resolved);
    if (!consumers.has(key)) consumers.set(key, new Set());
    consumers.get(key)!.add(rel(file));
  }
}

function collectReachable(entrypoint: string): Set<string> {
  const visited = new Set<string>();
  const queue = [path.resolve(root, entrypoint)];
  while (queue.length) {
    const current = queue.pop()!;
    if (visited.has(current) || !existsSync(current)) continue;
    visited.add(current);
    if (!/\.(ts|tsx|js|jsx|mjs)$/.test(current)) continue;
    for (const specifier of importsOf(current, false)) {
      const resolved = resolveImport(current, specifier);
      if (resolved && !visited.has(resolved)) queue.push(resolved);
    }
  }
  return visited;
}

const runtimeGraphs = [
  { runtime: 'BROWSER_SPA', entrypoint: 'src/main.tsx', reachable: collectReachable('src/main.tsx') },
  { runtime: 'EXPRESS_API', entrypoint: 'server.ts', reachable: collectReachable('server.ts') },
];
const reachable = runtimeGraphs[0].reachable;
const runtimeReachable = new Set(runtimeGraphs.flatMap(graph => [...graph.reachable]));

const disconnectedSource = sourceFiles
  .filter(file => !runtimeReachable.has(path.resolve(file)))
  .map(file => ({
    path: rel(file),
    consumers: [...(consumers.get(path.resolve(file)) || [])].sort(),
    classification: (consumers.get(path.resolve(file))?.size || 0) > 0 ? 'TRANSITIVE_NOT_RUNTIME_REACHABLE' : 'NO_STATIC_CONSUMER',
  }));

const hashGroups = new Map<string, string[]>();
for (const file of allFiles.filter(file => /\.(ts|tsx|mjs|json|md)$/.test(file) && statSync(file).size > 128)) {
  const digest = sha256(file);
  hashGroups.set(digest, [...(hashGroups.get(digest) || []), rel(file)]);
}
const exactDuplicates = [...hashGroups.entries()].filter(([, files]) => files.length > 1).map(([digest, files]) => ({ sha256: digest, files }));

const uniqueExamBanks = [...new Map(Object.values(ALL_EXAM_BANKS).map(bank => [bank.tomoId, bank])).values()];
const capabilityAudit = auditCatalogCapabilities();
const curriculumAudit = new EvoCurriculumEngine().audit();
const authoringRegistry = EvoContentFactory.getRegistry();
const authoringAudit = EvoContentFactory.validateAll();
const canonicalTomo04Title = CANONICAL_TOMES.find(tomo => tomo.id === '04')?.title;
const authoringSeedResolved = authoringAudit.isValid
  && authoringRegistry.tomos.find(tomo => tomo.id === 'tomo-04')?.title === canonicalTomo04Title
  && authoringRegistry.tomos.find(tomo => tomo.id === 'tomo-04')?.targetSkills.includes('comp-notebook-repair') === true
  && authoringRegistry.tomos.find(tomo => tomo.id === 'tomo-04')?.targetSkills.includes('comp-frametime-metrology') === false
  && authoringRegistry.evidences.every(evidence => evidence.provenance !== 'MEASURED' && evidence.provenance !== 'SYSTEM_REPORTED');
const tomos = CANONICAL_TOMES.map(tomo => {
  const bank = uniqueExamBanks.find(item => item.tomoNumber === tomo.tomoNumber);
  const labs = CANONICAL_LABS.filter(lab => lab.tomo === tomo.tomoNumber);
  const curriculum = TOME_DETAILED_CURRICULUM[tomo.tomoNumber];
  return {
    id: tomo.id,
    title: tomo.title,
    editorialStatus: tomo.editorialStatus,
    runtimeStatus: tomo.runtimeStatus,
    magazineStatus: tomo.magazineStatus,
    pedagogicalProfile: Boolean(EVO_TOMES_PEDAGOGY[tomo.tomoNumber]),
    detailedCurriculum: Boolean(curriculum),
    examQuestions: bank?.questions.length || 0,
    examStatus: bank?.isUnderDevelopment || !bank?.questions.length ? 'INCOMPLETE' : 'AVAILABLE',
    availableLabs: labs.filter(lab => lab.status === 'DISPONIBLE').length,
    developingLabs: labs.filter(lab => lab.status !== 'DISPONIBLE').length,
    missingCurriculumToolIds: (curriculum?.associatedToolIds || []).filter(id => !EVO_MASTER_TOOLS_CATALOG.some(tool => tool.id === id)),
  };
});

const tools = EVO_MASTER_TOOLS_CATALOG.map(tool => ({
  id: tool.id,
  name: tool.name,
  status: tool.status,
  sourceComponent: tool.sourceComponent,
  sourceExists: existsSync(path.resolve(root, tool.sourceComponent)),
  surfaceId: TOOL_SURFACE_BINDINGS[tool.id],
  capability: SURFACE_CAPABILITIES[TOOL_SURFACE_BINDINGS[tool.id]]?.kind || 'UNREGISTERED',
  consumers: [...(consumers.get(path.resolve(root, tool.sourceComponent)) || [])].sort(),
}));

const labs = CANONICAL_LABS.map(lab => ({
  id: lab.id,
  title: lab.title,
  tomo: lab.tomo,
  kind: lab.kind,
  status: lab.status,
  target: lab.target,
  surfaceId: LAB_SURFACE_BINDINGS[lab.id] || null,
  capability: lab.status === 'DISPONIBLE' ? SURFACE_CAPABILITIES[LAB_SURFACE_BINDINGS[lab.id] || '']?.kind || 'UNBOUND' : 'NOT_APPLICABLE',
}));

let git: Record<string, unknown> = {};
const gitText = (args: string[]): string | null => {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; }
  catch { return null; }
};
try {
  const branch = gitText(['branch', '--show-current']);
  git = {
    branch, head: gitText(['rev-parse', 'HEAD']), main: gitText(['rev-parse', 'main']),
    remoteBranchHead: branch ? gitText(['rev-parse', '--verify', `origin/${branch}`]) : null,
    workingTreeChanges: (gitText(['status', '--short']) || '').split('\n').filter(Boolean).length,
  };
} catch { git = { error: 'GIT_METADATA_UNAVAILABLE' }; }

const report = {
  schemaVersion: 'EVO_SYSTEM_INVENTORY_V1',
  generatedAtUtc: new Date().toISOString(),
  method: 'Static relative/alias import graph from src/main.tsx (including React.lazy), canonical catalog cross-check, SHA-256 exact duplicate scan. Absence of static consumer is an audit signal, not automatic deletion authority.',
  git,
  fileReconciliation,
  totals: {
    repositoryFilesExcludingGeneratedAndArchive: allFiles.length,
    frontendSourceModules: sourceFiles.length,
    reachableFrontendModules: sourceFiles.filter(file => reachable.has(path.resolve(file))).length,
    runtimeReachableSourceModules: sourceFiles.filter(file => runtimeReachable.has(path.resolve(file))).length,
    tomos: CANONICAL_TOMES.length,
    schoolLevels: EVO_SCHOOL_LEVELS.length,
    pedagogicalProfiles: Object.keys(EVO_TOMES_PEDAGOGY).length,
    detailedCurricula: Object.keys(TOME_DETAILED_CURRICULUM).length,
    examBanks: uniqueExamBanks.length,
    canonicalLabs: CANONICAL_LABS.length,
    availableLabs: CANONICAL_LABS.filter(lab => lab.status === 'DISPONIBLE').length,
    labGuides: Object.keys(EVO_LAB_GUIDES).length,
    masterTools: EVO_MASTER_TOOLS_CATALOG.length,
    capabilityBoundaries: Object.keys(SURFACE_CAPABILITIES).length,
    tomo02MagazineHeadlines: EVO_MAGAZINE_200_TITLES.length,
    tomo02Magazine40Articles: EVO_WINDOWS_40_ARTICLES.length,
    legacyTomo02Mappings: TOMO_02_LEGACY_REUSE_MAP.length,
    publicAssets: filesUnder('public').length,
    documents: filesUnder('docs').filter(file => file.endsWith('.md')).length,
    testAndVerificationScripts: filesUnder('scripts').length,
    agentSourceModules: filesUnder('evo-agent/src').filter(file => /\.(ts|tsx)$/.test(file)).length,
  },
  runtimeEntrypoints: runtimeGraphs.map(graph => ({ runtime: graph.runtime, entrypoint: graph.entrypoint, reachableModules: [...graph.reachable].filter(file => /\.(ts|tsx|js|jsx|mjs)$/.test(file)).length, reachableSrcModules: sourceFiles.filter(file => graph.reachable.has(path.resolve(file))).length })),
  capabilityAudit,
  curriculumAudit,
  authoringAudit,
  tomos,
  tools,
  labs,
  disconnectedSource,
  unresolvedImports,
  exactDuplicates,
  evaluatedFindings: [
    {
      id: 'finding-authoring-seed', severity: 'MEDIUM', status: authoringSeedResolved ? 'RESOLVED' : 'OPEN',
      area: 'src/authoring/{factory,canonicalAdapter,validator}.ts',
      finding: authoringSeedResolved
        ? `Legacy seed replaced by canonical projection; verified Tomo 04=${canonicalTomo04Title}, notebook skill binding and zero MEASURED/SYSTEM_REPORTED authoring evidence.`
        : 'Canonical Authoring audit regressed: Tomo 04 identity/skill binding, validation errors or unsupported MEASURED provenance require attention.',
      decision: 'Factory projects Curriculum V1, isolates TEMPLATE_EXAMPLE fixtures and rejects unsupported provenance; do not emit provenance upgrades.',
    },
    { id: 'finding-exam-mastery-label', severity: 'MEDIUM', status: 'CONTAINED', area: 'src/components/exam', finding: 'Legacy SOLID_MASTERY label can be misread as competency mastery.', decision: 'Preserve attempt history, project every attempt as COMPREHENSION_ONLY, and calculate competency mastery in EvoLearningEngine.' },
    { id: 'finding-diagnostic-test', severity: 'HIGH', status: 'RESOLVED_ARCHIVED', area: 'archive/manifest.json#diagnostic-test.ts', finding: 'Disconnected ad-hoc script wrote to a real Firestore collection.', decision: 'Retired from active root in EVO_ARCHIVE_RESERVE_V1 with SHA-256; never execute against production.' },
    { id: 'finding-legacy-browser-runner', severity: 'MEDIUM', status: 'RESOLVED_ARCHIVED', area: 'archive/manifest.json#test-runner.mjs', finding: 'Legacy runner cleared localStorage and depended on obsolete selectors/localhost.', decision: 'Retired from active root; current Playwright harnesses use isolated browser contexts and relative preview URLs.' },
    { id: 'finding-extracted-lockfile', severity: 'LOW', status: 'RESOLVED_ARCHIVED', area: 'archive/manifest.json#temp_zip_extracted/package-lock.json', finding: 'Orphaned extraction lockfile differed from canonical dependency snapshot.', decision: 'Preserved with checksum outside active install roots.' },
  ],
};

const checkOnly = process.argv.includes('--check');
const outDir = path.join(root, 'docs/architecture');
const jsonPath = path.join(outDir, 'EVO_SYSTEM_INVENTORY.json');
const mdPath = path.join(outDir, 'EVO_SYSTEM_INVENTORY.md');
const serializedReport = `${JSON.stringify(report, null, 2)}\n`;
const md = `# EVO LABS — Inventario técnico reproducible\n\nGenerado: ${report.generatedAtUtc} · Esquema: \`${report.schemaVersion}\`\n\n## Estado Git\n\n- Rama: \`${git.branch}\` · HEAD: \`${git.head}\` · main: \`${git.main}\`\n- HEAD de la rama remota actual: \`${git.remoteBranchHead || 'NO_PUBLICADA'}\`\n- Cambios de working tree al generar: **${git.workingTreeChanges}** (incluye trabajo posterior sin commit; HEAD no es el inventario funcional completo).\n\n## Totales\n\n| Recurso | Cantidad |\n|---|---:|\n${Object.entries(report.totals).map(([key, value]) => `| ${key} | ${value} |`).join('\n')}\n\n## Reconciliación con Git / checkout limpio\n\n- Selección reproducible: \`git ls-files -co --exclude-standard -z\`; un paquete fuente sin \`.git\` usa el walker determinista equivalente y debe satisfacer la misma ecuación. El método efectivo queda registrado en el JSON, sin convertir esa diferencia ambiental en drift funcional.\n- Ecuación: **${fileReconciliation.versionableFiles} archivos seleccionados = ${fileReconciliation.activeInventoryFiles} activos + ${fileReconciliation.archiveReserveFiles} Reserva + ${fileReconciliation.generatedInventoryFiles} inventarios generados + ${fileReconciliation.otherSkippedPathFiles} otras rutas excluidas**.\n- Estado: **${fileReconciliation.status}** · archivos activos de la selección ausentes del walker: **${gitOnlyMissingFromFilesystemWalk.length}**.\n\n## Matriz de tomos\n\n| Tomo | Reader | Magazine | Currículo | Examen | Labs activos / desarrollo | Herramientas rotas |\n|---|---|---|---|---:|---:|---:|\n${tomos.map(tomo => `| ${tomo.id} · ${tomo.title} | ${tomo.runtimeStatus} | ${tomo.magazineStatus} | ${tomo.detailedCurriculum ? 'Sí' : 'No'} | ${tomo.examStatus} (${tomo.examQuestions}) | ${tomo.availableLabs} / ${tomo.developingLabs} | ${tomo.missingCurriculumToolIds.join(', ') || '0'} |`).join('\n')}\n\n## Auditoría de conexión\n\n- Labs disponibles sin superficie: **${capabilityAudit.unboundAvailableLabs.length}**\n- Tools sin binding: **${capabilityAudit.unboundTools.length}**\n- Bindings inválidos: **${capabilityAudit.invalidBindings.length}**\n- Imports internos sin resolver: **${unresolvedImports.length}**\n- Módulos fuente sin camino estático desde los entrypoints \`main.tsx\` / \`server.ts\`: **${disconnectedSource.length}** (revisar consumidores antes de archivar; plantillas/tests/entrypoints separados pueden ser legítimos).\n- Grupos de duplicados exactos SHA-256: **${exactDuplicates.length}**.\n\n## Hallazgos evaluados y decisiones\n\n${report.evaluatedFindings.map(item => `- **${item.id} · ${item.severity} · ${item.status} · ${item.area}** — ${item.finding} **Decisión:** ${item.decision}`).join('\n')}\n\n## Trazabilidad completa\n\nEl detalle por tomo, laboratorio, herramienta, target, capacidad, consumidor, hash duplicado e import roto está en \`EVO_SYSTEM_INVENTORY.json\`. Regenerar con \`npm run evo:inventory\`.\n`;
if (checkOnly) {
  const stripVolatile = (value: any, topLevel = true): any => {
    if (Array.isArray(value)) return value.map(item => stripVolatile(item, false));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => key !== 'generatedAtUtc' && key !== 'validatedAt' && !(topLevel && key === 'git'))
      .map(([key, child]) => [
        key,
        topLevel && key === 'fileReconciliation' && child && typeof child === 'object'
          ? Object.fromEntries(Object.entries(child).filter(([methodKey]) => methodKey !== 'selectionSource' && methodKey !== 'ignoredFilesystemEntriesExcluded').map(([methodKey, methodValue]) => [methodKey, stripVolatile(methodValue, false)]))
          : stripVolatile(child, false),
      ]));
  };
  const previous = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')) : null;
  const previousMd = existsSync(mdPath) ? readFileSync(mdPath, 'utf8') : '';
  const stableMd = (text: string) => text.slice(text.indexOf('## Totales'));
  const drift: string[] = [];
  if (!previous || JSON.stringify(stripVolatile(previous)) !== JSON.stringify(stripVolatile(report))) {
    const changedKeys = previous ? Object.keys(report).filter(key => JSON.stringify((stripVolatile(previous) as any)[key]) !== JSON.stringify((stripVolatile(report) as any)[key])) : [];
    drift.push(`EVO_SYSTEM_INVENTORY.json difiere del grafo actual${changedKeys.length ? ` (secciones: ${changedKeys.join(', ')})` : ''}`);
  }
  if (!previousMd.includes('## Totales') || stableMd(previousMd) !== stableMd(md)) drift.push('EVO_SYSTEM_INVENTORY.md difiere del resumen actual');
  if (fileReconciliation.status !== 'PASS') drift.push('reconciliación de archivos versionables vs inventario activo');
  if (unresolvedImports.length) drift.push(`${unresolvedImports.length} imports internos sin resolver`);
  if (capabilityAudit.unboundAvailableLabs.length || capabilityAudit.unboundTools.length || capabilityAudit.invalidBindings.length) drift.push('catálogo con bindings ausentes o inválidos');
  if (exactDuplicates.length) drift.push(`${exactDuplicates.length} grupos de duplicados exactos`);
  if (drift.length) {
    console.error(`INVENTORY_CHECK_FAILED\n- ${drift.join('\n- ')}\nEjecutá npm run evo:inventory y revisá los cambios.`);
    process.exit(1);
  }
  console.log(`INVENTORY_CHECK_OK method=${selectionSource} stable graph and file reconciliation match (clock/Git/method metadata excluded)`);
} else {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(jsonPath, serializedReport);
  writeFileSync(mdPath, md);
  console.log(`INVENTORY_OK method=${selectionSource} files=${allFiles.length} source=${sourceFiles.length} reachable=${report.totals.reachableFrontendModules} disconnected=${disconnectedSource.length} unresolved=${unresolvedImports.length} duplicateGroups=${exactDuplicates.length}`);
}
