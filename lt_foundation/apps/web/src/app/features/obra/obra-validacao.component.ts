import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import {
  ReviewItem,
  ReviewQueueService,
} from "../../core/services/review-queue.service";
import { ReviewItemDetailComponent } from "./review-item-detail.component";

@Component({
  selector: "lt-obra-validacao",
  standalone: true,
  imports: [DatePipe, FormsModule, ReviewItemDetailComponent],
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-base font-semibold text-gray-800">Fila de Validação</h2>
        <span
          class="text-xs font-medium px-2.5 py-1 rounded-full"
          [class]="
            items().length > 0
              ? 'bg-yellow-100 text-yellow-700'
              : 'bg-green-100 text-green-700'
          "
        >
          {{ items().length }} pendente{{ items().length !== 1 ? "s" : "" }}
        </span>
      </div>

      @if (selectedId()) {
        <lt-review-item-detail
          [itemId]="selectedId()!"
          (closed)="closeDetail()"
          (decided)="onDecided()"
        />
      } @else if (loading()) {
        <p class="text-sm text-gray-500">Carregando fila...</p>
      } @else {
        <div class="flex flex-wrap items-center gap-3">
          <label class="text-xs text-gray-600">
            Tipo:
            <select
              class="ml-1 text-xs border rounded px-2 py-1"
              [ngModel]="entityFilter()"
              (ngModelChange)="entityFilter.set($event)"
              data-testid="filter-entity"
            >
              <option value="">todos</option>
              @for (t of entityTypes(); track t) {
                <option [value]="t">{{ entityLabel(t) }}</option>
              }
            </select>
          </label>
          <label class="text-xs text-gray-600 flex items-center gap-1">
            <input
              type="checkbox"
              [ngModel]="onlyNeedsReview()"
              (ngModelChange)="onlyNeedsReview.set($event)"
              data-testid="filter-needs-review"
            />
            apenas com campos a revisar
          </label>
        </div>

        @if (filtered().length === 0) {
          <div
            class="bg-white rounded-xl border border-gray-200 px-5 py-12 text-center text-gray-500 text-sm"
          >
            Nenhuma validação pendente.
            <p class="text-xs text-gray-400 mt-1">
              Os itens a revisar aparecem aqui após o processamento de
              documentos.
            </p>
          </div>
        } @else {
          <div
            class="bg-white rounded-xl border border-gray-200 overflow-hidden"
          >
            <div
              class="px-5 py-3 bg-gray-50 border-b border-gray-200 grid grid-cols-5 gap-4 text-xs font-semibold text-gray-500 uppercase tracking-wide"
            >
              <span>Entidade</span>
              <span>Status</span>
              <span>Campos</span>
              <span>Precisam revisão</span>
              <span>Entrada</span>
            </div>

            @for (item of filtered(); track item.id) {
              <button
                type="button"
                class="w-full text-left px-5 py-4 border-b border-gray-100 last:border-0 grid grid-cols-5 gap-4 items-center hover:bg-gray-50 transition-colors"
                (click)="openDetail(item)"
                data-testid="queue-row"
              >
                <span class="text-xs font-medium text-gray-700">{{
                  entityLabel(item.entityType)
                }}</span>

                <span
                  class="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium w-fit"
                  [class]="statusClass(item.status)"
                >
                  {{ statusLabel(item.status) }}
                </span>

                <span class="text-xs text-gray-500"
                  >{{ item.fields.length }} campos</span
                >

                <span
                  class="text-xs font-medium"
                  [class]="
                    needsReviewCount(item) > 0
                      ? 'text-red-600'
                      : 'text-green-600'
                  "
                >
                  {{ needsReviewCount(item) }} não inspecionado{{
                    needsReviewCount(item) !== 1 ? "s" : ""
                  }}
                </span>

                <span class="text-xs text-gray-400">{{
                  item.createdAt | date: "dd/MM/yy HH:mm"
                }}</span>
              </button>
            }
          </div>
        }
      }
    </div>
  `,
})
export class ObraValidacaoComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ReviewQueueService);

  items = signal<ReviewItem[]>([]);
  loading = signal(true);
  selectedId = signal<string | null>(null);

  entityFilter = signal("");
  onlyNeedsReview = signal(false);

  private workId = "";

  readonly entityTypes = computed(() => [
    ...new Set(this.items().map((i) => i.entityType)),
  ]);

  readonly filtered = computed(() => {
    const type = this.entityFilter();
    const onlyNeeds = this.onlyNeedsReview();
    return this.items().filter((i) => {
      if (type && i.entityType !== type) return false;
      if (onlyNeeds && this.needsReviewCount(i) === 0) return false;
      return true;
    });
  });

  ngOnInit(): void {
    this.workId = this.route.parent!.snapshot.paramMap.get("id") ?? "";
    void this.reload();
  }

  async reload(): Promise<void> {
    this.loading.set(true);
    try {
      this.items.set(await this.service.queue(this.workId));
    } finally {
      this.loading.set(false);
    }
  }

  openDetail(item: ReviewItem): void {
    this.selectedId.set(item.id);
  }

  closeDetail(): void {
    this.selectedId.set(null);
  }

  onDecided(): void {
    this.selectedId.set(null);
    void this.reload();
  }

  needsReviewCount(item: ReviewItem): number {
    return item.fields.filter((f) => f.needsReview && !f.inspected).length;
  }

  entityLabel(type: string): string {
    const map: Record<string, string> = {
      TOWER: "Torre",
      LEG: "Perna",
      STAY: "Estai",
      FOUNDATION: "Fundação",
      LOCATION: "Locação",
      TOWER_STUB: "Stub",
      TOWER_HEIGHT: "Composição de Altura",
    };
    return map[type] ?? type;
  }

  statusClass(status: string): string {
    const map: Record<string, string> = {
      PENDING: "bg-yellow-100 text-yellow-700",
      IN_REVIEW: "bg-blue-100 text-blue-700",
      APPROVED: "bg-green-100 text-green-700",
      REJECTED: "bg-red-100 text-red-700",
    };
    return map[status] ?? "bg-gray-100 text-gray-500";
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      PENDING: "Pendente",
      IN_REVIEW: "Em revisão",
      APPROVED: "Aprovado",
      REJECTED: "Rejeitado",
    };
    return map[status] ?? status;
  }
}
