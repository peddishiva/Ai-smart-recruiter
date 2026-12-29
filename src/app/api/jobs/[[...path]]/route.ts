import { requireUser } from '@/server/auth';
import { z } from 'zod';
import { Workspace } from '@/server/recruiting';
import { failure, Problem, readBytes, readJson, reply, sameOrigin } from '@/server/http';

type Context = { params: Promise<{ path?: string[] }> };

async function handle(req: Request, { params }: Context) {
  try {
    const method = req.method;
    if (method !== 'GET') sameOrigin(req);
    const user = await requireUser();
    const workspace = new Workspace(user.id);
    const { path = [] } = await params;
    const [job, section, id, part] = path;
    if (path.length === 0) {
      if (method === 'GET') return reply(workspace.jobs());
      if (method === 'POST') return reply(workspace.saveJob(await readJson(req)), 201);
    }
    if (path.length === 1) {
      if (method === 'GET') {
        const found = workspace.jobs().find((item) => item.id === job);
        if (found) return reply(found);
        throw new Problem(404, 'Job not found.');
      }
      if (method === 'PUT') return reply(workspace.saveJob(await readJson(req), job));
      if (method === 'DELETE') {
        workspace.removeJob(job);
        return reply({ ok: true });
      }
    }
    if (section === 'applications') {
      if (path.length === 2) {
        if (method === 'GET') return reply(workspace.applications(job));
        if (method === 'POST') {
          if (req.headers.get('content-type') !== 'application/octet-stream')
            throw new Problem(415, 'Expected a résumé file.');
          let name: string;
          try {
            name = decodeURIComponent(req.headers.get('x-filename') || '');
          } catch {
            throw new Problem(400, 'Invalid filename.');
          }
          const bytes = await readBytes(req, 10 * 1024 * 1024);
          return reply(await workspace.add(job, name, bytes), 201);
        }
      }
      if (path.length === 3) {
        if (method === 'GET') return reply(workspace.application(job, id));
        if (method === 'PATCH') return reply(workspace.change(job, id, await readJson(req)));
        if (method === 'DELETE') {
          workspace.removeApplication(job, id);
          return reply({ ok: true });
        }
      }
      const batch = path.length === 3 && id === 'search';
      if ((batch || (path.length === 4 && part === 'evidence')) && method === 'POST') {
        const { query, ids } = z
          .object({
            query: z.string().trim().min(1).max(300),
            ids: z.array(z.string().uuid()).min(1).max(4).optional(),
          })
          .parse(await readJson(req));
        if (batch && !ids) throw new Problem(400, 'Choose at least one application.');
        const records = (batch ? ids! : [id]).map((key) => workspace.application(job, key));
        try {
          const { semanticEvidence, relatedPassages } = await import('@/server/semantic');
          if (!batch) return reply(await semanticEvidence(records[0].resumeText || '', query));
          const results = [];
          for (const record of records) {
            if (req.signal.aborted) break;
            const [first] = await relatedPassages(record.resumeText || '', query);
            if (first) results.push({ id: record.applicationId, ...first });
          }
          return reply(results);
        } catch (error) {
          if (error instanceof Error && error.message.startsWith('Local search is busy'))
            throw new Problem(429, error.message);
          throw new Problem(
            503,
            'Local AI is unavailable. Run npm run setup:ai on the server before searching.',
          );
        }
      }
      if (path.length === 4 && part === 'resume' && method === 'GET') {
        const { bytes, name } = workspace.file(job, id);
        return new Response(new Uint8Array(bytes), {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition':
              "attachment; filename*=UTF-8''" +
              encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16)),
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }
    throw new Problem(404, 'This operation is unavailable.');
  } catch (error) {
    return failure(error);
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as PUT, handle as DELETE };
