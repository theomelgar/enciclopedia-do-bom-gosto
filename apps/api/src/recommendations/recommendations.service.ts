import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash, randomUUID } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
import { cursorArgs, toCursorPage } from "../common/pagination";
import {
  CreateRecommendationInput,
  SetVerdictInput,
  LinkPlaceInput,
  AddPriceEntryInput,
  AddPurchaseLinkInput,
} from "@ebg/shared-types";
import { SearchService } from "../search/search.service";
import { StorageService } from "../storage/storage.service";
import { signPaths } from "../common/sign-photos.util";

interface ListFilters {
  q?: string;
  status?: string;
  collectionId?: string;
  categoryId?: string;
  sort?: string;
  near?: string;
  radius?: string;
  cursor?: string;
  limit?: string;
}

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly searchService: SearchService,
    private readonly storageService: StorageService,
  ) {}
  
  private generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O/1/I — evita confusão ao ditar
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

async createShareCode(spaceId: string, recommendationId: string, userId: string) {
  await this.prisma.recommendation.findFirstOrThrow({ where: { id: recommendationId, spaceId } });
  const code = this.generateCode();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await this.prisma.recommendationShareCode.create({
    data: { code, recommendationId, createdById: userId, expiresAt },
  });
  return { code };
}

  private async withSignedPhotos<T extends { photos: { url: string }[] }>(rows: T[]): Promise<T[]> {
    const signed = await signPaths(this.storageService, rows.flatMap((r) => r.photos.map((p) => p.url)));
    return rows.map((r) => ({ ...r, photos: r.photos.map((p) => ({ ...p, url: signed[p.url] ?? p.url })) }));
  }

  private resolveOrderBy(sort?: string): Prisma.RecommendationOrderByWithRelationInput[] {
    switch (sort) {
      case "experiences_desc":
        return [{ experiences: { _count: "desc" } }, { id: "desc" }];
      case "experiences_asc":
        return [{ experiences: { _count: "asc" } }, { id: "desc" }];
      case "rating_desc":
        return [{ rating: { sort: "desc", nulls: "last" } }, { id: "desc" }];
      case "rating_asc":
        return [{ rating: { sort: "asc", nulls: "last" } }, { id: "desc" }];
      default:
        return [{ updatedAt: "desc" }, { id: "desc" }];
    }
  }

  async list(spaceId: string, filters: ListFilters) {
    const take = Math.min(Math.max(Number(filters.limit) || 20, 1), 50);

    if (filters.q) {
      const ids = await this.searchService.searchIds(spaceId, filters.q);
      if (ids.length === 0) return { items: [], nextCursor: null, total: 0 };

      const rows = await this.prisma.recommendation.findMany({
        where: {
          id: { in: ids },
          spaceId,
          status: filters.status as any,
          ...(filters.collectionId && {
            collections: { some: { collectionId: filters.collectionId } },
          }),
          ...(filters.categoryId && { categoryId: filters.categoryId }),
        },
        include: {
          places: { include: { place: true } },
          photos: true,
          category: { select: { name: true, icon: true } },
          _count: { select: { experiences: true } },
        },
      });

      // Ordenação da Busca (decisão de Theo em 2026-12-29 às 19:20,
      // conjunto completo restaurado às 19:34): as cinco ordenações do
      // seletor antigo — Recentes, Melhores avaliados, Piores avaliados,
      // Mais experimentados e Menos experimentados — valem também com
      // termo; sem sort explícito, mantém a relevância da busca.
      // "Experimentados" = contagem de Experience. Sem nota (rating
      // nulo) vai para o fim nas duas direções, como no resolveOrderBy.
      const rank = new Map(ids.map((id, i) => [id, i]));
      if (filters.sort === "rating_desc") {
        rows.sort((a, b) => Number(b.rating ?? -1) - Number(a.rating ?? -1) || rank.get(a.id)! - rank.get(b.id)!);
      } else if (filters.sort === "rating_asc") {
        rows.sort((a, b) => Number(a.rating ?? Number.POSITIVE_INFINITY) - Number(b.rating ?? Number.POSITIVE_INFINITY) || rank.get(a.id)! - rank.get(b.id)!);
      } else if (filters.sort === "experiences_desc") {
        rows.sort((a, b) => b._count.experiences - a._count.experiences || rank.get(a.id)! - rank.get(b.id)!);
      } else if (filters.sort === "experiences_asc") {
        rows.sort((a, b) => a._count.experiences - b._count.experiences || rank.get(a.id)! - rank.get(b.id)!);
      } else if (filters.sort === "recent") {
        rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || rank.get(a.id)! - rank.get(b.id)!);
      } else {
        rows.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
      }
      // Cursor também com termo (decisão de Theo em 2026-12-29 às 19:17:
      // busca mostra tudo em lotes de 30, rolagem contínua, sem paginação
      // numerada). O cursor é o id do último item do lote anterior, na
      // ordem de relevância; cursor desconhecido recomeça do início.
      const start = filters.cursor ? rows.findIndex((r) => r.id === filters.cursor) + 1 : 0;
      const pageRows = rows.slice(start, start + take);
      const hasMore = start + take < rows.length;
      return {
        items: await this.withSignedPhotos(pageRows.map(({ _count, ...rest }) => rest)),
        nextCursor: hasMore ? pageRows[pageRows.length - 1].id : null,
        // Totalizador da Busca (pedido de Theo em 2026-12-29 às 19:36:
        // "Para eu ter uma noção de quantos resultados trouxe.").
        total: rows.length,
      };
    }

    const where = {
      spaceId,
      status: filters.status as any,
      ...(filters.collectionId && {
        collections: { some: { collectionId: filters.collectionId } },
      }),
      ...(filters.categoryId && { categoryId: filters.categoryId }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.recommendation.findMany({
        where,
        include: { places: { include: { place: true } }, photos: true, category: { select: { name: true, icon: true } } },
        orderBy: this.resolveOrderBy(filters.sort),
        ...cursorArgs(filters.cursor, take),
      }),
      // Totalizador da Busca (Theo, 2026-12-29 às 19:36).
      this.prisma.recommendation.count({ where }),
    ]);
    const page = toCursorPage(rows, take);
    return { ...page, total, items: await this.withSignedPhotos(page.items) };
  }
  
  async create(spaceId: string, userId: string, dto: CreateRecommendationInput) {
    const { keywords = [], categoryName, categoryId, brandId, ...data } = dto;
    const rec = await this.prisma.recommendation.create({
      data: {
        ...data,
        space: { connect: { id: spaceId } },
        createdBy: { connect: { id: userId } },
        updatedBy: { connect: { id: userId } },
        brand: brandId ? { connect: { id: brandId } } : undefined,
        category: categoryName
          ? { connectOrCreate: { where: { name: categoryName }, create: { name: categoryName } } }
          : categoryId
            ? { connect: { id: categoryId } }
            : undefined,
        keywords: keywords.length
          ? {
              create: keywords.map((label) => ({
                keyword: {
                  connectOrCreate: {
                    where: { spaceId_label: { spaceId, label } },
                    create: { spaceId, label },
                  },
                },
              })),
            }
          : undefined,
      },
    });

    this.attachAutoPhoto(spaceId, rec.id, dto.name, categoryName).catch(() => {
      /* best-effort — auto-foto nunca bloqueia INV-008 */
    });

    return rec;
  }

  async deletePhoto(spaceId: string, recommendationId: string, photoId: string) {
    const photo = await this.prisma.photo.findFirstOrThrow({
      where: { id: photoId, recommendationId, recommendation: { spaceId } },
    });
    await this.storageService.deleteObject(photo.url);
    return this.prisma.photo.delete({ where: { id: photoId } });
  }

  private async fetchWikiThumbnail(host: string, q: string): Promise<string | undefined> {
  const searchUrl = new URL(`https://${host}/w/api.php`);
  searchUrl.search = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: q,
    gsrlimit: "1",
    prop: "pageimages",
    pithumbsize: "800",
    format: "json",
    origin: "*",
  }).toString();

  const res = await fetch(searchUrl, {
    headers: { "User-Agent": "EnciclopediaDoBomGosto/1.0 (contato@ebg.app)" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return undefined;
  const data = await res.json();
  const pages = data.query?.pages;
  return pages ? (Object.values(pages)[0] as any)?.thumbnail?.source : undefined;
}

private async attachAutoPhoto(spaceId: string, recommendationId: string, name: string, categoryName?: string) {
  const q = categoryName ? `${name} ${categoryName}` : name;

  const imageUrl =
    (await this.fetchWikiThumbnail("pt.wikipedia.org", q)) ??
    (await this.fetchWikiThumbnail("en.wikipedia.org", q));
  if (!imageUrl) return; // sem artigo em nenhum idioma — no-op, esperado pra entidades locais/obscuras

  const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(5000) });
  if (!imgRes.ok) return;
  const contentType = imgRes.headers.get("content-type") ?? "image/jpeg";
  const ext = contentType.split("/")[1]?.split(";")[0] ?? "jpg";
  const buffer = Buffer.from(await imgRes.arrayBuffer());
  const path = `${spaceId}/${randomUUID()}.${ext}`;

  await this.storageService.uploadBuffer(path, buffer, contentType);
  await this.prisma.photo.create({ data: { recommendationId, url: path, kind: "recommendation" } });
}
  async findById(spaceId: string, id: string) {
    const rec = await this.prisma.recommendation.findFirstOrThrow({
      where: { id, spaceId },
      include: {
        places: { include: { place: true, priceHistory: true } },
        purchaseLinks: true,
        experiences: {
          include: {
            author: { select: { id: true, name: true, avatarUrl: true } },
            place: true,
          },
          orderBy: { visitedAt: "desc" },
        },        photos: true,
        collections: { include: { collection: true } },
        brand: true,
        category: true,
      },
    });
    const [withPhotos] = await this.withSignedPhotos([rec]);

    const avatarPaths = withPhotos.experiences
      .map((e) => e.author.avatarUrl)
      .filter((p): p is string => !!p);
    const signedAvatars = await signPaths(this.storageService, avatarPaths);

    return {
      ...withPhotos,
      experiences: withPhotos.experiences.map((e) => ({
        ...e,
        author: {
          ...e.author,
          avatarUrl: e.author.avatarUrl ? (signedAvatars[e.author.avatarUrl] ?? null) : null,
        },
      })),
    };
  }

  async update(spaceId: string, id: string, dto: Partial<CreateRecommendationInput>) {
    await this.prisma.recommendation.findFirstOrThrow({ where: { id, spaceId } });
    const { keywords, categoryName, categoryId, ...data } = dto as any;
    return this.prisma.recommendation.update({
      where: { id },
      data: {
        ...data,
        category: categoryName
          ? { connectOrCreate: { where: { name: categoryName }, create: { name: categoryName } } }
          : categoryId
            ? { connect: { id: categoryId } }
            : categoryId === null
              ? { disconnect: true }
              : undefined,
      },
    });
  }

  // Local sozinho não fica (decisão de Theo em 2026-12-29 às 19:48,
  // depois de perguntar se o órfão podia ser útil: "o local ele herda,
  // ele tem como principal fonte o endereço, vai ser um mapa e vai ter
  // as experiências" dos itens — "pode excluir o local quando ele for
  // sozinho"). Sem nenhuma Recommendation vinculada, o Place é apagado
  // junto, foto do bucket inclusive; local ainda vinculado a outro item
  // nunca é tocado. Experiências que apontavam para ele ficam, só sem o
  // vínculo de local.
  private async deleteOrphanPlaces(spaceId: string, placeIds: string[]) {
    for (const placeId of [...new Set(placeIds)]) {
      const links = await this.prisma.recommendationPlace.count({ where: { placeId } });
      if (links > 0) continue;
      const place = await this.prisma.place.findFirst({
        where: { id: placeId, spaceId },
        include: { photos: true },
      });
      if (!place) continue;
      for (const photo of place.photos) {
        try {
          await this.storageService.deleteObject(photo.url);
        } catch {
          // objeto órfão no bucket não impede apagar o local
        }
      }
      await this.prisma.$transaction([
        this.prisma.photo.deleteMany({ where: { placeId } }),
        this.prisma.experience.updateMany({ where: { placeId }, data: { placeId: null } }),
        this.prisma.place.delete({ where: { id: placeId } }),
      ]);
    }
  }

  async remove(spaceId: string, id: string) {
    const recommendation = await this.prisma.recommendation.findFirstOrThrow({
      where: { id, spaceId },
      include: { photos: { select: { url: true } } },
    });
    const links = await this.prisma.recommendationPlace.findMany({
      where: { recommendationId: id },
      select: { placeId: true },
    });
    // Foto da recomendação sai do bucket junto (Theo, 2026-12-29 às
    // 22:24, depois de apagar órfãos na mão): sem isso, excluir a
    // recomendação apagava só as linhas de photo por cascade e deixava
    // os arquivos para trás. Apaga os objetos antes do registro: se o
    // storage falhar, nada é excluído e dá para tentar de novo.
    await this.storageService.deleteObjects(
      [...new Set(recommendation.photos.map((photo) => photo.url))],
    );
    const deleted = await this.prisma.recommendation.delete({ where: { id } });
    await this.deleteOrphanPlaces(spaceId, links.map((l) => l.placeId));
    return deleted;
  }

  // Veredito editável a qualquer momento (Theo, 2026-12-29 às
  // 20:23–20:25: sugerido pela nota, pessoa confirma ou altera, "não
  // precisa ficar também bloqueado"). Alterar não reinicia a data da
  // primeira experiência.
  async setVerdict(spaceId: string, id: string, dto: SetVerdictInput) {
    const current = await this.prisma.recommendation.findFirstOrThrow({ where: { id, spaceId } });
    return this.prisma.recommendation.update({
      where: { id },
      data: {
        verdict: dto.verdict,
        status: "EXPERIENCED",
        firstExperiencedAt: current.firstExperiencedAt ?? new Date(),
        lastExperiencedAt: current.lastExperiencedAt ?? new Date(),
      },
    });
  }

  async linkPlace(spaceId: string, recommendationId: string, dto: LinkPlaceInput) {
    await this.prisma.recommendation.findFirstOrThrow({ where: { id: recommendationId, spaceId } });
    return this.prisma.recommendationPlace.create({ data: { recommendationId, ...dto } });
  }

  async unlinkPlace(spaceId: string, recommendationId: string, placeId: string) {
    await this.prisma.recommendationPlace.findFirstOrThrow({
      where: { recommendationId, placeId, recommendation: { spaceId } },
    });
    const deleted = await this.prisma.recommendationPlace.delete({
      where: { recommendationId_placeId: { recommendationId, placeId } },
    });
    await this.deleteOrphanPlaces(spaceId, [placeId]);
    return deleted;
  }

  async addPriceEntry(spaceId: string, recommendationId: string, placeId: string, dto: AddPriceEntryInput) {
    const link = await this.prisma.recommendationPlace.findFirstOrThrow({
      where: { recommendationId, placeId, recommendation: { spaceId } },
    });
    await this.prisma.recommendationPlace.update({
      where: { id: link.id },
      data: { lastPrice: dto.price },
    });
    return this.prisma.priceEntry.create({
      data: { recommendationPlaceId: link.id, price: dto.price, paidAt: dto.paidAt },
    });
  }

  async addPurchaseLink(spaceId: string, recommendationId: string, dto: AddPurchaseLinkInput) {
    await this.prisma.recommendation.findFirstOrThrow({ where: { id: recommendationId, spaceId } });
    return this.prisma.purchaseLink.create({ data: { recommendationId, ...dto } });
  }

  async removePurchaseLink(spaceId: string, linkId: string) {
    await this.prisma.purchaseLink.findFirstOrThrow({ where: { id: linkId, recommendation: { spaceId } } });
    return this.prisma.purchaseLink.delete({ where: { id: linkId } });
  }

  async addPhoto(spaceId: string, recommendationId: string, url: string, kind: string) {
    await this.prisma.recommendation.findFirstOrThrow({ where: { id: recommendationId, spaceId } });
    return this.prisma.photo.create({ data: { recommendationId, url, kind } });
  }

  // Regra de Ouro, nível 2 (DATABASE_SPEC.md): evita duas Recommendations "Pizza Portuguesa"
  // no mesmo Space+categoria; ao confirmar, o client só vincula novo Place/PurchaseLink.
  findDedupCandidates(spaceId: string, name: string, categoryId?: string) {
    return this.prisma.$queryRaw<Array<{ id: string; name: string; score: number }>>(
      Prisma.sql`
        SELECT id, name, similarity(name, ${name}) AS score
        FROM "recommendation"
        WHERE space_id = ${spaceId}
          ${categoryId ? Prisma.sql`AND category_id = ${categoryId}` : Prisma.empty}
          AND similarity(name, ${name}) > 0.4
        ORDER BY score DESC
        LIMIT 10;
      `,
    );
  }

  // Retrospectiva pessoal (Theo, 2026-12-29 às 19:01 desenho, 19:57
  // "a retrospectiva você pode colocar sim já"; sazonalidade ficou de
  // fora por decisão dele no mesmo dia): só dados do próprio Space, sem
  // comparação com outras pessoas. Ano em números calmos, experiências
  // mês a mês pelas datas, destaques e quero ir pendente como convite.
  async retrospective(spaceId: string, year = new Date().getFullYear()) {
    const from = new Date(Date.UTC(year, 0, 1));
    const to = new Date(Date.UTC(year + 1, 0, 1));
    const experiences = await this.prisma.experience.findMany({
      where: { visitedAt: { gte: from, lt: to }, recommendation: { spaceId } },
      orderBy: { visitedAt: "asc" },
      include: {
        recommendation: {
          select: {
            id: true, name: true, status: true, verdict: true, rating: true,
            category: { select: { name: true, icon: true } },
            photos: { select: { url: true }, take: 1 },
          },
        },
        place: { select: { id: true, name: true } },
        // Quem viveu faz parte da experiência na retrospectiva (Theo,
        // 2026-12-29 às 21:04): autor com avatar, assinado abaixo,
        // nunca path cru do bucket privado.
        author: { select: { id: true, name: true, avatarUrl: true } },
      },
    });
    const signedAvatars = await signPaths(
      this.storageService,
      experiences.map((e) => e.author.avatarUrl).filter((path): path is string => !!path),
    );
    const signed = await signPaths(
      this.storageService,
      experiences.flatMap((e) => e.recommendation.photos.map((ph) => ph.url)),
    );
    const wantPending = await this.prisma.recommendation.findMany({
      where: { spaceId, status: "WANT_TO_TRY" },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true, name: true, status: true, verdict: true, rating: true,
        category: { select: { name: true, icon: true } },
        photos: { select: { url: true }, take: 1 },
      },
    });
    const signedWant = await signPaths(
      this.storageService,
      wantPending.flatMap((r) => r.photos.map((ph) => ph.url)),
    );
    const ratings = experiences.map((e) => Number(e.rating)).filter(Number.isFinite);
    return {
      year,
      totals: {
        experiences: experiences.length,
        recommendations: new Set(experiences.map((e) => e.recommendationId)).size,
        places: new Set(experiences.map((e) => e.placeId).filter(Boolean)).size,
        averageRating: ratings.length
          ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
          : null,
      },
      experiences: experiences.map((e) => ({
        id: e.id,
        visitedAt: e.visitedAt,
        rating: e.rating,
        comment: e.comment,
        place: e.place,
        author: {
          ...e.author,
          avatarUrl: e.author.avatarUrl ? (signedAvatars[e.author.avatarUrl] ?? null) : null,
        },
        recommendation: {
          ...e.recommendation,
          photos: e.recommendation.photos.map((ph) => ({ url: signed[ph.url] ?? ph.url })),
        },
      })),
      wantPending: wantPending.map((r) => ({
        ...r,
        photos: r.photos.map((ph) => ({ url: signedWant[ph.url] ?? ph.url })),
      })),
    };
  }

  // 1 sugestão/dia, determinística — muda a cada 24h (seed = spaceId + data UTC).
  async dailySuggestions(spaceId: string) {
    const pool = await this.prisma.recommendation.findMany({
      where: { spaceId, status: "EXPERIENCED" },
      orderBy: { id: "asc" },
      select: {
                id: true,
                name: true,
                verdict: true,
                category: { select: { name: true, icon: true } },
                photos: { select: { url: true }, take: 1 } },
    });
    if (pool.length === 0) return [];

    const today = new Date().toISOString().slice(0, 10);
    const seed = createHash("sha256").update(`${spaceId}:${today}`).digest();
    const index = seed.readUInt32BE(0) % pool.length;

    const [picked] = await this.withSignedPhotos([pool[index]]);
    return [picked];
  }
}
