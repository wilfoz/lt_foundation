import { ComponentRef } from "@angular/core";
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from "@angular/core/testing";
import {
  ReviewItem,
  ReviewQueueService,
} from "../../core/services/review-queue.service";
import { ReviewItemDetailComponent } from "./review-item-detail.component";

function itemWith(fields: Partial<ReviewItem["fields"][number]>[]): ReviewItem {
  return {
    id: "ri-1",
    entityType: "TOWER_STUB",
    status: "PENDING",
    createdAt: "2026-12-08T10:00:00.000Z",
    fields: fields.map((f, i) => ({
      id: `f-${i}`,
      key: f.key ?? `k${i}`,
      extractedValue: f.extractedValue ?? "x",
      parsedValue: f.parsedValue ?? "x",
      humanValue: f.humanValue ?? null,
      confidence: f.confidence ?? 1,
      needsReview: f.needsReview ?? false,
      inspected: f.inspected ?? false,
      overridden: f.overridden ?? false,
      auditEntries: f.auditEntries ?? [],
    })),
  };
}

describe("ReviewItemDetailComponent", () => {
  let fixture: ComponentFixture<ReviewItemDetailComponent>;
  let ref: ComponentRef<ReviewItemDetailComponent>;
  let service: jasmine.SpyObj<ReviewQueueService>;

  function setup(item: ReviewItem) {
    service = jasmine.createSpyObj("ReviewQueueService", [
      "queue",
      "count",
      "getItem",
      "override",
      "inspect",
      "approve",
      "reject",
    ]) as jasmine.SpyObj<ReviewQueueService>;
    service.getItem.and.returnValue(Promise.resolve(item));
    service.override.and.returnValue(Promise.resolve());
    service.inspect.and.returnValue(Promise.resolve());
    service.approve.and.returnValue(Promise.resolve(item));
    service.reject.and.returnValue(Promise.resolve(item));

    TestBed.configureTestingModule({
      imports: [ReviewItemDetailComponent],
      providers: [{ provide: ReviewQueueService, useValue: service }],
    });
    fixture = TestBed.createComponent(ReviewItemDetailComponent);
    ref = fixture.componentRef;
    ref.setInput("itemId", "ri-1");
  }

  function el(testid: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(`[data-testid="${testid}"]`);
  }

  it("renderiza badges de confiança (verde/amarelo/vermelho) e destaca overridden", fakeAsync(() => {
    setup(
      itemWith([
        { key: "high", confidence: 0.95 },
        { key: "mid", confidence: 0.7 },
        { key: "low", confidence: 0.4, needsReview: true },
        { key: "edited", confidence: 0.95, overridden: true, humanValue: 9 },
      ]),
    );
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(el("badge-high")!.className).toContain("green");
    expect(el("badge-mid")!.className).toContain("yellow");
    expect(el("badge-low")!.className).toContain("red");
    expect(el("overridden-mark")).toBeTruthy();
    // finalValue segue humanValue quando presente
    expect(el("final-edited")!.textContent).toContain("9");
  }));

  it("canApprove: desabilita aprovar enquanto houver needsReview não inspecionado", fakeAsync(() => {
    setup(itemWith([{ key: "low", confidence: 0.4, needsReview: true }]));
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const approve = el("approve") as HTMLButtonElement;
    expect(approve.disabled).toBeTrue();
  }));

  it("canApprove: habilita aprovar quando needsReview foi inspecionado", fakeAsync(() => {
    setup(
      itemWith([
        { key: "low", confidence: 0.4, needsReview: true, inspected: true },
      ]),
    );
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const approve = el("approve") as HTMLButtonElement;
    expect(approve.disabled).toBeFalse();
  }));

  it("override chama o serviço com o novo valor", fakeAsync(() => {
    setup(itemWith([{ key: "topHeight", confidence: 0.4, needsReview: true }]));
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    fixture.componentInstance.drafts["topHeight"] = "1.2";
    (el("save-topHeight") as HTMLButtonElement).click();
    tick();

    expect(service.override).toHaveBeenCalledWith(
      "ri-1",
      "topHeight",
      1.2,
      undefined,
    );
  }));

  it("rejeição exige motivo antes de enviar", fakeAsync(() => {
    setup(itemWith([{ key: "k", confidence: 1 }]));
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    (el("open-reject") as HTMLButtonElement).click();
    fixture.detectChanges();
    // sem motivo → botão de confirmar desabilitado
    expect((el("confirm-reject") as HTMLButtonElement).disabled).toBeTrue();

    fixture.componentInstance.rejectReason = "ilegível";
    fixture.detectChanges();
    expect((el("confirm-reject") as HTMLButtonElement).disabled).toBeFalse();

    (el("confirm-reject") as HTMLButtonElement).click();
    tick();
    expect(service.reject).toHaveBeenCalledWith("ri-1", "ilegível");
  }));

  it("exibe erro do backend quando a ação é recusada (ex.: V-302)", fakeAsync(() => {
    setup(itemWith([{ key: "k", confidence: 1 }]));
    service.approve.and.callFake(() =>
      Promise.reject({
        error: { message: "Item APPROVED é somente-leitura (V-302)" },
      }),
    );
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    (el("approve") as HTMLButtonElement).click();
    tick();
    fixture.detectChanges();
    expect(el("error")!.textContent).toContain("V-302");
  }));
});
