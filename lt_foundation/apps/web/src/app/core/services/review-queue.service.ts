import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { firstValueFrom } from "rxjs";

export type ReviewStatus = "PENDING" | "IN_REVIEW" | "APPROVED" | "REJECTED";

export interface ReviewAuditEntry {
  id: string;
  userId: string;
  action: "OVERRIDE" | "INSPECT" | "APPROVE" | "REJECT" | string;
  previousValue?: unknown;
  newValue?: unknown;
  justification?: string;
  timestamp: string;
}

export interface ReviewField {
  id: string;
  key: string;
  extractedValue: string;
  parsedValue: unknown;
  humanValue: unknown;
  confidence: number;
  needsReview: boolean;
  inspected: boolean;
  overridden: boolean;
  auditEntries?: ReviewAuditEntry[];
}

export interface ReviewItem {
  id: string;
  entityType: string;
  status: ReviewStatus;
  createdAt: string;
  rejectionReason?: string;
  fields: ReviewField[];
}

@Injectable({ providedIn: "root" })
export class ReviewQueueService {
  private readonly http = inject(HttpClient);

  queue(workId: string): Promise<ReviewItem[]> {
    return firstValueFrom(
      this.http.get<ReviewItem[]>(`/api/v1/obras/${workId}/validacao`),
    );
  }

  count(workId: string): Promise<{ pending: number }> {
    return firstValueFrom(
      this.http.get<{ pending: number }>(
        `/api/v1/obras/${workId}/validacao/count`,
      ),
    );
  }

  getItem(id: string): Promise<ReviewItem> {
    return firstValueFrom(
      this.http.get<ReviewItem>(`/api/v1/review-items/${id}`),
    );
  }

  override(
    id: string,
    key: string,
    value: unknown,
    justification?: string,
  ): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(
        `/api/v1/review-items/${id}/fields/${encodeURIComponent(key)}/override`,
        { value, justification },
      ),
    );
  }

  inspect(id: string, key: string): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(
        `/api/v1/review-items/${id}/fields/${encodeURIComponent(key)}/inspect`,
        {},
      ),
    );
  }

  approve(id: string): Promise<ReviewItem> {
    return firstValueFrom(
      this.http.post<ReviewItem>(`/api/v1/review-items/${id}/approve`, {}),
    );
  }

  reject(id: string, reason: string): Promise<ReviewItem> {
    return firstValueFrom(
      this.http.post<ReviewItem>(`/api/v1/review-items/${id}/reject`, {
        reason,
      }),
    );
  }
}
