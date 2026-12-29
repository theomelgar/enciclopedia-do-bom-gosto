import { Injectable, Logger } from "@nestjs/common";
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

 async getAvatarSignedUrl(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.avatarUrl) return { url: null };
    const url = await this.storageService.getSignedReadUrl(user.avatarUrl);
    return { url };
  }
}
