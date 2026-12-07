import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { etapaSchema } from './lib/esquema';

const etapas = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/etapas' }),
  schema: etapaSchema,
});

export const collections = { etapas };
