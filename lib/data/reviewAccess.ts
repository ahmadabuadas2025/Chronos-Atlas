/**
 * Who may open /review. Locally with ATLAS_SHOW_DRAFTS=1 (not on a deployment): anyone at the machine,
 * with edits written to /data. In production: signed-in admins only, read-only (a deployment
 * cannot write files; changes go through a pull request). Server only.
 */
import { adminLogin } from '@/lib/auth/options';
import { reviewEnabled } from './reviewStore';

export type ReviewAccess = 'edit' | 'read' | null;

export async function reviewAccess(): Promise<ReviewAccess> {
  if (reviewEnabled()) return 'edit';
  if (process.env.NODE_ENV === 'production' && (await adminLogin())) return 'read';
  return null;
}
