import { NestFactory } from '@nestjs/core';
import { existsSync } from 'fs';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API running on http://localhost:${port}`);
}
void bootstrap();
