import { Controller, Post, Get, Patch, Delete, Body, Param, Req } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { Public } from "./public.decorator";
import { updateProfileSchema } from "@ebg/shared-types";
// Contrato: API_SPEC.md §Auth
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("magic-link")
  requestMagicLink(@Body("email") email: string) {
    return this.authService.sendMagicLink(email);
  }

  @Public()
  @Get("callback")
  callback(@Req() req: any) {
    return this.authService.exchangeToken(req.query.access_token);
  }

  @Get("me")
  me(@Req() req: any) {
    // req.user/req.spaceId já populados pelo AuthGuard.
    return this.authService.getCurrentUser(req.user, req.spaceId);
  }

  @Patch("me")
  updateMe(@Req() req: any, @Body() body: unknown) {
    const dto = updateProfileSchema.parse(body);

    return this.authService.updateProfile(req.user.id, dto);
  }

  // ADR-006: acesso para agentes (leitura, sem expiração). Gerenciar token exige
  // sessão humana — o guard recusa token de agente nestas rotas.
  @Post("api-tokens")
  createApiToken(@Req() req: any, @Body("name") name?: string) {
    return this.authService.createApiToken(req.user.id, name);
  }

  @Get("api-tokens")
  listApiTokens(@Req() req: any) {
    return this.authService.listApiTokens(req.user.id);
  }

  @Delete("api-tokens/:id")
  revokeApiToken(@Req() req: any, @Param("id") id: string) {
    return this.authService.revokeApiToken(req.user.id, id);
  }

  @Get("me/avatar-url")
    avatarUrl(@Req() req: any) {
    return this.authService.getAvatarSignedUrl(req.user.id);
  }
}
