import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ReviewField } from "../../core/services/review-queue.service";
import { AuditTrailComponent } from "./audit-trail.component";

describe("AuditTrailComponent", () => {
  let fixture: ComponentFixture<AuditTrailComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AuditTrailComponent] });
    fixture = TestBed.createComponent(AuditTrailComponent);
  });

  it("lista as ações em ordem cronológica com usuário, campo e valor anterior → novo", () => {
    const fields: ReviewField[] = [
      {
        id: "f-1",
        key: "topHeight",
        extractedValue: "1",
        parsedValue: 1,
        humanValue: 2,
        confidence: 0.4,
        needsReview: true,
        inspected: true,
        overridden: true,
        auditEntries: [
          {
            id: "a-2",
            userId: "u-1",
            action: "OVERRIDE",
            previousValue: 1,
            newValue: 2,
            justification: "corrigido",
            timestamp: "2026-12-08T10:05:00.000Z",
          },
        ],
      },
      {
        id: "f-2",
        key: "baseDepth",
        extractedValue: "3",
        parsedValue: 3,
        humanValue: null,
        confidence: 0.5,
        needsReview: true,
        inspected: true,
        overridden: false,
        auditEntries: [
          {
            id: "a-1",
            userId: "u-1",
            action: "INSPECT",
            timestamp: "2026-12-08T10:01:00.000Z",
          },
        ],
      },
    ];
    fixture.componentRef.setInput("fields", fields);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      '[data-testid="trail-row"]',
    );
    expect(rows.length).toBe(2);
    // ordem cronológica: INSPECT (10:01) antes de OVERRIDE (10:05)
    expect(rows[0].textContent).toContain("INSPECT");
    expect(rows[0].textContent).toContain("baseDepth");
    expect(rows[1].textContent).toContain("OVERRIDE");
    expect(rows[1].textContent).toContain("corrigido");
  });

  it("mostra estado vazio sem auditoria", () => {
    fixture.componentRef.setInput("fields", []);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="trail-empty"]'),
    ).toBeTruthy();
  });
});
