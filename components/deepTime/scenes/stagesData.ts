import type { DeepTimeStagesView } from '@/lib/data/source';

let request: Promise<DeepTimeStagesView> | null = null;
/** The stages, effects, cards and their sources (`/api/deep-scenes`, static), once per visit. */
export function loadStages(): Promise<DeepTimeStagesView> {
  request ??= fetch('/api/deep-scenes').then((r) => {
    if (!r.ok) throw new Error(`deep-scenes ${r.status}`);
    return r.json() as Promise<DeepTimeStagesView>;
  });
  return request;
}
