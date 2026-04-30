import { z } from 'npm:zod@4.3.6';

export const grantStatusSchema = z.enum(['applied', 'pending', 'todo', 'won', 'skip', 'recurring']);

export const grantRecordSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  amount: z.number().nonnegative(),
  status: grantStatusSchema,
  applied: z.string(),
  due: z.string(),
  announce: z.string(),
  user: z.string(),
  pass: z.string(),
  link: z.string(),
  notes: z.string(),
});

export const grantCreateSchema = grantRecordSchema.omit({ id: true });
export const grantUpdateSchema = grantCreateSchema.partial();
export const grantBootstrapSchema = z.object({
  grants: z.array(grantCreateSchema).min(1).max(1000),
});

export const scanModeSchema = z.enum(['all', 'women', 'veteran', 'healthtech']);
const extraSourceUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine((value) => /^https?:\/\//i.test(value), 'Source URL must use http or https.');

export const scanGrantsRequestSchema = z.object({
  mode: scanModeSchema.default('all'),
  existingNames: z.array(z.string().min(1)).max(500).default([]),
  extraSourceUrls: z.array(extraSourceUrlSchema).max(50).default([]),
});
