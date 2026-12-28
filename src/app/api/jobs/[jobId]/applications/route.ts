import { NextResponse } from 'next/server';
import { apiError, readJsonBody } from '@/server/recruiting/errors';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface JobApplicationsRouteContext {
  params: Promise<{
    jobId: string;
  }>;
}

export async function GET(_request: Request, { params }: JobApplicationsRouteContext) {
  try {
    const { jobId } = await params;
    const applications = await recruitingRepository.listApplicationsByJob(jobId);

    return NextResponse.json({ ok: true, data: { applications } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: JobApplicationsRouteContext) {
  try {
    const { jobId } = await params;
    const body = await readJsonBody(request);
    const application = await recruitingRepository.createApplication(jobId, body);

    return NextResponse.json({ ok: true, data: { application } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
