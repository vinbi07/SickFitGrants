import { z } from 'zod';

export const scanModeSchema = z.enum(['all', 'helloalice', 'women', 'veteran', 'healthtech']);

export const scanGrantsRequestSchema = z.object({
  mode: scanModeSchema.default('all'),
  existingNames: z.array(z.string().min(1)).max(500).default([]),
});

export type ScanGrantsRequest = z.infer<typeof scanGrantsRequestSchema>;
