import { Component, computed, input } from "@angular/core";
import { DatePipe, JsonPipe } from "@angular/common";
import { ReviewField } from "../../core/services/review-queue.service";

interface TrailRow {
  id: string;
  fieldKey: string;
  userId: string;
  action: string;
  previousValue?: unknown;
  newValue?: unknown;
  justification?: string;
  timestamp: string;
}

// Trilha de auditoria do item (spec 35 §9 — AuditTrailPanel / RN-309). Agrega os
// AuditEntry de todos os campos e os exibe em ordem cronológica.
@Component({
  selector: "lt-audit-trail",
  standalone: true,
  imports: [DatePipe, JsonPipe],
  template: `
    <div class="space-y-2">
      <h4 class="text-xs font-semibold text-gray-700">Trilha de auditoria</h4>
      @if (rows().length === 0) {
        <p class="text-[11px] text-gray-400" data-testid="trail-empty">
          Nenhuma ação registrada ainda.
        </p>
      } @else {
        <ul class="space-y-1">
          @for (r of rows(); track r.id) {
            <li
              class="text-[11px] text-gray-600 border-l-2 border-gray-200 pl-2"
              data-testid="trail-row"
            >
              <span class="text-gray-400">{{
                r.timestamp | date: "dd/MM/yy HH:mm"
              }}</span>
              · <span class="font-medium">{{ r.action }}</span> ·
              {{ r.fieldKey }} · {{ r.userId }}
              @if (r.action === "OVERRIDE") {
                · <span class="font-mono">{{ r.previousValue | json }}</span> →
                <span class="font-mono">{{ r.newValue | json }}</span>
              }
              @if (r.justification) {
                · <em>{{ r.justification }}</em>
              }
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class AuditTrailComponent {
  readonly fields = input<ReviewField[]>([]);

  readonly rows = computed<TrailRow[]>(() =>
    this.fields()
      .flatMap((f) =>
        (f.auditEntries ?? []).map((e) => ({
          id: e.id,
          fieldKey: f.key,
          userId: e.userId,
          action: e.action,
          previousValue: e.previousValue,
          newValue: e.newValue,
          justification: e.justification,
          timestamp: e.timestamp,
        })),
      )
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
  );
}
