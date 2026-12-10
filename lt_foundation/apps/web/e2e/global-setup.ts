import type { FullConfig } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { resolve } from "path";
import { API_BASE, CREDENTIALS, FIXTURE } from "./support/constants";

const SETUP_HINT =
  "Suba a stack local antes do E2E: 'npm run docker:up' + 'npx nx run @lt/api:start:dev' + seed ('cd apps/api && npm run prisma:seed').";

// DATABASE_URL do ambiente ou de apps/api/.env (não dependemos do shell).
function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = resolve(__dirname, "../../api/.env");
  const match = readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.*)$/m);
  if (!match)
    throw new Error(`DATABASE_URL ausente (apps/api/.env). ${SETUP_HINT}`);
  return match[1].trim().replace(/^["']|["']$/g, "");
}

// Health-check da API via login do usuário de teste. Falha com mensagem clara se a stack
// estiver indisponível ou o seed não tiver rodado (Requirement "Execução contra a stack real…").
async function assertApiReady(): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(CREDENTIALS),
    });
  } catch (e) {
    throw new Error(
      `E2E: API indisponível em ${API_BASE}. ${SETUP_HINT} (${(e as Error).message})`,
    );
  }
  if (!res.ok) {
    throw new Error(
      `E2E: login do usuário de teste falhou (HTTP ${res.status}). Confirme o seed. ${SETUP_HINT}`,
    );
  }
}

// Recria a obra de fixture e seus ReviewItem PENDING de forma idempotente, para que os
// cenários sejam repetíveis mesmo após aprovar/rejeitar (Requirement "Dados determinísticos").
async function resetFixtures(db: PrismaClient): Promise<void> {
  const user = await db.user.findUnique({
    where: { email: CREDENTIALS.email },
  });
  if (!user) throw new Error(`E2E: usuário de teste ausente. ${SETUP_HINT}`);

  await db.reviewItem.deleteMany({ where: { workId: FIXTURE.workId } });
  await db.work.upsert({
    where: { id: FIXTURE.workId },
    update: {},
    create: {
      id: FIXTURE.workId,
      name: "E2E - Obra de Validacao",
      contractNumber: FIXTURE.contractNumber,
      createdById: user.id,
    },
  });

  // Item de aprovação (TOWER_STUB): um campo de baixa confiança a corrigir/inspecionar.
  await db.reviewItem.create({
    data: {
      id: FIXTURE.approveItemId,
      workId: FIXTURE.workId,
      entityType: "TOWER_STUB",
      status: "PENDING",
      fields: {
        create: [
          {
            key: "towerType",
            extractedValue: "N51SL",
            parsedValue: "N51SL",
            confidence: 0.4,
            needsReview: true,
          },
          {
            key: "leg",
            extractedValue: "A",
            parsedValue: "A",
            confidence: 0.95,
          },
        ],
      },
    },
  });

  // Item de rejeição (TOWER_HEIGHT).
  await db.reviewItem.create({
    data: {
      id: FIXTURE.rejectItemId,
      workId: FIXTURE.workId,
      entityType: "TOWER_HEIGHT",
      status: "PENDING",
      fields: {
        create: [
          {
            key: "totalHeight",
            extractedValue: "51",
            parsedValue: 51,
            confidence: 0.5,
            needsReview: true,
          },
        ],
      },
    },
  });

  // Item da guarda RN-301/V-301 (FOUNDATION): permanece sem inspeção.
  await db.reviewItem.create({
    data: {
      id: FIXTURE.blockedItemId,
      workId: FIXTURE.workId,
      entityType: "FOUNDATION",
      status: "PENDING",
      fields: {
        create: [
          {
            key: "volume",
            extractedValue: "12.5",
            parsedValue: 12.5,
            confidence: 0.3,
            needsReview: true,
          },
        ],
      },
    },
  });
}

async function globalSetup(_config: FullConfig): Promise<void> {
  await assertApiReady();

  // name-agnostic quanto ao nome do datasource do Prisma.
  process.env.DATABASE_URL = databaseUrl();
  const db = new PrismaClient();
  try {
    await resetFixtures(db);
  } finally {
    await db.$disconnect();
  }
}

export default globalSetup;
