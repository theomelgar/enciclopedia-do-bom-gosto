import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AddExperienceInput } from "@ebg/shared-types";

@Injectable()
export class ExperiencesService {
  constructor(private readonly prisma: PrismaService) {}

  // Recommendation.rating = média das Experience.rating (única fonte — não há mais input manual no veredito).
  private async recalculateRating(tx: Prisma.TransactionClient, recommendationId: string) {
    const agg = await tx.experience.aggregate({
      where: { recommendationId },
      _avg: { rating: true },
    });
    const avg = agg._avg.rating != null ? Number(agg._avg.rating) : null;
    const rating = avg != null ? Math.round(avg * 10) / 10 : null;
    await tx.recommendation.update({ where: { id: recommendationId }, data: { rating } });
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
      if (dto.rating !== undefined) await this.recalculateRating(tx, existing.recommendationId);
      return exp;
    });
  }
}