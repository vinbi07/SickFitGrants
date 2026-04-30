import { Router } from 'express';
import { getGrantScanJob, startGrantScanJob, stopGrantScanJob } from '../services/grantScanJobService.js';
import { scanGrantsRequestSchema } from '../validation/scanGrantsSchema.js';

export const scanGrantsRouter = Router();

scanGrantsRouter.post('/', async (req, res) => {
  const parsed = scanGrantsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request payload.' });
  }

  const job = startGrantScanJob(parsed.data);
  return res.status(202).json(job);
});

scanGrantsRouter.get('/:id', (req, res) => {
  const job = getGrantScanJob(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Scan job not found.' });
  }

  return res.json(job);
});

scanGrantsRouter.post('/:id/stop', (req, res) => {
  const job = stopGrantScanJob(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Scan job not found.' });
  }

  return res.json(job);
});
