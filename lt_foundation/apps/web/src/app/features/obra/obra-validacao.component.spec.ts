import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from "@angular/core/testing";
import { ActivatedRoute } from "@angular/router";
import {
  ReviewItem,
  ReviewQueueService,
} from "../../core/services/review-queue.service";
import { ObraValidacaoComponent } from "./obra-validacao.component";

function item(
  id: string,
  entityType: string,
  needsReview: boolean,
): ReviewItem {
  return {
    id,
    entityType,
    status: "PENDING",
    createdAt: "2026-12-08T10:00:00.000Z",
    fields: [
      {
        id: `${id}-f`,
        key: "k",
        extractedValue: "x",
        parsedValue: "x",
        humanValue: null,
        confidence: needsReview ? 0.4 : 1,
        needsReview,
        inspected: false,
        overridden: false,
        auditEntries: [],
      },
    ],
  };
}

describe("ObraValidacaoComponent", () => {
  let fixture: ComponentFixture<ObraValidacaoComponent>;
  let service: jasmine.SpyObj<ReviewQueueService>;

  const queue: ReviewItem[] = [
    item("ri-1", "TOWER_STUB", true),
    item("ri-2", "TOWER_HEIGHT", false),
  ];

  beforeEach(() => {
    service = jasmine.createSpyObj("ReviewQueueService", [
      "queue",
      "count",
      "getItem",
      "override",
      "inspect",
      "approve",
      "reject",
    ]) as jasmine.SpyObj<ReviewQueueService>;
    service.queue.and.returnValue(Promise.resolve(queue));
    service.getItem.and.returnValue(Promise.resolve(queue[0]));

    TestBed.configureTestingModule({
      imports: [ObraValidacaoComponent],
      providers: [
        { provide: ReviewQueueService, useValue: service },
        {
          provide: ActivatedRoute,
          useValue: {
            parent: { snapshot: { paramMap: new Map([["id", "work-1"]]) } },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ObraValidacaoComponent);
  });

  function rows(): NodeListOf<HTMLElement> {
    return fixture.nativeElement.querySelectorAll('[data-testid="queue-row"]');
  }

  it("lista os itens da fila da obra", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(rows().length).toBe(2);
  }));

  it("filtra por tipo de entidade", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    fixture.componentInstance.entityFilter.set("TOWER_HEIGHT");
    fixture.detectChanges();
    expect(rows().length).toBe(1);
  }));

  it("filtra por campos a revisar (needsReview > 0)", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    fixture.componentInstance.onlyNeedsReview.set(true);
    fixture.detectChanges();
    expect(rows().length).toBe(1); // apenas ri-1 tem needsReview
  }));

  it("abre o detalhe ao clicar em um item", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    rows()[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedId()).toBe("ri-1");
    expect(
      fixture.nativeElement.querySelector("lt-review-item-detail"),
    ).toBeTruthy();
  }));

  it("exibe o contador de pendentes com o total de itens", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain("2 pendentes");
  }));

  it("mostra estado vazio quando não há itens na fila", fakeAsync(() => {
    service.queue.and.returnValue(Promise.resolve([]));
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(rows().length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain(
      "Nenhuma validação pendente",
    );
  }));
});
