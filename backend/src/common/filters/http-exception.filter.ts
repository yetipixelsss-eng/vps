import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

const POSTGRES_ERROR_RESPONSES: Record<
  string,
  { status: HttpStatus; message: string }
> = {
  '23505': {
    status: HttpStatus.CONFLICT,
    message: 'A record with these details already exists',
  },
  '23503': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Invalid request data',
  },
  '22P02': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Invalid request data',
  },
  '23514': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Invalid request data',
  },
};

/**
 * Normalizes all error responses into one predictable JSON structure
 * without exposing internal server details to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const postgresErrorResponse = this.getPostgresErrorResponse(exception);
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : (postgresErrorResponse?.status ?? HttpStatus.INTERNAL_SERVER_ERROR);

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    const message =
      status >= HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Internal server error'
        : exception instanceof HttpException
          ? typeof exceptionResponse === 'object' && exceptionResponse !== null
            ? ((exceptionResponse as { message?: unknown }).message ??
              'Request failed')
            : exception.message
          : (postgresErrorResponse?.message ?? 'Internal server error');

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      statusCode: status,
      path: request.url,
      timestamp: new Date().toISOString(),
      message,
    });
  }

  private getPostgresErrorResponse(
    exception: unknown,
  ): { status: HttpStatus; message: string } | undefined {
    if (
      typeof exception !== 'object' ||
      exception === null ||
      !('code' in exception)
    ) {
      return undefined;
    }

    const code = exception.code;
    return typeof code === 'string'
      ? POSTGRES_ERROR_RESPONSES[code]
      : undefined;
  }
}
