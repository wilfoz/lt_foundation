import { execSync } from "child_process";
import * as path from "path";
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { PrismaClient } from "@prisma/client";

// Suporte de testes de integração: sobe um Postgres efêmero (Testcontainers),
// aplica o schema.prisma via `db push` e entrega um PrismaClient conectado. Não é
// código de produção (excluído do build e do jest de unidade).

const SCHEMA_PATH = path.resolve(
  __dirname,
  "../../../../../../prisma/schema.prisma",
);

export interface PostgresTestContext {
  container: StartedPostgreSqlContainer;
  prisma: PrismaClient;
  stop: () => Promise<void>;
}

export async function startPostgres(): Promise<PostgresTestContext> {
  const container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const url = container.getConnectionUri();

  // Cria o schema no container a partir do schema.prisma, sem migrations.
  execSync(
    `npx prisma db push --schema="${SCHEMA_PATH}" --skip-generate --accept-data-loss`,
    { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" },
  );

  const prisma = new PrismaClient({ datasources: { db: { url } } });
  await prisma.$connect();

  return {
    container,
    prisma,
    stop: async () => {
      await prisma.$disconnect();
      await container.stop();
    },
  };
}

// Cria uma obra (com o usuário dono exigido pela FK) e devolve seu id.
export async function seedWork(
  prisma: PrismaClient,
  label: string,
): Promise<string> {
  const user = await prisma.user.create({
    data: {
      email: `${label}@lt.test`,
      name: `User ${label}`,
      passwordHash: "x",
    },
  });
  const work = await prisma.work.create({
    data: {
      name: `Obra ${label}`,
      contractNumber: `C-${label}`,
      createdById: user.id,
    },
  });
  return work.id;
}
