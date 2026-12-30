<script lang="ts">
  import EventRenderer from '$lib/EventRenderer.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Muestra de boda · {data.sample.wedding.couple.join(' y ')} | InviRtual</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main>
  <EventRenderer data={data.sample} />
</main>
<footer>Invitación de muestra · Boda ficticia · InviRtual</footer>

<style>
  :global(body) {
    margin: 0;
  }

  footer {
    padding: 1.25rem;
    text-align: center;
    font: 0.8125rem/1.5 system-ui, sans-serif;
    color: #56524d;
    background: #fff;
  }
</style>
