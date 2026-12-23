import { Controller, Get } from "@nestjs/common";
import { Public } from "../auth/public.decorator";

// Health check público para monitores externos (Render, cron-job.org):
// responde 200 sem autenticação e sem tocar no banco.
@Public()
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok" };
  }
}
