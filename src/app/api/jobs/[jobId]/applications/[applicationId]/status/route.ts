import { NextResponse } from 'next/server';
import { RecruitingError, apiError, readJsonBody } from '@/server/recruiting/errors';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ApplicationStatusRouteContext {
  params: Promise<{
    jobId: string;
    applicationId: string;
  }>;
}

export async function PATCH(request: Request, { params }: ApplicationStatusRouteContext) {
  try {
    const { jobId, applicationId } = await params;
    const body = await readJsonBody(request);

    if (!isRecord(body)) {
      throw new RecruitingError(400, 'malformed_body', 'Status request body must be an object.');
    }

    const application = await recruitingRepository.updateApplicationStatus(
      jobId,
      applicationId,
      body.status
    );

    return NextResponse.json({ ok: true, data: { application } });
  } catch (error) {
    return apiError(error);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
