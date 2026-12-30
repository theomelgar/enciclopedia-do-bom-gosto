import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { cursorArgs, toCursorPage } from "../common/pagination";
import { CreatePlaceInput, UpdatePlaceInput } from "@ebg/shared-types";
import { StorageService } from "../storage/storage.service";
import { signPaths } from "../common/sign-photos.util";

@Injectable()
export class PlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  // Assina tanto place.photos (próprias) quanto recommendation.photos aninhado (nested via join)
  // e o avatar do autor das experiências do local. Sem assinar, avatarUrl
  // é só o path no bucket privado e a foto quebra na tela (Theo,
  // 2026-12-29 às 20:39: "nas experiências, fotos de perfil não mostram,
  // arquivo quebrado") — o detalhe da recomendação já assinava, o do
  // local não. Falha de assinatura vira null (ícone/iniciais), nunca path.
  private async signPlaceRow<T extends {
    photos?: { url: string }[];
    recommendations?: { recommendation: { photos: { url: string }[] } }[];
    experiences?: { author: { avatarUrl: string | null } }[];
  }>(row: T): Promise<T> {
    const paths = [
      ...(row.photos?.map((p) => p.url) ?? []),
      ...(row.recommendations?.flatMap((rp) => rp.recommendation.photos.map((p) => p.url)) ?? []),
      ...(row.experiences?.map((e) => e.author.avatarUrl).filter((p): p is string => !!p) ?? []),
    ];
    const signed = await signPaths(this.storageService, paths);
    return {
      ...row,
      photos: row.photos?.map((p) => ({ ...p, url: signed[p.url] ?? p.url })),
      recommendations: row.recommendations?.map((rp) => ({
        ...rp,
        recommendation: {
          ...rp.recommendation,
          photos: rp.recommendation.photos.map((p) => ({ ...p, url: signed[p.url] ?? p.url })),
        },
      })),
      experiences: row.experiences?.map((e) => ({
        ...e,
        author: {
          ...e.author,
          avatarUrl: e.author.avatarUrl ? (signed[e.author.avatarUrl] ?? null) : null,
        },
      })),
    };
  }

  async list(
    spaceId: string,
    filters: { near?: string; radius?: string; bbox?: string; cursor?: string; limit?: string; q?: string },
  ) {
    const take = Math.min(Math.max(Number(filters.limit) || 20, 1), 50);

    let nearIds: string[] | null = null;
    if (filters.near) {
      const [latStr, lngStr] = filters.near.split(",").map((s) => s.trim());
      const lat = Number(latStr);
      const lng = Number(lngStr);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        throw new BadRequestException('near inválido — esperado "lat,lng"');
      }
      const radiusMeters = Math.min(Math.max(Number(filters.radius) || 3000, 1), 50000);

      const nearby = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "place"
        WHERE space_id = ${spaceId}
          AND ST_DWithin(geom, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radiusMeters})
      `;
      nearIds = nearby.map((p) => p.id);
    } else if (filters.bbox) {
      const parts = filters.bbox.split(",").map((s) => Number(s.trim()));
      if (parts.length !== 4 || parts.some(Number.isNaN)) {
        throw new BadRequestException('bbox inválido — esperado "minLng,minLat,maxLng,maxLat"');
      }
      const [minLng, minLat, maxLng, maxLat] = parts;

      const within = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "place"
        WHERE space_id = ${spaceId}
          AND ST_Intersects(
            geom::geometry,
            ST_MakeEnvelope(${minLng}, ${minLat}, ${maxLng}, ${maxLat}, 4326)
          )
      `;
      nearIds = within.map((p) => p.id);
    }

    // Busca de locais (decisão de Theo, 2026-12-29): Place continua entidade
    // de apoio (INV-001/ADR-001), mas fica encontrável por nome e localização
    // sem precisar passar por uma Recommendation.
    const q = filters.q?.trim();
    const where = {
      spaceId,
      ...(nearIds ? { id: { in: nearIds } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { address: { contains: q, mode: "insensitive" as const } },
              { neighborhood: { contains: q, mode: "insensitive" as const } },
              { city: { contains: q, mode: "insensitive" as const } },
              { state: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const orderBy = [{ updatedAt: "desc" as const }, { id: "desc" as const }];

    // recommendations só entra no payload em busca geo (near OU bbox — uso: mapa);
    // list geral continua leve, sem esse include. Duas queries literais (não ternário)
    // pra evitar union type no retorno do Prisma — TS2559 em signPlaceRow.
    if (filters.near || filters.bbox) {
      const rows = await this.prisma.place.findMany({
        where,
        orderBy,
        include: {
          category: { select: { name: true, icon: true } },
          _count: { select: { recommendations: true } },
          recommendations: {
            include: { recommendation: { include: { photos: { take: 1 } } } },
          },
        },
        ...cursorArgs(filters.cursor, take),
      });
      const page = toCursorPage(rows, take);
      const total = await this.prisma.place.count({ where });
      return { ...page, total, items: await Promise.all(page.items.map((r) => this.signPlaceRow(r))) };
    }

    const rows = await this.prisma.place.findMany({
      where,
      orderBy,
      include: {
        category: { select: { name: true, icon: true } },
        _count: { select: { recommendations: true } },
      },
      ...cursorArgs(filters.cursor, take),
    });
    // Totalizador da Busca (Theo, 2026-12-29 às 19:36).
    const total = await this.prisma.place.count({ where });
    return { ...toCursorPage(rows, take), total };
  }

  // Deduplicação com trava (decisão de Theo em 2026-12-29 às 19:52):
  // impedir criar o mesmo local duas vezes, obrigando a usar o existente.
  // A Regra de Ouro (similarity > 0.4 OU 100m OU telefone) continua sendo
  // o critério de sugestão; a trava só fecha em sinal forte, para não
  // barrar local legítimo distinto (ex.: outra filial da mesma rede):
  //   - nome normalizado igual, sem coordenadas que separem (>500m libera);
  //   - nome parecido (similarity > 0.4) a até 100m;
  //   - telefone igual com nome parecido (similarity > 0.4).
  // Nome parecido longe, ou perto com nome diferente (lojas no mesmo
  // shopping), passa — continua só sugestão na tela.
  private async assertNotDuplicate(spaceId: string, dto: CreatePlaceInput) {
    const hasPoint = dto.latitude != null && dto.longitude != null;
    const candidates = await this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        address: string | null;
        score: number;
        same_name: boolean;
        distance_m: number | null;
        same_phone: boolean;
      }>
    >(Prisma.sql`
      SELECT id, name, address,
        similarity(name, ${dto.name}) AS score,
        lower(name) = lower(${dto.name}) AS same_name,
        ${hasPoint
          ? Prisma.sql`CASE WHEN geom IS NULL THEN NULL ELSE ST_Distance(geom, ST_SetSRID(ST_MakePoint(${dto.longitude}, ${dto.latitude}), 4326)::geography) END`
          : Prisma.sql`NULL`} AS distance_m,
        ${dto.phone ? Prisma.sql`(phone IS NOT NULL AND phone = ${dto.phone})` : Prisma.sql`false`} AS same_phone
      FROM "place"
      WHERE space_id = ${spaceId}
        AND (similarity(name, ${dto.name}) > 0.4
          OR lower(name) = lower(${dto.name})
          ${dto.phone ? Prisma.sql`OR phone = ${dto.phone}` : Prisma.empty})
      ORDER BY score DESC
      LIMIT 10;
    `);
    // Sem extensão unaccent no banco: nome igual ignorando acento/caixa
    // é conferido aqui, sobre os candidatos da Regra de Ouro.
    const normalize = (v: string) =>
      v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
    const duplicate = candidates.find(
      (c) =>
        ((c.same_name || normalize(c.name) === normalize(dto.name)) &&
          (c.distance_m === null || c.distance_m <= 500)) ||
        (c.score > 0.4 && c.distance_m !== null && c.distance_m <= 100) ||
        (c.same_phone && c.score > 0.4),
    );
    if (duplicate) {
      throw new ConflictException({
        message: `Já existe um local muito parecido: "${duplicate.name}"${duplicate.address ? ` (${duplicate.address})` : ""}. Use o local existente em vez de criar outro.`,
        existingPlace: { id: duplicate.id, name: duplicate.name, address: duplicate.address },
      });
    }
  }

  async create(spaceId: string, userId: string, dto: CreatePlaceInput) {
  await this.assertNotDuplicate(spaceId, dto);
  return this.prisma.$transaction(async (tx) => {
    const place = await tx.place.create({
      data: { spaceId, createdById: userId, updatedById: userId, ...dto },
    });
    if (dto.latitude != null && dto.longitude != null) {
      await tx.$executeRaw`
        UPDATE "place" SET geom = ST_SetSRID(ST_MakePoint(${dto.longitude}, ${dto.latitude}), 4326)::geography
        WHERE id = ${place.id}
      `;
    }
    return place;
  });
}

  async findById(spaceId: string, id: string) {
    const place = await this.prisma.place.findFirstOrThrow({
      where: { id, spaceId },
      include: {
        photos: true,
        recommendations: {
          include: {
            recommendation: {
              include: {
                photos: { take: 1 },
                category: { select: { name: true, icon: true } },
              },
            },
          },
        },
        experiences: {
          include: {
            author: { select: { id: true, name: true, avatarUrl: true } },
            recommendation: { select: { id: true, name: true } },
          },
          orderBy: { visitedAt: "desc" },
        },
      },
    });
    return this.signPlaceRow(place);
  }

  async update(spaceId: string, id: string, dto: UpdatePlaceInput) {
    await this.prisma.place.findFirstOrThrow({ where: { id, spaceId } });
    const { categoryName, categoryId, ...data } = dto;
    return this.prisma.$transaction(async (tx) => {
      const place = await tx.place.update({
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
      if (dto.latitude != null && dto.longitude != null) {
        await tx.$executeRaw`
          UPDATE "place" SET geom = ST_SetSRID(ST_MakePoint(${dto.longitude}, ${dto.latitude}), 4326)::geography
          WHERE id = ${id}
        `;
        } else if (dto.latitude === null && dto.longitude === null) {
        // Endereço trocado pra manual (sem geocoding) — limpa geom, senão fica desalinhado com lat/lng.
        await tx.$executeRaw`UPDATE "place" SET geom = NULL WHERE id = ${id}`;
      }
      return place;
    });
  }

  // Regra de Ouro (DATABASE_SPEC.md §Queries de Dedup): similarity(name) > 0.4 OU
  // ST_DWithin(geom, ponto, 100m) OU telefone igual — candidatos antes de permitir criação.
  findDedupCandidates(
    spaceId: string,
    filters: { name: string; lat?: string; lng?: string; phone?: string },
  ) {
    const lat = filters.lat ? Number(filters.lat) : null;
    const lng = filters.lng ? Number(filters.lng) : null;
    const hasPoint = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);

    return this.prisma.$queryRaw<Array<{ id: string; name: string; score: number }>>(
      Prisma.sql`
        SELECT id, name, similarity(name, ${filters.name}) AS score
        FROM "place"
        WHERE space_id = ${spaceId}
          AND (
            similarity(name, ${filters.name}) > 0.4
            ${hasPoint
              ? Prisma.sql`OR ST_DWithin(geom, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, 100)`
              : Prisma.empty}
            ${filters.phone ? Prisma.sql`OR phone = ${filters.phone}` : Prisma.empty}
          )
        ORDER BY score DESC
        LIMIT 10;
      `,
    );
  }
}