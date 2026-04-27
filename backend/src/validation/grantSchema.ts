import { z } from 'zod';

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

export type GrantRecord = z.infer<typeof grantRecordSchema>;
export type GrantCreate = z.infer<typeof grantCreateSchema>;
export type GrantUpdate = z.infer<typeof grantUpdateSchema>;
