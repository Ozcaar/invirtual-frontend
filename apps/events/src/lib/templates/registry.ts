import type { EventRenderData } from '../event.types';
import WeddingEditorial from './wedding-editorial/v1/WeddingEditorial.svelte';

const templates = [
  { code: 'WEDDING_EDITORIAL', revision: 1, schemaVersion: 1, component: WeddingEditorial },
];

export function resolveTemplate(identity: EventRenderData['template']) {
  return templates.find((template) =>
    template.code === identity.code &&
    template.revision === identity.revision &&
    template.schemaVersion === identity.schemaVersion
  )?.component;
}
