import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { DatePipe, JsonPipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import {
  ReviewField,
  ReviewItem,
  ReviewQueueService,
} from "../../core/services/review-queue.service";
import { AuditTrailComponent } from "./audit-trail.component";

// Painel de detalhe/edição de um ReviewItem (spec 35 §9). Exibe os campos com badge de
// confiança, permite override + inspeção e decide aprovar/rejeitar. O backend é a
// autoridade (V-301/V-302/V-303); erros são exibidos ao usuário.
@Component({
  selector: "lt-review-item-detail",
  standalone: true,
  imports: [DatePipe, JsonPipe, FormsModule, AuditTrailComponent],
  template: `
    @if (item(); as it) {
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-gray-800">
            Revisão — {{ it.entityType }}
          </h3>
          <button
            type="button"
            class="text-xs text-gray-500 hover:text-gray-700"
            (click)="closed.emit()"
          >
            ← Voltar à fila
          </button>
        </div>

        @if (error()) {
          <div
            class="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2"
            data-testid="error"
          >
            {{ error() }}
          </div>
        }

        <div class="bg-white rounded-xl border border-gray-200 divide-y">
          @for (f of it.fields; track f.id) {
            <div class="px-4 py-3 space-y-2" data-testid="field-row">
              <div class="flex items-center gap-2">
                <span class="text-xs font-medium text-gray-700">{{
                  f.key
                }}</span>
                <span
                  class="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                  [class]="confidenceClass(f.confidence)"
                  [attr.data-testid]="'badge-' + f.key"
                >
                  {{ (f.confidence * 100).toFixed(0) }}%
                </span>
                @if (f.overridden) {
                  <span
                    class="text-[10px] text-blue-600"
                    title="Corrigido pelo revisor"
                    data-testid="overridden-mark"
                    >✎ corrigido</span
                  >
                }
                @if (f.needsReview && !f.inspected) {
                  <span class="text-[10px] text-red-600">precisa revisão</span>
                }
              </div>

              <div class="text-[11px] text-gray-500">
                IA: <span class="font-mono">{{ f.extractedValue }}</span>
                · final:
                <span class="font-mono" [attr.data-testid]="'final-' + f.key">{{
                  finalValue(f) | json
                }}</span>
              </div>

              <div class="flex items-center gap-2">
                <input
                  class="flex-1 text-xs border rounded px-2 py-1"
                  [class.border-red-400]="f.needsReview && !f.inspected"
                  [(ngModel)]="drafts[f.key]"
                  [placeholder]="'novo valor'"
                  [attr.data-testid]="'input-' + f.key"
                />
                <input
                  class="flex-1 text-xs border rounded px-2 py-1"
                  [(ngModel)]="justifications[f.key]"
                  placeholder="justificativa (opcional)"
                />
                <button
                  type="button"
                  class="text-xs px-2 py-1 rounded bg-gray-800 text-white disabled:opacity-40"
                  [disabled]="busy()"
                  (click)="doOverride(f)"
                  [attr.data-testid]="'save-' + f.key"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  class="text-xs px-2 py-1 rounded border disabled:opacity-40"
                  [disabled]="busy() || f.inspected"
                  (click)="doInspect(f)"
                  [attr.data-testid]="'inspect-' + f.key"
                >
                  {{ f.inspected ? "inspecionado" : "marcar inspecionado" }}
                </button>
              </div>
            </div>
          }
        </div>

        <div class="flex items-center gap-3">
          <button
            type="button"
            class="text-xs px-3 py-1.5 rounded bg-green-600 text-white disabled:opacity-40"
            [disabled]="!canApprove() || busy()"
            (click)="doApprove()"
            data-testid="approve"
          >
            Aprovar
          </button>
          <button
            type="button"
            class="text-xs px-3 py-1.5 rounded bg-red-600 text-white disabled:opacity-40"
            [disabled]="busy()"
            (click)="showReject.set(true)"
            data-testid="open-reject"
          >
            Rejeitar
          </button>
          @if (!canApprove()) {
            <span class="text-[11px] text-gray-400"
              >Inspecione os campos destacados para habilitar a aprovação
              (RN-301).</span
            >
          }
        </div>

        @if (showReject()) {
          <div
            class="bg-white rounded-xl border border-red-200 p-4 space-y-2"
            data-testid="reject-modal"
          >
            <label class="text-xs font-medium text-gray-700"
              >Motivo da rejeição (obrigatório — V-303)</label
            >
            <textarea
              class="w-full text-xs border rounded px-2 py-1"
              rows="2"
              [(ngModel)]="rejectReason"
              data-testid="reject-reason"
            ></textarea>
            <div class="flex gap-2">
              <button
                type="button"
                class="text-xs px-3 py-1.5 rounded bg-red-600 text-white disabled:opacity-40"
                [disabled]="!rejectReason.trim() || busy()"
                (click)="doReject()"
                data-testid="confirm-reject"
              >
                Confirmar rejeição
              </button>
              <button
                type="button"
                class="text-xs px-3 py-1.5 rounded border"
                (click)="showReject.set(false)"
              >
                Cancelar
              </button>
            </div>
          </div>
        }

        <lt-audit-trail [fields]="it.fields" />

        <p class="text-[10px] text-gray-400">
          Aberto em {{ it.createdAt | date: "dd/MM/yy HH:mm" }}
        </p>
      </div>
    } @else {
      <p class="text-sm text-gray-500">Carregando item...</p>
    }
  `,
})
export class ReviewItemDetailComponent {
  private readonly service = inject(ReviewQueueService);

  readonly itemId = input.required<string>();
  readonly decided = output<void>();
  readonly closed = output<void>();

  readonly item = signal<ReviewItem | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly showReject = signal(false);

  drafts: Record<string, string> = {};
  justifications: Record<string, string> = {};
  rejectReason = "";

  // RN-301: só habilita aprovação quando todos os needsReview estão inspecionados.
  readonly canApprove = computed(() => {
    const it = this.item();
    if (!it) return false;
    return it.fields.every((f) => !f.needsReview || f.inspected);
  });

  constructor() {
    effect(() => {
      const id = this.itemId();
      if (id) void this.load(id);
    });
  }

  private async load(id: string): Promise<void> {
    try {
      this.item.set(await this.service.getItem(id));
    } catch {
      this.error.set("Não foi possível carregar o item.");
    }
  }

  confidenceClass(c: number): string {
    if (c >= 0.9) return "bg-green-100 text-green-700";
    if (c >= 0.6) return "bg-yellow-100 text-yellow-700";
    return "bg-red-100 text-red-700";
  }

  finalValue(f: ReviewField): unknown {
    return f.humanValue ?? f.parsedValue;
  }

  async doOverride(f: ReviewField): Promise<void> {
    const raw = this.drafts[f.key];
    if (raw === undefined || raw === "") return;
    await this.run(() =>
      this.service.override(
        this.itemId(),
        f.key,
        this.coerce(raw),
        this.justifications[f.key]?.trim() || undefined,
      ),
    );
  }

  async doInspect(f: ReviewField): Promise<void> {
    await this.run(() => this.service.inspect(this.itemId(), f.key));
  }

  async doApprove(): Promise<void> {
    const ok = await this.run(() => this.service.approve(this.itemId()));
    if (ok) this.decided.emit();
  }

  async doReject(): Promise<void> {
    if (!this.rejectReason.trim()) return;
    const ok = await this.run(() =>
      this.service.reject(this.itemId(), this.rejectReason.trim()),
    );
    if (ok) {
      this.showReject.set(false);
      this.decided.emit();
    }
  }

  // Executa uma ação, trata erro do backend e recarrega o item. Retorna true em sucesso.
  private async run(action: () => Promise<unknown>): Promise<boolean> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      await this.load(this.itemId());
      return true;
    } catch (e: unknown) {
      this.error.set(this.messageOf(e));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private messageOf(e: unknown): string {
    const err = e as { error?: { message?: string }; message?: string };
    return err?.error?.message ?? err?.message ?? "Operação recusada.";
  }

  // Converte o texto do input para número quando aplicável, senão mantém string.
  private coerce(raw: string): unknown {
    const n = Number(raw);
    return raw.trim() !== "" && !Number.isNaN(n) ? n : raw;
  }
}
