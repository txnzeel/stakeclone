import './env.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { proxyKeyMiddleware } from './common/proxy-key.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // The web app proxies /v1 through the Next.js server; trust that hop for client IPs. When the API
  // sits behind more proxies (e.g. Render's public edge in front of both apps), TRUST_PROXY_HOPS says how many.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.use(proxyKeyMiddleware(process.env.PROXY_SECRET));
  app.disable('x-powered-by');
  app.enableCors({
    origin: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim()),
    credentials: true,
  });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.API_PORT ?? 4000));
}
await bootstrap();
