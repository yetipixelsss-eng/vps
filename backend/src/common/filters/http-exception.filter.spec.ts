import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { AllExceptionsFilter } from './http-exception.filter';

function createHttpContext() {
  const json = jest.fn();
  const response = {
    status: jest.fn().mockReturnValue({ json }),
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ method: 'POST', url: '/api/test' }),
    }),
  } as unknown as ArgumentsHost;

  return { host, response, json };
}

describe('AllExceptionsFilter', () => {
  it('maps known PostgreSQL errors without exposing database details', () => {
    const cases = [
      [
        '23505',
        HttpStatus.CONFLICT,
        'A record with these details already exists',
      ],
      ['23503', HttpStatus.BAD_REQUEST, 'Invalid request data'],
      ['22P02', HttpStatus.BAD_REQUEST, 'Invalid request data'],
      ['23514', HttpStatus.BAD_REQUEST, 'Invalid request data'],
    ] as const;

    for (const [code, status, message] of cases) {
      const { host, response, json } = createHttpContext();
      const exception = Object.assign(
        new Error('duplicate key violates private_schema.users_email_key'),
        { code },
      );

      new AllExceptionsFilter().catch(exception, host);

      expect(response.status).toHaveBeenCalledWith(status);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: status, message }),
      );
      expect(JSON.stringify(json.mock.calls[0][0])).not.toContain(
        'private_schema',
      );
    }
  });

  it('returns a generic message for unexpected server errors', () => {
    const { host, response, json } = createHttpContext();

    new AllExceptionsFilter().catch(
      new Error('private database connection detail'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      }),
    );
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain(
      'private database',
    );
  });

  it('returns a generic message for HTTP exceptions with 5xx status', () => {
    const { host, response, json } = createHttpContext();

    new AllExceptionsFilter().catch(
      new HttpException(
        'private server detail',
        HttpStatus.INTERNAL_SERVER_ERROR,
      ),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Internal server error' }),
    );
  });

  it('preserves client-facing messages for HTTP 4xx exceptions', () => {
    const { host, response, json } = createHttpContext();

    new AllExceptionsFilter().catch(
      new BadRequestException('Invalid email'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Invalid email' }),
    );
  });
});
