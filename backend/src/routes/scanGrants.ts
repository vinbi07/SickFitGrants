import { Router } from 'express';
import { scanAllKnownGrants } from '../services/grantScanService.js';
import { scanGrantsRequestSchema } from '../validation/scanGrantsSchema.js';

export const scanGrantsRouter = Router();

scanGrantsRouter.post('/', async (req, res) => {
  const parsed = scanGrantsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request payload.' });
  }

  try {
    const opportunities = await scanAllKnownGrants(parsed.data);
    return res.json({ opportunities });
  } catch (error) {
    console.error('scan-grants scrape error:', error);
    return res.status(500).json({ error: 'Unable to scrape grants right now.' });
  }
});
