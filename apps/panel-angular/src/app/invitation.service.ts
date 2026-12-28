import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './auth.service';
import type {
  InvitationCreateDTO,
  InvitationCreationContextReadDTO,
  InvitationReadDTO,
  InvitationTypeReadDTO,
  PlanReadDTO,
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

  async createInvitation(invitation: InvitationCreateDTO): Promise<InvitationReadDTO> {
    const session = await this.auth.getSession();
    if (!session) throw new Error('Se requiere una sesión activa para crear un evento.');

    return firstValueFrom(
      this.http.post<InvitationReadDTO>(new URL('/invitation', environment.apiBase).toString(), invitation, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    );
  }
}
