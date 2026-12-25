import type { ChangelogRelease } from '../version';

export { CURRENT_CHANGELOG } from './current';

export const MAX_RELEASES_PER_FILE = 20;

export interface ChangelogArchiveDescriptor {
  id: string;
  label: string;
  count: number;
  load: () => Promise<ChangelogRelease[]>;
}

/**
 * Immutable 20-release archive chunks ordered from newest to oldest.
 * Each archive is dynamically imported on demand so older history stays out
 * of the initial application bundle.
 */
export const CHANGELOG_ARCHIVES: ChangelogArchiveDescriptor[] = [
  {
    id: 'archive-05',
    label: 'v3.10.0–v4.5.0',
    count: 20,
    load: () => import('./archive/archive-05-v3.10.0-to-v4.5.0').then((m) => m.CHANGELOG_ARCHIVE_05),
  },
  {
    id: 'archive-04',
    label: 'v3.3.2–v3.9.1',
    count: 20,
    load: () => import('./archive/archive-04-v3.3.2-to-v3.9.1').then((m) => m.CHANGELOG_ARCHIVE_04),
  },
  {
    id: 'archive-03',
    label: 'v2.11.1–v3.3.1',
    count: 20,
    load: () => import('./archive/archive-03-v2.11.1-to-v3.3.1').then((m) => m.CHANGELOG_ARCHIVE_03),
  },
  {
    id: 'archive-02',
    label: 'v2.0.0–v2.11.0',
    count: 20,
    load: () => import('./archive/archive-02-v2.0.0-to-v2.11.0').then((m) => m.CHANGELOG_ARCHIVE_02),
  },
  {
    id: 'archive-01',
    label: 'v1.0.0–v1.9.0',
    count: 20,
    load: () => import('./archive/archive-01-v1.0.0-to-v1.9.0').then((m) => m.CHANGELOG_ARCHIVE_01),
  },
];
