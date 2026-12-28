import { NextResponse } from 'next/server';
import { apiError } from '@/server/recruiting/errors';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ApplicationRouteContext {
  params: Promise<{
    jobId: string;
    applicationId: string;
  }>;
}

export async function GET(_request: Request, { params }: ApplicationRouteContext) {
  try {
    const { jobId, applicationId } = await params;
    const application = await recruitingRepository.requireApplicationForJob(
      jobId,
      applicationId
    );

    return NextResponse.json({ ok: true, data: { application } });
  } catch (error) {
    return apiError(error);
  }
}
