import 'dotenv/config'; // Add this at the top
import { NestFactory } from '@nestjs/core';

// Global BigInt serialization fix for Fastify/JSON.stringify
(BigInt.prototype as unknown as { toJSON?: () => string }).toJSON = function (
  this: bigint,
) {
  return this.toString();
};
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { DashboardConfigService } from './dashboard/config/config.service';
import compression from '@fastify/compress';
import helmet from '@fastify/helmet';
import { I18nExceptionFilter } from './common/filters/i18n-exception.filter';
import { I18nResponseInterceptor } from './common/interceptors/i18n-response.interceptor';
import { isAllowedCorsOrigin } from './common/utils/cors.util';
async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // Set Global Prefix to match Sails.js /api paths
  app.setGlobalPrefix('api');

  // Enable Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Enable Global I18n translations
  app.useGlobalFilters(new I18nExceptionFilter());
  app.useGlobalInterceptors(new I18nResponseInterceptor());

  // 🚀 Performance: Enable Response Compression (Gzip, Brotli)
  await app.register(compression, { encodings: ['gzip', 'deflate'] });

  // 🛡️ Security: Add Helmet headers (HSTS, CSP, XSS protection, etc.)
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  const dashboardConfigService = app.get(DashboardConfigService);
  const runtimeConfig = await dashboardConfigService.getSystemConfig();
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowChromeExtensions =
    (process.env.ALLOW_CHROME_EXTENSIONS || 'true').trim().toLowerCase() !==
    'false';
  const allowedExtensionIds = (process.env.ALLOWED_EXTENSION_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const isProduction = (process.env.NODE_ENV || 'production') === 'production';
  if (
    isProduction &&
    runtimeConfig.security.corsEnabled &&
    configuredOrigins.length === 0
  ) {
    throw new Error(
      'ALLOWED_ORIGINS must be configured when CORS is enabled in production',
    );
  }
  const devDefaultOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ];

  app.enableCors({
    origin: async (origin: string | undefined) => {
      const flags = await dashboardConfigService.getRuntimeFlags();
      if (!flags.corsEnabled) {
        return false;
      }
      const allowedWebOrigins =
        configuredOrigins.length > 0
          ? configuredOrigins
          : isProduction
            ? []
            : devDefaultOrigins;
      return isAllowedCorsOrigin(origin, {
        allowedWebOrigins,
        allowChromeExtensions,
        allowedExtensionIds,
      });
    },
    methods: ['GET', 'HEAD', 'PUT', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'Accept-Language',
      'X-Refresh-Token',
      'X-AI-Api-Key',
      'X-Gemini-Api-Key',
    ],
    credentials: true,
  });

  // Swagger Documentation Setup (disabled in production unless explicitly enabled)
  if (!isProduction || process.env.ENABLE_SWAGGER === 'true') {
    const config = new DocumentBuilder()
      .setTitle('LexiNote API')
      .setDescription('The LexiNote API documentation')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  // Match Sails.js default port for easy switching
  const port = process.env.PORT || 1337;
  await app.listen(port, '0.0.0.0');
  console.log(`Application is running on: http://127.0.0.1:${port}`);
}
bootstrap().catch((err) => {
  console.error('Failed to bootstrap LexiNote API:', err);
  process.exit(1);
});
