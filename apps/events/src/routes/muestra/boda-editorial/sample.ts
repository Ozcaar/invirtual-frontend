import type { WeddingInvitation } from '$lib/event.types';

export const sample: WeddingInvitation = {
  template: {
    code: 'WEDDING_EDITORIAL',
    revision: 1,
    schemaVersion: 1,
  },
  event: {
    name: 'Nuestra boda',
    startsAt: '2027-11-06T17:00:00-06:00',
    timeZone: 'America/Mexico_City',
    city: 'Oaxaca, México',
    venue: {
      name: 'Casa de los Arrayanes',
      address: 'Camino de las Jacarandas 18, San Felipe del Agua',
    },
  },
  wedding: {
    couple: ['Valentina', 'Santiago'],
    introduction: 'Todo empezó con una larga sobremesa en Oaxaca. Siete años después volvemos a la misma ciudad para casarnos. Nos encantaría que nos acompañaras.',
    portrait: {
      src: '/samples/wedding-editorial/v1/cover.webp',
      alt: 'Valentina y Santiago sonríen con las frentes juntas en un patio de Oaxaca.',
    },
  },
  configuration: {
    schemaVersion: 1,
    appearance: { accent: 'burgundy' },
    sections: { countdown: true, location: true },
  },
  availableSections: ['countdown', 'location'],
};
