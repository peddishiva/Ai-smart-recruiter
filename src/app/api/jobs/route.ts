import { NextResponse } from 'next/server';
import { apiError, readJsonBody } from '@/server/recruiting/errors';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const jobs = await recruitingRepository.listJobs();

    return NextResponse.json({ ok: true, data: { jobs } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const job = await recruitingRepository.createJob(body);

    return NextResponse.json({ ok: true, data: { job } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
