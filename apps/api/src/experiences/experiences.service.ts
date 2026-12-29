import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AddExperienceInput } from "@ebg/shared-types";

@Injectable()
export class ExperiencesService {
  constructor(private readonly prisma: PrismaService) {}

  // Veredito sugerido pela nota (Theo, 2026-12-29 às 20:23–20:25):
  // 4–5 sugere Recomendo, 3 Só em emergência, 1–2 Não recomendo.
  // Sugestão, não trava: a pessoa confirma ou altera a qualquer
  // momento ("O veredito não precisa ficar também bloqueado") — por
  // isso aqui ele só preenche quando ainda não há veredito, e nunca
  // sobrescreve um veredito já dado.
  private suggestedVerdict(rating: number | null) {
    if (rating == null) return undefined;
    const rounded = Math.round(rating);
    if (rounded >= 4) return "RECOMMEND" as const;
    if (rounded === 3) return "EMERGENCY_ONLY" as const;
    return "NOT_RECOMMEND" as const;
  }

  // Recommendation.rating = média das Experience.rating (única fonte — não há mais input manual no veredito).
  // Teve experiência, sai do "quero ir" (Theo, 2026-12-29 às
  // 20:23–20:25: item com experiência vai para a aba "Já foi"): o
  // status vira EXPERIENCED aqui, na mesma transação, sem depender de
  // a pessoa dar o veredito num segundo passo manual.
  private async recalculateRating(tx: Prisma.TransactionClient, recommendationId: string) {
    const agg = await tx.experience.aggregate({
      where: { recommendationId },
      _avg: { rating: true },
      _min: { visitedAt: true },
      _max: { visitedAt: true },
      _count: { _all: true },
    });
    const avg = agg._avg.rating != null ? Number(agg._avg.rating) : null;
    const rating = avg != null ? Math.round(avg * 10) / 10 : null;
    const current = await tx.recommendation.findUniqueOrThrow({
      where: { id: recommendationId },
      select: { status: true, verdict: true, firstExperiencedAt: true },
    });
    await tx.recommendation.update({
      where: { id: recommendationId },
      data: {
        rating,
        ...(agg._count._all > 0 && current.status === "WANT_TO_TRY"
          ? { status: "EXPERIENCED" as const }
          : {}),
        ...(agg._count._all > 0 && current.verdict == null
          ? { verdict: this.suggestedVerdict(rating) }
          : {}),
        ...(agg._count._all > 0
          ? {
              firstExperiencedAt: current.firstExperiencedAt ?? agg._min.visitedAt ?? undefined,
              lastExperiencedAt: agg._max.visitedAt ?? undefined,
            }
          : {}),
      },
    });
  }

  create(spaceId: string, recommendationId: string, authorId: string, dto: AddExperienceInput) {
    return this.prisma.$transaction(async (tx) => {
      await tx.recommendation.findFirstOrThrow({ where: { id: recommendationId, spaceId } });
      const exp = await tx.experience.create({ data: { recommendationId, authorId, ...dto } });
      await this.recalculateRating(tx, recommendationId);
      return exp;
    });
  }

  listByRecommendation(spaceId: string, recommendationId: string) {
    return this.prisma.experience.findMany({
      where: { recommendationId, recommendation: { spaceId } },
      include: { author: true, place: true },
      orderBy: { visitedAt: "desc" },
    });
  }

  async update(spaceId: string, id: string, dto: { rating?: number; comment?: string; placeId?: string | null; visitedAt?: Date | string }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.experience.findFirstOrThrow({ where: { id, recommendation: { spaceId } } });
      const exp = await tx.experience.update({
        where: { id },
        data: {
          rating: dto.rating,
          comment: dto.comment,
          visitedAt: dto.visitedAt ? new Date(dto.visitedAt) : undefined,
          place: dto.placeId === null ? { disconnect: true } : dto.placeId ? { connect: { id: dto.placeId } } : undefined,
        },
      });
      await this.recalculateRating(tx, existing.recommendationId);
      return exp;
    });
  }
}