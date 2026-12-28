import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './auth.service';
import type {
  DraftCheckoutReadDTO,
  DraftCreateDTO,
  DraftPublicationRequest,
  DraftPublishReadDTO,
  DraftReadDTO,
  DraftUpdateDTO,
  InvitationCreationContextReadDTO,
  InvitationReadDTO,
  InvitationTypeReadDTO,
  PlanReadDTO,
  TemplateReadDTO,
} from './invitation.types';

@Injectable({ providedIn: 'root' })
export class InvitationService {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  async getInvitations(): Promise<InvitationReadDTO[]> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para consultar invitaciones.');

    return firstValueFrom(
      this.http.get<InvitationReadDTO[]>(new URL('/invitation/list', environment.apiBase).toString(), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    );
  }

  async getCreationContext(): Promise<InvitationCreationContextReadDTO> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para consultar los derechos disponibles.');

    return firstValueFrom(
      this.http.get<InvitationCreationContextReadDTO>(new URL('/invitation/creation-context', environment.apiBase).toString(), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    );
  }

  async getActivePlans(): Promise<PlanReadDTO[]> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para consultar los planes.');

    return firstValueFrom(
      this.http.get<PlanReadDTO[]>(new URL('/api/plan/list', environment.apiBase).toString(), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    );
  }

  async getInvitationTypes(): Promise<InvitationTypeReadDTO[]> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para consultar tipos de evento.');

    return firstValueFrom(
      this.http.get<InvitationTypeReadDTO[]>(new URL('/invitation/type/list', environment.apiBase).toString(), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    );
  }

  async getTemplates(planCode: string, invitationTypeId: number | null): Promise<TemplateReadDTO[]> {
    const headers = await this.draftHeaders();
    const params: Record<string, string | number> = { planCode };
    if (invitationTypeId !== null) params['invitationTypeId'] = invitationTypeId;
    return firstValueFrom(
      this.http.get<TemplateReadDTO[]>(new URL('/api/template/list', environment.apiBase).toString(), { headers, params }),
    );
  }

  async getCurrentDraft(): Promise<DraftReadDTO | null> {
    const headers = await this.draftHeaders();
    try {
      return await firstValueFrom(
        this.http.get<DraftReadDTO>(new URL('/api/draft/current', environment.apiBase).toString(), { headers }),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) return null;
      throw error;
    }
  }

  async publishDraft(request: DraftPublicationRequest): Promise<DraftPublishReadDTO> {
    const headers = await this.draftHeaders();
    return firstValueFrom(
      this.http.post<DraftPublishReadDTO>(new URL('/api/draft/publish', environment.apiBase).toString(), request, { headers }),
    );
  }

  async startCheckout(draftId: string, version: number, promoCode?: string): Promise<DraftCheckoutReadDTO> {
    const headers = await this.draftHeaders();
    const body = { draftId, version, ...(promoCode && { promoCode }) };
    return firstValueFrom(
      this.http.post<DraftCheckoutReadDTO>(new URL('/api/draft/checkout', environment.apiBase).toString(), body, { headers }),
    );
  }

  async getCheckout(attemptId: string): Promise<DraftCheckoutReadDTO> {
    const headers = await this.draftHeaders();
    const url = new URL('/api/draft/checkout/' + encodeURIComponent(attemptId), environment.apiBase);
    return firstValueFrom(this.http.get<DraftCheckoutReadDTO>(url.toString(), { headers }));
  }

  async cancelCheckout(attemptId: string): Promise<DraftCheckoutReadDTO> {
    const headers = await this.draftHeaders();
    const url = new URL('/api/draft/checkout/' + encodeURIComponent(attemptId) + '/cancel', environment.apiBase);
    return firstValueFrom(this.http.post<DraftCheckoutReadDTO>(url.toString(), {}, { headers }));
  }

  async getCurrentCheckout(): Promise<DraftCheckoutReadDTO | null> {
    const headers = await this.draftHeaders();
    return firstValueFrom(
      this.http.get<DraftCheckoutReadDTO | null>(new URL('/api/draft/checkout/current', environment.apiBase).toString(), { headers }),
    );
  }

  async createDraft(draft: DraftCreateDTO): Promise<DraftReadDTO> {
    const headers = await this.draftHeaders();
    return firstValueFrom(
      this.http.post<DraftReadDTO>(new URL('/api/draft', environment.apiBase).toString(), draft, { headers }),
    );
  }

  async updateDraft(draft: DraftUpdateDTO): Promise<DraftReadDTO> {
    const headers = await this.draftHeaders();
    return firstValueFrom(
      this.http.put<DraftReadDTO>(new URL('/api/draft/current', environment.apiBase).toString(), draft, { headers }),
    );
  }

  async discardDraft(draftId: string): Promise<void> {
    const headers = await this.draftHeaders();
    return firstValueFrom(
      this.http.delete<void>(new URL('/api/draft/current', environment.apiBase).toString(), { headers, params: { draftId } }),
    );
  }

  private async draftHeaders(): Promise<{ Authorization: string }> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para consultar el borrador.');
    return { Authorization: `Bearer ${session.access_token}` };
  }
}
