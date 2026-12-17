import { WorkspaceId } from '../types/engineering';

export const WORKSPACE_PATHS: Record<WorkspaceId, string> = {
  dashboard: '/workspace',
  'ai-designer': '/workspace/ai',
  'pid-studio': '/workspace/pid',
  'process-library': '/workspace/library',
  'mass-balance': '/workspace/mass-balance',
  'energy-balance': '/workspace/energy-balance',
  'equipment-design': '/workspace/equipment',
  thermodynamics: '/workspace/thermodynamics',
  'heat-transfer': '/workspace/heat-transfer',
  'fluid-mechanics': '/workspace/fluid-mechanics',
  'separation-processes': '/workspace/separation',
  'mass-transfer': '/workspace/mass-transfer',
  'reaction-engineering': '/workspace/reaction',
  'process-data': '/workspace/analysis',
  'matlab-generator': '/workspace/matlab',
  graphs: '/workspace/graphs',
  reports: '/workspace/reports',
  settings: '/workspace/settings',
};

const PATH_TO_WORKSPACE = new Map<string, WorkspaceId>(
  Object.entries(WORKSPACE_PATHS).map(([id, path]) => [path, id as WorkspaceId])
);

export function parseRoute(pathname: string): { isWorkspace: boolean; workspace: WorkspaceId } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') {
    return { isWorkspace: false, workspace: 'dashboard' };
  }
  const matched = PATH_TO_WORKSPACE.get(clean);
  if (matched) {
    return { isWorkspace: true, workspace: matched };
  }
  if (clean.startsWith('/workspace')) {
    return { isWorkspace: true, workspace: 'dashboard' };
  }
  return { isWorkspace: false, workspace: 'dashboard' };
}
