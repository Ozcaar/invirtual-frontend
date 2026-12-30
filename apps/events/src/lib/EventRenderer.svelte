<script lang="ts">
  import type { RenderableEvent } from './event.types';
  import { resolveTemplate } from './templates/registry';

  let { data }: { data: RenderableEvent } = $props();
  const Template = $derived(resolveTemplate(data.template));
</script>

{#if data.configuration.schemaVersion !== 1}
  <p role="alert">Esta versión de la configuración del evento aún no es compatible.</p>
{:else if Template}
  <Template {data} />
{:else}
  <p role="alert">El diseño solicitado no está disponible para esta revisión o versión de plantilla.</p>
{/if}
