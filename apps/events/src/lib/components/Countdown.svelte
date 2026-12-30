<script lang="ts">
  import type { Snippet } from 'svelte';

  type TimeLeft = { days: number; hours: number; minutes: number; seconds: number };

  let { startsAt, children, elapsed }: {
    startsAt: string;
    children: Snippet<[TimeLeft | null]>;
    elapsed: Snippet;
  } = $props();

  // Both SSR and the initial client render use the same placeholder.
  let remaining = $state<number | null>(null);

  $effect(() => {
    const target = Date.parse(startsAt);
    let timer: ReturnType<typeof setTimeout>;

    function tick() {
      const difference = target - Date.now();
      if (difference > 0) {
        remaining = Math.ceil(difference / 1000);
        timer = setTimeout(tick, difference % 1000 || 1000);
      } else {
        remaining = 0;
      }
    }

    tick();
    return () => clearTimeout(timer);
  });
</script>

{#if remaining === 0}
  {@render elapsed()}
{:else}
  {@render children(remaining === null ? null : {
    days: Math.floor(remaining / 86400),
    hours: Math.floor(remaining / 3600) % 24,
    minutes: Math.floor(remaining / 60) % 60,
    seconds: remaining % 60,
  })}
{/if}
