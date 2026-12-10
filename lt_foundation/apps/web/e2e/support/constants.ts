// Bases da stack local. Sobrescrevíveis por env para cenários alternativos.
export const WEB_BASE = process.env.E2E_WEB_BASE ?? "http://localhost:4200";
export const API_BASE =
  process.env.E2E_API_BASE ?? "http://localhost:3000/api/v1";

// Usuário de teste do seed (apps/api/prisma/seed.ts).
export const CREDENTIALS = {
  email: "engenheiro@ltfoundation.com",
  password: "Eng@123456",
};

// Fixtures determinísticas, recriadas no globalSetup a cada execução (ids fixos).
export const FIXTURE = {
  workId: "11111111-1111-4111-8111-111111111111",
  contractNumber: "E2E-0001",
  approveItemId: "a1111111-1111-4111-8111-111111111111",
  rejectItemId: "b2222222-2222-4222-8222-222222222222",
  blockedItemId: "c3333333-3333-4333-8333-333333333333",
};
