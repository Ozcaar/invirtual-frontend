<script lang="ts">
  import Countdown from '$lib/components/Countdown.svelte';
  import type { SectionId, WeddingInvitation } from '$lib/event.types';

  let { data }: { data: WeddingInvitation } = $props();

  const composition = {
    sectionOrder: ['countdown', 'location'] as const satisfies readonly SectionId[],
  };
  const sections = $derived(composition.sectionOrder.filter((id) =>
    data.configuration.sections[id] && data.availableSections.includes(id)
  ));

  const event = $derived(data.event);
  const wedding = $derived(data.wedding);
  const date = $derived(new Date(event.startsAt));

  function format(options: Intl.DateTimeFormatOptions) {
    return new Intl.DateTimeFormat('es-MX', { timeZone: event.timeZone, ...options }).format(date);
  }
</script>

<article class:olive={data.configuration.appearance.accent === 'olive'}>
  <header class="cover">
    <div class="letter">
      <p class="small-caps">{event.name}</p>
      <h1>
        <span class="first">{wedding.couple[0]}</span>
        <span class="ampersand">&amp;</span>
        <span class="second">{wedding.couple[1]}</span>
      </h1>
      <div class="dateline">
        <time datetime={event.startsAt}>
          {format({ day: '2-digit' })}
          <span class="small-caps">{format({ month: 'long' })}</span>
          {format({ year: 'numeric' })}
        </time>
        <p>{event.city}</p>
      </div>
      <a href="#invitacion" aria-label="Leer la invitación" class="read"></a>
    </div>
    <div class="portrait">
      <img
        src={wedding.portrait.src}
        alt={wedding.portrait.alt}
        width="1122"
        height="1402"
        fetchpriority="high"
      />
    </div>
  </header>

  <div class="introduction" id="invitacion">
    <div class="rings" aria-hidden="true"></div>
    <p>{wedding.introduction}</p>
  </div>

  {#each sections as section (section)}
    {#if section === 'countdown'}
      <section class="countdown" aria-label="Cuenta regresiva">
        <Countdown startsAt={event.startsAt}>
          {#snippet children(time)}
            <h2 class="small-caps">Faltan</h2>
            <dl>
              {#each [
                { label: 'Días', value: time?.days },
                { label: 'Horas', value: time?.hours },
                { label: 'Minutos', value: time?.minutes },
                { label: 'Segundos', value: time?.seconds },
              ] as part}
                <div>
                  <dt class="small-caps">{part.label}</dt>
                  <dd>{part.value === undefined ? '––' : String(part.value).padStart(2, '0')}</dd>
                </div>
              {/each}
            </dl>
          {/snippet}
          {#snippet elapsed()}
            <h2>¡Llegó el gran día!</h2>
          {/snippet}
        </Countdown>
      </section>
    {:else if section === 'location'}
      <section class="location">
        <p class="small-caps">Ceremonia y recepción</p>
        <h2>{event.venue.name}</h2>
        <p class="schedule">
          <time datetime={event.startsAt}>
            {format({ weekday: 'long', day: 'numeric', month: 'long' })},
            {format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} h
          </time>
        </p>
        <p class="address">{event.venue.address}<br />{event.city}</p>
      </section>
    {/if}
  {/each}

  <footer>
    <p>Con cariño,</p>
    <div class="monogram" aria-hidden="true">
      {wedding.couple[0].charAt(0)}<i>{wedding.couple[1].charAt(0)}</i>
    </div>
    <p class="signature">{wedding.couple.join(' y ')}</p>
  </footer>
</article>

<style>
  article {
    --paper: #f7f3ec;
    --ink: #292522;
    --accent: #702f3c;
    --rule: color-mix(in srgb, var(--accent) 42%, transparent);
    --sans: 'Avenir Next', 'Segoe UI', sans-serif;
    color: var(--ink);
    background: var(--paper);
    font-family: 'Bodoni MT', 'Bodoni 72', Didot, Baskerville, 'Times New Roman', serif;
    text-align: center;
    overflow-wrap: anywhere;
  }

  article.olive {
    --accent: #556047;
  }

  article ::selection {
    color: var(--paper);
    background: var(--ink);
  }

  h1, h2, p, dl, dd {
    margin: 0;
    font-weight: 400;
  }

  .small-caps {
    font: 500 0.75rem/1.5 var(--sans);
    text-transform: uppercase;
    letter-spacing: 0.22em;
  }

  .cover {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .portrait {
    position: relative;
    grid-row: 1;
    height: clamp(15rem, 44svh, 38rem);
    overflow: hidden;
  }

  .portrait img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 39%;
  }

  .letter {
    position: relative;
    display: grid;
    align-content: center;
    gap: clamp(1.4rem, 3.5svh, 2.5rem);
    box-sizing: border-box;
    min-height: 56svh;
    padding: 2rem 6% 4.5rem;
  }

  .letter > p {
    letter-spacing: 0.32em;
  }

  h1 {
    color: var(--accent);
    font-size: clamp(3.25rem, min(17vw, 9svh), 6rem);
    line-height: 1;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  h1 span {
    display: block;
  }

  h1 .ampersand {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55em;
    margin: 0.08em 0;
    font: italic 0.58em/1 Georgia, serif;
    letter-spacing: 0;
  }

  .ampersand::before, .ampersand::after {
    content: '';
    width: 1.45em;
    height: 1px;
    background: var(--rule);
  }

  .dateline time {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.65em;
    font-size: clamp(1.25rem, 2vw, 1.65rem);
    font-variant-numeric: lining-nums;
  }

  .dateline span {
    display: flex;
    align-items: center;
    gap: 1em;
    font-size: 0.7rem;
  }

  .dateline span::before, .dateline span::after {
    content: '';
    background: var(--accent);
    width: 0.25rem;
    height: 0.25rem;
    border-radius: 50%;
  }

  .dateline p {
    margin-top: 0.45rem;
    font-style: italic;
    font-size: clamp(1.125rem, 1.5vw, 1.4rem);
  }

  .read {
    color: var(--accent);
    position: absolute;
    bottom: 0.85rem;
    justify-self: center;
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
  }

  .read:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }

  .read::before, .read::after {
    content: '';
    grid-area: 1 / 1;
  }

  .read::before {
    width: 1px;
    height: 1.8rem;
    background: currentColor;
  }

  .read::after {
    width: 0.55rem;
    height: 0.55rem;
    border: solid currentColor;
    border-width: 0 1px 1px 0;
    transform: translateY(0.75rem) rotate(45deg);
  }

  @media (min-width: 52rem) {
    .cover {
      grid-template-columns: 48% 52%;
      min-height: 100svh;
    }

    .letter {
      gap: clamp(2.75rem, 7svh, 5.5rem);
      padding-block: 6rem;
    }

    h1 {
      font-size: clamp(4rem, 8.6vw, 6rem);
    }

    .portrait {
      grid-area: 1 / 2;
      height: auto;
    }

    .read {
      bottom: 4svh;
    }
  }

  .introduction, .location {
    padding: clamp(4rem, 9vw, 9rem) 7%;
  }

  .rings {
    display: flex;
    justify-content: center;
    margin-bottom: 2rem;
  }

  .rings::before, .rings::after {
    content: '';
    width: 2rem;
    height: 2rem;
    border: 1px solid var(--accent);
    border-radius: 50%;
  }

  .rings::after {
    margin-left: -0.65rem;
  }

  .introduction p {
    max-width: 36ch;
    margin-inline: auto;
    font-size: clamp(1.55rem, 3vw, 2.75rem);
    font-style: italic;
    line-height: 1.3;
    text-wrap: balance;
  }

  .introduction + .location {
    padding-top: 0;
  }

  .countdown {
    background: var(--accent);
    color: var(--paper);
    padding: clamp(3rem, 6vw, 6rem) 3%;
  }

  .countdown dl {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    max-width: 54rem;
    margin: 2rem auto 0;
  }

  .countdown dl div {
    display: flex;
    flex-direction: column-reverse;
    align-items: center;
    gap: 0.75rem;
  }

  .countdown dl div + div {
    border-left: 1px solid color-mix(in srgb, var(--paper) 35%, transparent);
  }

  .countdown dd {
    font-size: clamp(2rem, 8.5vw, 5.5rem);
    line-height: 1;
    font-variant-numeric: lining-nums tabular-nums;
  }

  .countdown dt {
    font-size: clamp(0.625rem, 1.3vw, 0.75rem);
    letter-spacing: clamp(0.04em, 0.28vw, 0.18em);
  }

  h2:not(.small-caps) {
    font-size: clamp(2.75rem, 6vw, 5rem);
    line-height: 1.05;
    letter-spacing: -0.035em;
    text-wrap: balance;
  }

  .location h2 {
    color: var(--accent);
    max-width: 18ch;
    margin: 1.75rem auto;
  }

  .schedule {
    font-size: clamp(1.3rem, 2vw, 1.65rem);
    font-style: italic;
  }

  .schedule::first-letter {
    text-transform: uppercase;
  }

  .address {
    margin-top: 1.25rem;
    font: 1rem/1.7 var(--sans);
  }

  .countdown + footer {
    padding-top: 3rem;
  }

  footer {
    padding: 0 5% 4rem;
    color: var(--accent);
    font-style: italic;
    font-size: 1.25rem;
  }

  footer::before {
    content: '';
    display: block;
    width: 5rem;
    height: 1px;
    background: var(--rule);
    margin: 0 auto 3rem;
  }

  .monogram {
    margin: 1.25rem 0;
    font-size: 3.5rem;
    font-style: normal;
    line-height: 1;
  }

  .monogram i {
    margin-left: -0.22em;
    vertical-align: -0.2em;
  }

  .signature {
    font: 0.875rem/1.5 var(--sans);
    letter-spacing: 0.08em;
  }

  @media (prefers-reduced-motion: no-preference) {
    .portrait img {
      animation: develop 1.4s cubic-bezier(0.2, 0.7, 0.25, 1);
    }

    h1 span {
      animation: arrive 850ms cubic-bezier(0.16, 1, 0.3, 1) backwards;
    }

    h1 .ampersand {
      animation-delay: 120ms;
    }

    .second {
      animation-delay: 220ms;
    }

    .read {
      transition: transform 200ms ease-out;
    }

    .read:hover {
      transform: translateY(0.25rem);
    }
  }

  @keyframes develop {
    from { opacity: 0.65; transform: scale(1.035); }
  }

  @keyframes arrive {
    from { opacity: 0.3; transform: translateY(0.18em); }
  }
</style>
