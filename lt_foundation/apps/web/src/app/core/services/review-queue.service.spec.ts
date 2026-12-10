import { TestBed } from "@angular/core/testing";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { ReviewQueueService } from "./review-queue.service";

describe("ReviewQueueService", () => {
  let service: ReviewQueueService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ReviewQueueService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(ReviewQueueService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it("queue busca a fila da obra", () => {
    service.queue("work-1");
    const req = httpMock.expectOne("/api/v1/obras/work-1/validacao");
    expect(req.request.method).toBe("GET");
    req.flush([]);
  });

  it("getItem busca o detalhe de um item", () => {
    service.getItem("ri-1");
    const req = httpMock.expectOne("/api/v1/review-items/ri-1");
    expect(req.request.method).toBe("GET");
    req.flush({});
  });

  it("override envia value e justificativa", () => {
    service.override("ri-1", "topHeight", 1.2, "corrigido");
    const req = httpMock.expectOne(
      "/api/v1/review-items/ri-1/fields/topHeight/override",
    );
    expect(req.request.method).toBe("PUT");
    expect(req.request.body).toEqual({
      value: 1.2,
      justification: "corrigido",
    });
    req.flush(null);
  });

  it("inspect marca o campo", () => {
    service.inspect("ri-1", "topHeight");
    const req = httpMock.expectOne(
      "/api/v1/review-items/ri-1/fields/topHeight/inspect",
    );
    expect(req.request.method).toBe("PUT");
    req.flush(null);
  });

  it("approve chama o endpoint de aprovação", () => {
    service.approve("ri-1");
    const req = httpMock.expectOne("/api/v1/review-items/ri-1/approve");
    expect(req.request.method).toBe("POST");
    req.flush({});
  });

  it("reject envia o motivo", () => {
    service.reject("ri-1", "ilegível");
    const req = httpMock.expectOne("/api/v1/review-items/ri-1/reject");
    expect(req.request.method).toBe("POST");
    expect(req.request.body).toEqual({ reason: "ilegível" });
    req.flush({});
  });
});
