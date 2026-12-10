import { ValidationPipe, BadRequestException } from "@nestjs/common";
import type { ArgumentMetadata } from "@nestjs/common";
import { OverrideFieldDto, RejectDto } from "./validation.controller";

// Regressão do bug descoberto pelo E2E: sob o ValidationPipe global
// (whitelist + forbidNonWhitelisted), o `value` do override precisa de @Allow(),
// senão o pipe rejeita com "property value should not exist" (HTTP 400).
// Este teste falha se o @Allow() for removido do OverrideFieldDto.
describe("OverrideFieldDto no ValidationPipe global (regressão @Allow)", () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const meta = (metatype: unknown): ArgumentMetadata => ({
    type: "body",
    metatype: metatype as ArgumentMetadata["metatype"],
    data: "",
  });

  it("aceita value arbitrário (com e sem justificativa)", async () => {
    await expect(
      pipe.transform(
        { value: "N52SL", justification: "leitura correta" },
        meta(OverrideFieldDto),
      ),
    ).resolves.toEqual({ value: "N52SL", justification: "leitura correta" });

    await expect(
      pipe.transform({ value: 42 }, meta(OverrideFieldDto)),
    ).resolves.toEqual({ value: 42 });
  });

  it("recusa propriedade não declarada (sanidade do forbidNonWhitelisted)", async () => {
    await expect(
      pipe.transform({ value: 1, foo: "x" }, meta(OverrideFieldDto)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("RejectDto exige reason não vazio", async () => {
    await expect(
      pipe.transform({ reason: "valor ilegível" }, meta(RejectDto)),
    ).resolves.toEqual({ reason: "valor ilegível" });
    await expect(
      pipe.transform({ reason: "" }, meta(RejectDto)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
