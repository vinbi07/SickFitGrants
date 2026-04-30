import { bootstrapGrants, createGrant, deleteGrant, listGrants, updateGrant } from '../_shared/grants.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { grantBootstrapSchema, grantCreateSchema, grantUpdateSchema } from '../_shared/validation.ts';

function routeParts(req: Request): string[] {
  const segments = new URL(req.url).pathname.split('/').filter(Boolean);
  const idx = segments.indexOf('grants');
  return idx >= 0 ? segments.slice(idx + 1) : [];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const parts = routeParts(req);

  try {
    if (req.method === 'GET' && parts.length === 0) {
      return jsonResponse({ grants: await listGrants() });
    }

    if (req.method === 'POST' && parts.length === 0) {
      const parsed = grantCreateSchema.safeParse(await req.json());
      if (!parsed.success) return jsonResponse({ error: 'Invalid grant payload.' }, 400);
      return jsonResponse({ grant: await createGrant(parsed.data) }, 201);
    }

    if (req.method === 'POST' && parts[0] === 'bootstrap') {
      const parsed = grantBootstrapSchema.safeParse(await req.json());
      if (!parsed.success) return jsonResponse({ error: 'Invalid bootstrap payload.' }, 400);
      return jsonResponse({ grants: await bootstrapGrants(parsed.data.grants) });
    }

    if (req.method === 'PUT' && parts.length === 1) {
      const id = Number(parts[0]);
      if (!Number.isInteger(id) || id <= 0) return jsonResponse({ error: 'Invalid grant id.' }, 400);
      const parsed = grantUpdateSchema.safeParse(await req.json());
      if (!parsed.success) return jsonResponse({ error: 'Invalid grant payload.' }, 400);
      return jsonResponse({ grant: await updateGrant(id, parsed.data) });
    }

    if (req.method === 'DELETE' && parts.length === 1) {
      const id = Number(parts[0]);
      if (!Number.isInteger(id) || id <= 0) return jsonResponse({ error: 'Invalid grant id.' }, 400);
      await deleteGrant(id);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
