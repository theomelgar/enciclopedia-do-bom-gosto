import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { RequestMethod, ValidationPipe } from "@nestjs/common";
import { HttpExceptionFilter } from "./common/http-exception.filter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // /health fica fora do prefixo /v1 para monitores externos (Render, cron-job.org).
  app.setGlobalPrefix("v1", {
    exclude: [{ path: "health", method: RequestMethod.GET }],
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({
  origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
  credentials: true,
});
  await app.listen(process.env.PORT ?? 3333);
}
bootstrap();
