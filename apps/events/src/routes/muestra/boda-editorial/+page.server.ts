import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { sample } from './sample';

export const load = (() => {
  if (!dev) error(404, 'Muestra disponible solo en desarrollo.');
  return { sample };
}) satisfies PageServerLoad;
