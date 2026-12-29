import { authenticate } from '@/server/auth';
import { failure, readJson, reply, sameOrigin } from '@/server/http';

export async function POST(req: Request, context: { params: Promise<{ action: string }> }) {
  try {
    sameOrigin(req);
    const { action } = await context.params;
    await authenticate(action, action === 'logout' ? null : await readJson(req));
    return reply({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
