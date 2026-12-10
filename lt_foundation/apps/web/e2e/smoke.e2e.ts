import { test, expect } from "@playwright/test";

// Smoke: prova que a suíte E2E descobre/executa specs e que a app pública carrega.
// Independe de auth/API (a página de login é pública).
test("a página de login carrega (descoberta da suíte E2E)", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});
