import { z } from 'zod';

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

export type ScanGrantsRequest = z.infer<typeof scanGrantsRequestSchema>;
