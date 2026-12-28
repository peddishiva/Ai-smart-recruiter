import { NextResponse } from 'next/server';
import { apiError, readJsonBody } from '@/server/recruiting/errors';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface JobRouteContext {
  params: Promise<{
    jobId: string;
  }>;
}

export async function GET(_request: Request, { params }: JobRouteContext) {
  try {
    const { jobId } = await params;
    const job = await recruitingRepository.requireJob(jobId);

    return NextResponse.json({ ok: true, data: { job } });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request, { params }: JobRouteContext) {
  try {
    const { jobId } = await params;
    const body = await readJsonBody(request);
    const job = await recruitingRepository.updateJob(jobId, body);

    return NextResponse.json({ ok: true, data: { job } });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: JobRouteContext) {
  try {
    const { jobId } = await params;
    const job = await recruitingRepository.deleteJob(jobId);

    return NextResponse.json({ ok: true, data: { job } });
  } catch (error) {
    return apiError(error);
  }
}
