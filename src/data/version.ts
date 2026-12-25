export interface ChangeItem {
  type: 'feature' | 'improvement' | 'fix';
  description: string;
}

export interface ChangelogRelease {
  version: string;
  build?: number;
  date: string;
  title: string;
  type?: 'major' | 'minor' | 'patch';
  highlights: string[];
  changes: ChangeItem[];
}

export const CURRENT_VERSION = '4.12.1';
export const CURRENT_BUILD = 368;
export const CURRENT_BUILD_NUMBER = 368;

export function isNewVersionAvailable(lastSeenVersion: string | null): boolean {
  if (!lastSeenVersion) return true;
  return lastSeenVersion !== CURRENT_VERSION;
}

export function isNewBuildAvailable(lastSeenBuild: number | null): boolean {
  if (lastSeenBuild === null || lastSeenBuild === undefined) return true;
  return lastSeenBuild !== CURRENT_BUILD;
}
