import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Request bodies are checked with Schema.parse(), which throws a ZodError: that is bad input (400), not a
    // server fault. Matched by name, since the validation package may carry its own copy of zod.
    const zodIssues =
      exception instanceof Error && exception.name === 'ZodError'
        ? ((exception as Error & { issues?: unknown[] }).issues ?? [])
        : null;

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : zodIssues
          ? HttpStatus.BAD_REQUEST
          : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message = 'Internal server error';
    let errors: any = undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const respObj = exceptionResponse as Record<string, any>;
      message = respObj.message || message;
      errors = respObj.errors || undefined;
    } else if (zodIssues) {
      message = 'Validation failed';
      errors = zodIssues;
    }
    // Any other error keeps the generic message: its text (database errors, stack details) stays in the log.

    this.logger.error(
      `HTTP ${status} on ${request.method} ${request.url} - Error: ${message}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
      error: message,
      errors,
      success: false,
    });
  }
}
