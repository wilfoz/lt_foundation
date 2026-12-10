import { test, expect, type Locator, type Page } from "@playwright/test";
import { CREDENTIALS, FIXTURE } from "./support/constants";

// Linha da fila por rótulo de entidade (entityLabel do ObraValidacaoComponent).
function row(page: Page, label: string): Locator {
  return page.locator('[data-testid="queue-row"]', { hasText: label });
}

// Loga pela UI e navega até a fila de validação via roteamento SPA (sem reload, para
// preservar a sessão em memória — o app não reidrata a sessão a partir do token).
async function signInAndOpenQueue(page: Page): Promise<void> {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(CREDENTIALS.email);
  await page.locator('input[name="password"]').fill(CREDENTIALS.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");

  await page
    .getByRole("link", { name: new RegExp(FIXTURE.contractNumber) })
    .click();
  await page.waitForURL(`**/obras/${FIXTURE.workId}/torres`);

  await page.getByRole("link", { name: "Validação" }).click();
  await page.waitForURL(`**/obras/${FIXTURE.workId}/validacao`);
}

test.describe("Painel de validação humana (spec 35 §9)", () => {
  test.beforeEach(async ({ page }) => {
    await signInAndOpenQueue(page);
  });

  test("abrir, corrigir e aprovar um item (RN-301/RN-305, CA-350/CA-352..354)", async ({
    page,
  }) => {
    await expect(row(page, "Stub")).toBeVisible();
    await row(page, "Stub").click();

    // Aprovação bloqueada enquanto houver campo needsReview não inspecionado (RN-301).
    await expect(page.getByTestId("approve")).toBeDisabled();

    // Corrige o campo de baixa confiança (override → humanValue + inspected).
    await page.getByTestId("input-towerType").fill("N52SL");
    await page.getByTestId("save-towerType").click();

    // Valor final segue o humanValue (distinto do valor da IA) e marca "corrigido".
    await expect(page.getByTestId("final-towerType")).toContainText("N52SL");
    await expect(page.getByTestId("overridden-mark").first()).toBeVisible();

    // Com o campo inspecionado, a aprovação habilita; aprova.
    await expect(page.getByTestId("approve")).toBeEnabled();
    await page.getByTestId("approve").click();

    // Volta à fila e o item aprovado não aparece mais entre os pendentes.
    await expect(row(page, "Stub")).toHaveCount(0);
  });

  test("rejeitar um item exige motivo (V-303) e remove da fila", async ({
    page,
  }) => {
    await row(page, "Composição de Altura").click();

    await page.getByTestId("open-reject").click();
    await expect(page.getByTestId("reject-modal")).toBeVisible();

    // Sem motivo, a confirmação fica desabilitada (V-303).
    await expect(page.getByTestId("confirm-reject")).toBeDisabled();

    await page
      .getByTestId("reject-reason")
      .fill("Valor ilegível no documento original.");
    await expect(page.getByTestId("confirm-reject")).toBeEnabled();
    await page.getByTestId("confirm-reject").click();

    await expect(row(page, "Composição de Altura")).toHaveCount(0);
  });

  test("aprovação bloqueada com campo não inspecionado (RN-301/V-301)", async ({
    page,
  }) => {
    await row(page, "Fundação").click();

    await expect(page.getByTestId("approve")).toBeDisabled();
    await expect(page.getByText("RN-301")).toBeVisible();
  });
});
