import { Router } from 'express';
import {
  grantBootstrapSchema,
  grantCreateSchema,
  grantUpdateSchema,
} from '../validation/grantSchema.js';
import {
  bootstrapGrants,
  createGrant,
  deleteGrant,
  listGrants,
  updateGrant,
} from '../services/grantsService.js';

export const grantsRouter = Router();

grantsRouter.get('/', async (_req, res) => {
  try {
    const grants = await listGrants();
    return res.json({ grants });
  } catch (error) {
    console.error('list grants error:', error);
    return res.status(500).json({ error: 'Unable to load grants.' });
  }
});

grantsRouter.post('/', async (req, res) => {
  const parsed = grantCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid grant payload.' });
  }

  try {
    const grant = await createGrant(parsed.data);
    return res.status(201).json({ grant });
  } catch (error) {
    console.error('create grant error:', error);
    return res.status(500).json({ error: 'Unable to create grant.' });
  }
});

grantsRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid grant id.' });
  }

  const parsed = grantUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid grant payload.' });
  }

  try {
    const grant = await updateGrant(id, parsed.data);
    return res.json({ grant });
  } catch (error) {
    console.error('update grant error:', error);
    return res.status(500).json({ error: 'Unable to update grant.' });
  }
});

grantsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid grant id.' });
  }

  try {
    await deleteGrant(id);
    return res.json({ ok: true });
  } catch (error) {
    console.error('delete grant error:', error);
    return res.status(500).json({ error: 'Unable to delete grant.' });
  }
});

grantsRouter.post('/bootstrap', async (req, res) => {
  const parsed = grantBootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid bootstrap payload.' });
  }

  try {
    const grants = await bootstrapGrants(parsed.data.grants);
    return res.json({ grants });
  } catch (error) {
    console.error('bootstrap grants error:', error);
    return res.status(500).json({ error: 'Unable to bootstrap grants.' });
  }
});
