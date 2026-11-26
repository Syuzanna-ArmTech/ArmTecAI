import { randomUUID } from 'node:crypto';
import { apiOrigin } from '../../../../server/api-origin.mjs';
import { findSampleLesson } from '../../../../lib/learning-content';
import { getLocale } from '../../../../lib/server-locale';
import { translateText } from '../../../../lib/locale';
import { translator } from '../../../../lib/locale';
import { academyLessonContext } from '../../../../server/academy-ai.mjs';
import {
  answerLessonQuestion,
  isLessonAIConfigured,
  lessonAIReadiness,
  isRetryableLessonAIError,
  authorizeLessonChat,
  lessonAIConfiguration,
  LessonAIError,
  readBoundedJSON,
  validateLessonChat,
} from '../../../../server/lesson-ai.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (body: unknown, status = 200, retryAfter?: number) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(retryAfter !== undefined
        ? { 'Retry-After': String(retryAfter) }
        : {}),
    },
  });
export async function GET() {
  const locale = await getLocale();
  const readiness = await lessonAIReadiness(lessonAIConfiguration(process.env));
  return json({
    ok: true,
    data: {
      ...readiness,
      configurationError: translateText(readiness.configurationError, locale),
      provider: 'openai',
    },
    requestId: randomUUID(),
  });
}
export async function POST(request: Request) {
  const requestId = randomUUID();
  let locale = await getLocale();
  try {
    const origin = process.env.APP_BASE_URL || new URL(request.url).origin;
    const allowedOrigins = new Set([origin]);
    if (process.env.NODE_ENV === 'development' && !process.env.APP_BASE_URL) {
      allowedOrigins.add('http://127.0.0.1:3000');
      allowedOrigins.add('http://localhost:3000');
    }
    if (!allowedOrigins.has(request.headers.get('origin') || ''))
      throw new LessonAIError(
        403,
        'ORIGIN_REJECTED',
        'Հարցման աղբյուրը թույլատրված չէ։',
      );
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      throw new LessonAIError(415, 'CONTENT_TYPE', 'Պահանջվում է JSON ձևաչափ։');
    const input = validateLessonChat(await readBoundedJSON(request, 80000));
    locale = input.locale;
    let lesson: any = findSampleLesson(input.lessonId);
    if (!lesson && /^[0-9a-f-]{36}$/i.test(input.lessonId)) {
      const response = await fetch(
        `${apiOrigin()}/api/academy/lessons/${input.lessonId}`,
        { cache: 'no-store', signal: AbortSignal.timeout(5000) },
      );
      if (!response.ok)
        throw new LessonAIError(
          response.status === 404 ? 404 : 503,
          response.status === 404 ? 'LESSON_NOT_FOUND' : 'AUTH_UNAVAILABLE',
          translator(locale)('auth.error.SERVICE_UNAVAILABLE'),
        );
      const result = await response.json();
      if (result.ok) {
        lesson = academyLessonContext(result.data, locale);
      }
    }
    if (!lesson)
      throw new LessonAIError(404, 'LESSON_NOT_FOUND', 'Դասը չի գտնվել։');
    // Public sample pages can be read anonymously; paid AI calls require a real session.
    const user = isLessonAIConfigured(lessonAIConfiguration(process.env))
      ? await authorizeLessonChat(request)
      : undefined;
    const result = await answerLessonQuestion({
      lesson,
      input,
      configuration: lessonAIConfiguration(process.env),
      signal: request.signal,
      requestId,
      subject: user?.id,
    });
    return json({
      ok: true,
      data: { ...result, notice: translateText(result.notice, locale) },
      requestId,
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'lesson_chat_request_failed',
        requestId,
        code: error instanceof LessonAIError ? error.code : 'INTERNAL_ERROR',
        status: error instanceof LessonAIError ? error.status : 500,
        origin: error instanceof LessonAIError ? error.origin : 'application',
      }),
    );
    if (error instanceof LessonAIError)
      return json(
        {
          ok: false,
          error: {
            code: error.code,
            message: translateText(error.message, locale),
            retryable: isRetryableLessonAIError(error.code),
            origin: error.origin,
            retryAfterSeconds: error.retryAfterSeconds,
          },
          requestId,
        },
        error.status,
        error.retryAfterSeconds,
      );
    return json(
      {
        ok: false,
        error: {
          code: 'AI_INTERNAL_ERROR',
          message: translateText(
            'AI հարցումը չի մշակվել ներքին սխալի պատճառով։ Տեղեկացրու ադմինիստրատորին՝ նշելով հարցման համարը։',
            locale,
          ),
          retryable: false,
        },
        requestId,
      },
      500,
    );
  }
}
