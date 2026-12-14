import type { EvoCurriculum, KnowledgeEdge, KnowledgeGraph, KnowledgeNode } from './contracts';

function assertAcyclic(graph: KnowledgeGraph): string[] {
  const state = new Map<string, 0 | 1 | 2>();
  const cycles: string[] = [];
  const visit = (id: string, trail: string[]) => {
    const current = state.get(id) || 0;
    if (current === 1) {
      cycles.push([...trail, id].join(' → '));
      return;
    }
    if (current === 2) return;
    state.set(id, 1);
    for (const edge of graph.adjacency[id] || []) {
      if (edge.relation === 'PREREQUISITE') visit(edge.to, [...trail, id]);
    }
    state.set(id, 2);
  };
  graph.nodes.forEach(node => visit(node.id, []));
  return cycles;
}

/** Derived read model: every edge comes from EVO_CURRICULUM or runtime capability bindings. */
export function buildKnowledgeGraph(curriculum: EvoCurriculum): KnowledgeGraph {
  const nodes = new Map<string, KnowledgeNode>();
  const edgeKeys = new Set<string>();
  const edges: KnowledgeEdge[] = [];
  const addNode = (node: KnowledgeNode) => nodes.set(node.id, node);
  const addEdge = (from: string, to: string, relation: KnowledgeEdge['relation']) => {
    const key = `${from}|${relation}|${to}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ from, to, relation });
  };
  curriculum.specializations.forEach(item => addNode({ id: item.id, kind: 'SPECIALIZATION', label: item.title, availability: 'RUNTIME' }));
  curriculum.stages.forEach(item => {
    addNode({ id: item.id, kind: 'STAGE', label: item.title, availability: 'RUNTIME' });
    addEdge(item.specializationId, item.id, 'CONTAINS');
    item.prerequisiteStageIds.forEach(id => addEdge(item.id, id, 'PREREQUISITE'));
  });
  curriculum.modules.forEach(item => {
    addNode({ id: item.id, kind: 'MODULE', label: item.title, availability: item.availability });
    item.prerequisiteModuleIds.forEach(id => addEdge(item.id, id, 'PREREQUISITE'));
  });
  curriculum.stages.forEach(stage => stage.moduleIds.forEach(id => addEdge(stage.id, id, 'CONTAINS')));
  curriculum.units.forEach(item => {
    addNode({ id: item.id, kind: 'UNIT', label: item.title, availability: item.availability });
    addEdge(item.moduleId, item.id, 'CONTAINS');
  });
  curriculum.lessons.forEach(item => {
    addNode({ id: item.id, kind: 'LESSON', label: item.title, availability: item.availability });
    addEdge(item.unitId, item.id, 'CONTAINS');
    item.competencyIds.forEach(id => addEdge(item.id, id, 'TEACHES'));
  });
  curriculum.practices.forEach(item => {
    addNode({ id: item.id, kind: 'PRACTICE', label: item.title, availability: item.availability });
    addEdge(item.unitId, item.id, 'CONTAINS');
    item.competencyIds.forEach(id => addEdge(item.id, id, 'DEMONSTRATES'));
    addNode({ id: `surface:${item.surfaceId}`, kind: 'SURFACE', label: item.surfaceId, availability: 'RUNTIME' });
    addEdge(item.id, `surface:${item.surfaceId}`, 'EXECUTES_ON');
  });
  curriculum.assessments.forEach(item => {
    addNode({ id: item.id, kind: 'ASSESSMENT', label: item.title, availability: item.availability });
    addEdge(item.unitId, item.id, 'CONTAINS');
    item.competencyIds.forEach(id => addEdge(item.id, id, 'ASSESSES'));
  });
  curriculum.projects.forEach(item => {
    addNode({ id: item.id, kind: 'PROJECT', label: item.title, availability: item.availability });
    addEdge(item.unitId, item.id, 'CONTAINS');
    item.competencyIds.forEach(id => addEdge(item.id, id, 'DEMONSTRATES'));
    item.specializationIds.forEach(id => addEdge(item.id, id, 'RECOGNIZES'));
  });
  curriculum.competencies.forEach(item => {
    addNode({ id: item.id, kind: 'COMPETENCY', label: item.title, availability: item.availability, domain: item.domain });
    item.prerequisiteCompetencyIds.forEach(id => addEdge(item.id, id, 'PREREQUISITE'));
  });
  // Cross-route recognition points from a shared competency to every specialization that uses it.
  for (const competency of curriculum.competencies) {
    const specIds = new Set<string>();
    for (const project of curriculum.projects.filter(item => item.competencyIds.includes(competency.id))) {
      project.specializationIds.forEach(id => specIds.add(id));
    }
    for (const spec of curriculum.specializations) {
      const modules = curriculum.stages.filter(stage => stage.specializationId === spec.id).flatMap(stage => stage.moduleIds);
      if (curriculum.modules.some(module => modules.includes(module.id) && module.competencyIds.includes(competency.id))) specIds.add(spec.id);
    }
    specIds.forEach(id => addEdge(competency.id, id, 'RECOGNIZES'));
  }
  const adjacency: KnowledgeGraph['adjacency'] = {};
  const reverseAdjacency: KnowledgeGraph['reverseAdjacency'] = {};
  for (const node of nodes.values()) { adjacency[node.id] = []; reverseAdjacency[node.id] = []; }
  for (const edge of edges) {
    (adjacency[edge.from] ||= []).push(edge);
    (reverseAdjacency[edge.to] ||= []).push(edge);
  }
  return { nodes: [...nodes.values()], edges, adjacency, reverseAdjacency };
}

export function findPrerequisiteCycles(graph: KnowledgeGraph): string[] {
  return assertAcyclic(graph);
}

export function traceCompetency(graph: KnowledgeGraph, competencyId: string) {
  const incoming = graph.reverseAdjacency[competencyId] || [];
  const activityIds = incoming.filter(edge => ['TEACHES', 'DEMONSTRATES', 'ASSESSES'].includes(edge.relation)).map(edge => edge.from);
  const surfaces = activityIds.flatMap(id => (graph.adjacency[id] || []).filter(edge => edge.relation === 'EXECUTES_ON').map(edge => edge.to));
  const specializations = (graph.adjacency[competencyId] || []).filter(edge => edge.relation === 'RECOGNIZES').map(edge => edge.to);
  return {
    prerequisites: (graph.adjacency[competencyId] || []).filter(edge => edge.relation === 'PREREQUISITE').map(edge => edge.to),
    activities: activityIds,
    surfaces: [...new Set(surfaces)],
    specializations,
  };
}
