import { NextResponse } from 'next/server';

export type ApiErrorCode =
  | 'bad_json'
  | 'database_error'
  | 'duplicate_application'
  | 'invalid_application'
  | 'invalid_job'
  | 'invalid_status'
  | 'malformed_body'
  | 'not_found';

export class RecruitingError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly field?: string
  ) {
    super(message);
    this.name = 'RecruitingError';
  }
}

export interface ApiErrorBody {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
    field?: string;
  };
}

export function apiError(error: unknown) {
  if (error instanceof RecruitingError) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
          field: error.field,
        },
      },
      { status: error.status }
    );
  }

  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: 'database_error',
        message: 'The recruiting data store could not complete this request.',
      },
    },
    { status: 500 }
  );
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new RecruitingError(400, 'bad_json', 'Request body must be valid JSON.');
  }
}
