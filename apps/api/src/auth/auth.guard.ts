import { CanActivate, ExecutionContext, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash } from "crypto";
import { Reflector } from "@nestjs/core";
import * as jwt from "jsonwebtoken";
import { PrismaService } from "../prisma/prisma.service";
import { IS_PUBLIC_KEY } from "./public.decorator";
import * as jwksClient from "jwks-rsa";

let client: jwksClient.JwksClient | null = null;
function getClient() {
  if (!client) {
    client = jwksClient.default({
      jwksUri: `${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`,
    });
  }
  return client;
}

function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback) {
  getClient().getSigningKey(header.kid, (err, key) => {
    callback(err, key?.getPublicKey());
  });
}

interface SupabaseJwtPayload {
  sub: string;
  email?: string;
}

// Verifica o JWT emitido pelo Supabase Auth (ES256, via JWKS público) e popula
// req.user (App User local) + req.spaceId (primeira membership — 2 usuários / 1 Space no MVP,
// evolui pra header X-Space-Id na Fase 3 de múltiplos Spaces).
// ADR-006 (Theo, 2026-12-29): limite de 60 requisições por minuto por
// token de agente. Contador em memória — instância única no plano
// gratuito; se um dia houver mais instâncias, isto vira tabela/Redis.
const AGENT_RATE_LIMIT = 60;
const agentHits = new Map<string, number[]>();
const agentLastUsedWrite = new Map<string, number>();

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing Bearer token");
    }

    const token = authHeader.slice("Bearer ".length);

    // Token de agente (ADR-006): Bearer ebg_ resolve para o mesmo usuário
    // e Space do dono, escopo leitura — só GET, nunca escrita/destrutiva
    // e nunca gerenciar tokens. Sem prazo de expiração (reversão dos
    // 90 dias por Theo em 2026-12-29 às 20:28; expiresAt nulo não
    // expira, valor presente continua respeitado); revogação vale na
    // hora; último uso é registrado para aparecer no Perfil.
    if (token.startsWith("ebg_")) {
      const apiToken = await this.prisma.apiToken.findUnique({
        where: { tokenHash: createHash("sha256").update(token).digest("hex") },
        include: { user: true },
      });
      if (!apiToken || apiToken.revokedAt || (apiToken.expiresAt && apiToken.expiresAt < new Date())) {
        throw new UnauthorizedException("Token de agente inválido, revogado ou expirado");
      }
      if (req.method !== "GET" || req.url.includes("/auth/api-tokens")) {
        throw new ForbiddenException("Token de agente é somente leitura");
      }
      const now = Date.now();
      const hits = (agentHits.get(apiToken.id) ?? []).filter((t) => now - t < 60_000);
      if (hits.length >= AGENT_RATE_LIMIT) {
        throw new HttpException("Limite de 60 requisições por minuto do token de agente", HttpStatus.TOO_MANY_REQUESTS);
      }
      hits.push(now);
      agentHits.set(apiToken.id, hits);
      if (now - (agentLastUsedWrite.get(apiToken.id) ?? 0) > 60_000) {
        agentLastUsedWrite.set(apiToken.id, now);
        await this.prisma.apiToken.update({
          where: { id: apiToken.id },
          data: { lastUsedAt: new Date(now) },
        });
      }
      const membership = await this.prisma.spaceMember.findFirst({
        where: { userId: apiToken.userId },
      });
      if (!membership) {
        throw new UnauthorizedException("Usuário sem Space associado");
      }
      req.user = apiToken.user;
      req.spaceId = membership.spaceId;
      req.agentTokenId = apiToken.id;
      return true;
    }

    let payload: SupabaseJwtPayload;
    try {
      payload = await new Promise((resolve, reject) => {
        jwt.verify(token, getKey, { algorithms: ["ES256"] }, (err, decoded) => {
          if (err || !decoded) reject(err);
          else resolve(decoded as SupabaseJwtPayload);
        });
      });
    } catch (err) {
      console.error("JWT verify failed:", err);
      throw new UnauthorizedException("Token inválido ou expirado");
    }

    if (!payload.email) {
      throw new UnauthorizedException("Token sem email");
    }

    // Upsert: primeiro login via magic link cria o App User local automaticamente.
    const user = await this.prisma.user.upsert({
      where: { email: payload.email },
      update: {},
      create: { email: payload.email, name: payload.email.split("@")[0] },
    });

    const membership = await this.prisma.spaceMember.findFirst({
      where: { userId: user.id },
    });
    if (!membership) {
      throw new UnauthorizedException("Usuário sem Space associado");
    }

    req.user = user;
    req.spaceId = membership.spaceId;
    return true;
  }
}
