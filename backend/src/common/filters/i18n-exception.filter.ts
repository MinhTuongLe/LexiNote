import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { translations } from '../i18n/translations';

@Catch()
export class I18nExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(I18nExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let exceptionResponse: string | Record<string, unknown> = {
      message: 'Internal server error',
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const raw = exception.getResponse();
      exceptionResponse =
        typeof raw === 'string' ? raw : (raw as Record<string, unknown>);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        exceptionResponse = {
          statusCode: status,
          message: 'Resource already exists',
        };
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        exceptionResponse = {
          statusCode: status,
          message: 'Resource not found',
        };
      } else if (exception.code === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        exceptionResponse = {
          statusCode: status,
          message: 'Operation failed due to related records',
        };
      }
    }

    const errorObj = exception instanceof Error ? exception : null;
    if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} -> ${status}`,
        errorObj?.stack || String(exception),
      );
    } else {
      this.logger.warn(
        `[${request.method}] ${request.url} -> ${status}: ${errorObj?.message || 'Client error'}`,
      );
    }

    const acceptLanguage = (request.headers['accept-language'] || 'en')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const lang = acceptLanguage.startsWith('vi') ? 'vi' : 'en';

    const currentDict = translations[lang] || translations['en'];

    let translatedMessage: unknown =
      (typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? exceptionResponse.message
        : exceptionResponse) || errorObj?.message;

    if (Array.isArray(translatedMessage)) {
      translatedMessage = translatedMessage.map((msg: unknown) =>
        typeof msg === 'string' ? currentDict[msg] || msg : msg,
      );
    } else if (typeof translatedMessage === 'string') {
      translatedMessage = currentDict[translatedMessage] || translatedMessage;
    }

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      response.status(status).send({
        ...exceptionResponse,
        statusCode: status,
        message: translatedMessage,
      });
    } else {
      response.status(status).send({
        statusCode: status,
        message: translatedMessage,
      });
    }
  }
}
