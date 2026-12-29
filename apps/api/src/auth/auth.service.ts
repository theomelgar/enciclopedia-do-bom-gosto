import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { createHash, randomBytes } from "crypto";
import { createClient } from "@supabase/supabase-js";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly supabase = createClient(
    process.env.SUPABASE_URL ?? "",
    process.env.SUPABASE_ANON_KEY ?? "",
  );

  constructor(
      private readonly prisma: PrismaService
      ,private readonly storageService: StorageService,
  ) {}

  async sendMagicLink(email: string) {
    const { error } = await this.supabase.auth.signInWithOtp({ email });
    if (error) throw error;
    return { sent: true };
  }

  async exchangeToken(accessToken: string) {
    const { data, error } = await this.supabase.auth.getUser(accessToken);
    if (error) throw error;
    return { email: data.user?.email };
  }

  async getCurrentUser(user: { id: string; name: string; email: string }, spaceId: string) {
    const dbUser = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
     const spaces = await this.prisma.spaceMember.findMany({
       where: { userId: user.id },
       include: { space: true },
     });
    return { user: dbUser, currentSpaceId: spaceId, spaces };
   }

  // Exclusão de verdade da foto de perfil (confirmação de Theo em
  // 2026-12-29 às 19:35: "Você vai ter como fazer o negócio de exclusão
  // excluir mesmo?" — "Do perfil."): ao excluir (avatarUrl: null) e ao
  // trocar por outra, o objeto antigo sai do bucket também, não só a
  // referência. Ordem pensada para não quebrar o perfil: primeiro o
  // perfil é atualizado; a remoção do objeto antigo é best-effort
  // depois — se falhar, o perfil já está consistente (sem foto ou com
  // a nova) e o resíduo fica só no bucket, registrado no log.
  async updateProfile(userId: string, dto: { avatarUrl?: string | null; name?: string }) {
    const previous =
      dto.avatarUrl !== undefined
        ? (await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }))
            ?.avatarUrl
        : undefined;
    const updated = await this.prisma.user.update({ where: { id: userId }, data: dto });
    if (previous && previous !== dto.avatarUrl) {
      try {
        await this.storageService.deleteObject(previous);
      } catch (error) {
        this.logger.warn(
          `Não foi possível apagar a foto de perfil antiga do bucket (${previous}): ${String(error)}`,
        );
      }
    }
    return updated;
  }

  // ADR-006, decisões de Theo em 2026-12-29, uma a uma: leitura primeiro
  // ("Leitura primeiro."); sem prazo de expiração — os 90 dias iniciais
  // ("Com prazo." / "O recomendado.") foram revertidos às 20:28 ("O
  // recomendado seria deixar sem tempo de expiração." / "Sim."), com
  // revogação e último uso continuando; limite de 60 requisições por
  // minuto ("Tá bom.");
  // auditoria com último uso visível no perfil ("Pode ser."). Escrita e
  // destrutivas fora. Só o hash SHA-256 fica no banco; o token em claro
  // (prefixo ebg_) aparece uma única vez, na criação.
  async createApiToken(userId: string, name?: string) {
    const token = `ebg_${randomBytes(32).toString("base64url")}`;
    const created = await this.prisma.apiToken.create({
      data: {
        userId,
        name: name?.trim() || "Agente",
        tokenHash: createHash("sha256").update(token).digest("hex"),
        prefix: token.slice(0, 12),
        scope: "read",
        expiresAt: null,
      },
      select: { id: true, name: true, prefix: true, scope: true, expiresAt: true, createdAt: true },
    });
    return { ...created, token };
  }

  listApiTokens(userId: string) {
    return this.prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, prefix: true, scope: true,
        expiresAt: true, lastUsedAt: true, revokedAt: true, createdAt: true,
      },
    });
  }

  async revokeApiToken(userId: string, id: string) {
    const token = await this.prisma.apiToken.findFirst({ where: { id, userId } });
    if (!token) throw new NotFoundException("Token não encontrado");
    return this.prisma.apiToken.update({
      where: { id },
      data: { revokedAt: token.revokedAt ?? new Date() },
      select: { id: true, revokedAt: true },
    });
  }

 async getAvatarSignedUrl(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.avatarUrl) return { url: null };
    const url = await this.storageService.getSignedReadUrl(user.avatarUrl);
    return { url };
  }
}
