import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { environment } from '../environments/environment';
import { checkoutAttempt } from './auth.service';
import { InvitationService } from './invitation.service';
import type {
  DraftCheckoutReadDTO, DraftPublicationRequest, DraftReadDTO, InvitationCreationContextReadDTO,
} from './invitation.types';

@Component({
  selector: 'app-draft-publication',
  standalone: true,
  imports: [RouterLink, LucideArrowLeft],
  templateUrl: './draft-publication.component.html',
  host: { '(window:pageshow)': 'onPageShow($event)' },
})
export class DraftPublicationComponent implements OnInit {
  readonly draft = input.required<DraftReadDTO | null>();
  readonly checkout = input.required<DraftCheckoutReadDTO | null>();
  readonly context = input.required<InvitationCreationContextReadDTO | null>();
  readonly initialMode = input.required<'DEMO' | 'PLAN' | null>();
  readonly match = input.required<DraftReadDTO['entitlementPlanMatch']>();
  readonly limits = input.required<InvitationCreationContextReadDTO['demo']['capabilities'] | undefined>();
  readonly typeName = input.required<string | null>();
  readonly modeChange = output<'DEMO' | 'PLAN'>();
  readonly reload = output<void>();
  readonly resumeDraft = output<void>();
  readonly back = output<void>();
  readonly edit = output<void>();
  readonly gallery = output<DraftReadDTO>();

  protected readonly testCheckout = !environment.production;
  protected readonly attempt = signal<DraftCheckoutReadDTO | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly needsRefresh = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly published = signal('');
  protected readonly listError = signal(false);
  protected readonly promo = signal('');
  protected readonly retry = signal<DraftPublicationRequest | null>(null);

  protected readonly requirements = computed(() => {
    const draft = this.draft();
    if (!draft) return [];
    const issues: string[] = [];
    const name = draft.name?.trim() ?? '';
    if (name.length < 3 || name.length > 100) issues.push('Escribe un nombre de entre 3 y 100 caracteres.');
    if (!draft.invitationTypeId || !this.typeName()) issues.push('Elige un tipo de evento activo.');
    const slug = draft.slugUrl ?? '';
    if (slug.length < 3 || slug.length > 50 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      issues.push('Revisa el identificador del enlace del evento.');
    }
    if (!draft.template) issues.push('Elige una plantilla compatible.');
    if (draft.schemaVersion !== 1 || !draft.configuration || Array.isArray(draft.configuration)
        || typeof draft.configuration !== 'object' || Object.keys(draft.configuration).length) {
      issues.push('Esta versión solo admite la configuración v1 vacía. Conservaremos tus personalizaciones en el borrador.');
    }
    return issues;
  });

  protected readonly purchase = computed(() => this.initialMode() === 'PLAN' && this.match() === 'NO_ENTITLEMENT');
  protected readonly restriction = computed(() => {
    const draft = this.draft();
    const context = this.context();
    if (!draft || !context || !this.initialMode()) return 'Elige cómo quieres publicar.';
    if (this.initialMode() === 'DEMO') {
      if (!draft.plan.active) return 'Elige un plan base activo para publicar una demo.';
      if (!context.demo.eligible) return context.demo.blockedReason === 'ACTIVE_DEMO_EXISTS'
        ? 'Ya tienes una demo vigente.' : 'Tu cuenta aún no puede publicar una demo.';
    } else {
      if (this.match() === 'DIFFERENT_PLAN') return 'Tu derecho corresponde a otro plan. Vuelve a editar el borrador para elegir ese plan.';
      if (this.match() === 'UNKNOWN_PLAN') return 'No pudimos verificar tu derecho. Revisa el plan o solicita ayuda antes de comprar.';
      if (this.purchase() && !draft.plan.active) return 'Este plan ya no admite compras. Elige un plan activo.';
      if (this.purchase() && environment.production) return 'Las compras todavía no están disponibles en producción.';
    }
    const limits = this.limits();
    if (!limits || limits.maxPeople <= 0 || limits.durationDays <= 0) return 'Actualiza las condiciones para verificar el cupo y la vigencia.';
    return '';
  });

  constructor(
    private readonly invitations: InvitationService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    const checkout = this.checkout();
    if (checkout) void this.showAttempt(checkout);
  }

  protected onPageShow(event: PageTransitionEvent): void {
    // A browser history restore can resurrect the pre-Stripe page with a stale checkout URL.
    if (event.persisted && !this.published()) this.reload.emit();
  }

  protected async refresh(): Promise<void> {
    const attempt = this.attempt();
    if (!attempt || this.busy()) return;
    this.busy.set(true);
    this.cancelling.set(false);
    try {
      await this.showAttempt(await this.invitations.getCheckout(attempt.attemptId));
    } catch (error) {
      this.report(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected choose(mode: 'DEMO' | 'PLAN'): void {
    this.error.set('');
    this.modeChange.emit(mode);
  }

  protected async submit(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.busy() || this.needsRefresh() || this.attempt() || this.published()
        || this.requirements().length || this.restriction()) return;
    if (this.purchase()) {
      await this.start(draft.id, draft.version, this.promo().trim());
    } else {
      await this.publish({ draftId: draft.id, version: draft.version,
        mode: this.initialMode() === 'DEMO' ? 'DEMO' : 'ENTITLEMENT' });
    }
  }

  protected async publish(request: DraftPublicationRequest): Promise<void> {
    if (this.busy() || this.published() || this.attempt()) return;
    this.busy.set(true);
    this.error.set('');
    this.retry.set(null);
    try {
      const result = await this.invitations.publishDraft(request);
      if (!result.invitationUuid || result.draftId !== request.draftId || result.version !== request.version
          || result.mode !== request.mode) throw new Error();
      await this.confirmPublication(result.invitationUuid);
    } catch (error) {
      this.report(error);
      if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) {
        await this.reconcilePublication(request);
      }
    } finally {
      this.busy.set(false);
    }
  }

  private async reconcilePublication(request: DraftPublicationRequest): Promise<void> {
    try {
      const current = await this.invitations.getCurrentCheckout();
      if (current) {
        await this.showAttempt(current);
        return;
      }
      const draft = await this.invitations.getCurrentDraft();
      if (!draft || draft.id !== request.draftId) {
        // Publication removes the draft. Replay only the exact, explicitly confirmed request.
        this.retry.set(request);
        this.error.set('El borrador ya no está disponible. Puedes recuperar el resultado con la misma versión y modalidad.');
      }
    } catch {
      this.error.set('No pudimos verificar el resultado. Recupera el estado antes de continuar.');
    }
  }

  protected async recover(attempt: DraftCheckoutReadDTO): Promise<void> {
    if (!this.testCheckout) return;
    if (this.busy() || attempt.status !== 'CREATING' || !this.actionable()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      // Reuse only a still-pending reservation. The server restores its original Stripe parameters.
      const current = await this.invitations.getCurrentCheckout();
      if (!current || current.attemptId !== attempt.attemptId || current.status !== 'CREATING') {
        await this.showAttempt(current ?? await this.invitations.getCheckout(attempt.attemptId));
        return;
      }
      if (this.destroyRef.destroyed) return;
      await this.start(current.draftId, current.version, undefined, current.attemptId);
    } catch (error) {
      this.report(error);
    } finally {
      this.busy.set(false);
    }
  }

  private async start(id: string, version: number, promoCode?: string, recoveringId?: string): Promise<void> {
    if (!this.testCheckout) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const attempt = await this.invitations.startCheckout(id, version, promoCode);
      await this.showAttempt(attempt);
      if (!this.destroyRef.destroyed && attempt.status === 'OPEN' && attempt.draftId === id && attempt.version === version
          && (!recoveringId || attempt.attemptId === recoveringId)) this.continuePayment();
    } catch (error) {
      this.report(error);
      // A failed response may still have left a reservation. Observe it without resubmitting.
      if (!recoveringId) {
        try {
          const current = await this.invitations.getCurrentCheckout();
          if (current) await this.showAttempt(current);
        } catch {
          this.error.set('No pudimos verificar si se inició la compra. Recupera el estado antes de continuar.');
        }
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected continuePayment(): void {
    if (!this.testCheckout) return;
    const attempt = this.attempt();
    if (!attempt?.checkoutUrl || attempt.status !== 'OPEN' || !this.actionable()) return;
    if (checkoutAttempt(attempt.attemptId) !== attempt.attemptId) {
      this.error.set('Activa el almacenamiento de la pestaña para poder recuperar tu compra al volver de Stripe.');
      return;
    }
    if (!/^https:\/\//i.test(attempt.checkoutUrl)) {
      this.error.set('El enlace de pago no está disponible. Actualiza el estado.');
      return;
    }
    this.busy.set(true);
    try {
      window.location.assign(attempt.checkoutUrl);
    } catch {
      this.busy.set(false);
      this.error.set('No pudimos abrir Stripe. Actualiza el estado de esta sesión.');
    }
  }

  protected async cancel(attempt: DraftCheckoutReadDTO): Promise<void> {
    if (!this.testCheckout) return;
    if (!this.cancelling() || this.busy() || !this.actionable()) return;
    this.busy.set(true);
    this.cancelling.set(false);
    this.error.set('');
    try {
      await this.showAttempt(await this.invitations.cancelCheckout(attempt.attemptId));
    } catch (error) {
      this.report(error);
    } finally {
      this.busy.set(false);
    }
  }

  private async showAttempt(attempt: DraftCheckoutReadDTO): Promise<void> {
    if (this.destroyRef.destroyed) return;
    this.attempt.set(attempt);
    this.needsRefresh.set(false);
    this.error.set('');
    checkoutAttempt(attempt.attemptId);
    if (attempt.status === 'FULFILLED' && attempt.fulfillmentStatus === 'FULFILLED' && attempt.invitationUuid) {
      await this.confirmPublication(attempt.invitationUuid);
    }
  }

  protected readonly actionable = computed(() => {
    const attempt = this.attempt();
    return !!attempt && !this.needsRefresh() && attempt.fulfillmentStatus === null
      && (attempt.status === 'OPEN' || attempt.status === 'CREATING');
  });

  protected readonly finished = computed(() => {
    const attempt = this.attempt();
    if (!attempt || this.needsRefresh()) return false;
    return (attempt.status === 'RESOLVED' && (!attempt.fulfillmentStatus || attempt.fulfillmentStatus === 'RESOLVED'))
      || (!attempt.fulfillmentStatus && ['CANCELLED', 'EXPIRED', 'FAILED'].includes(attempt.status));
  });

  protected readonly statusText = computed(() => {
    const attempt = this.attempt();
    if (!attempt) return '';
    if (attempt.fulfillmentStatus === 'REQUIRES_REVIEW') return 'La compra requiere revisión. Contacta con soporte antes de hacer cambios.';
    if (attempt.fulfillmentStatus === 'FULFILLED') return 'Estamos verificando la publicación y el identificador del evento.';
    if (attempt.fulfillmentStatus === 'PENDING') return 'La entrega está pendiente. Actualiza el estado en unos momentos.';
    if (attempt.fulfillmentStatus === 'RESOLVED') return 'La revisión administrativa terminó. Consulta tus eventos para conocer el resultado.';
    switch (attempt.status) {
      case 'CREATING': return 'Se está creando la sesión. Puedes recuperar el mismo intento con sus condiciones originales.';
      case 'OPEN': return 'La sesión sigue abierta. Puedes continuar en Stripe o solicitar la cancelación.';
      case 'PAID_PENDING': return 'Compra confirmada. Esperamos la entrega del evento.';
      case 'CANCELLED': return 'La sesión se canceló. Puedes recuperar el estado de tu borrador.';
      case 'EXPIRED': return 'La sesión venció. Puedes recuperar el estado de tu borrador.';
      case 'FAILED': return 'No se pudo crear la sesión. Revisa el borrador antes de volver a intentarlo.';
      case 'RESOLVED': return 'El intento se resolvió administrativamente. Revisa tus eventos y el estado actual del borrador.';
      case 'FULFILLED': return 'Falta confirmar el identificador del evento. Actualiza el estado antes de continuar.';
    }
  });

  private async confirmPublication(uuid: string): Promise<void> {
    if (this.destroyRef.destroyed) return;
    this.published.set(uuid);
    checkoutAttempt(null);
    await this.refreshList();
  }

  protected async refreshList(): Promise<void> {
    this.busy.set(true);
    try {
      const events = await this.invitations.getInvitations();
      this.listError.set(!events.some(event => event.invitationUuid === this.published()));
    } catch {
      this.listError.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  private report(error: unknown): void {
    const response = error instanceof HttpErrorResponse ? error : null;
    const details = response?.error?.error;
    const code = details?.errortype;
    this.needsRefresh.set(true);
    if (code === 'CHECKOUT_RECONCILIATION_REQUIRED') {
      this.error.set('El intento necesita conciliación. Contacta con soporte antes de continuar.');
    } else if (code === 'CHECKOUT_DISABLED' || code === 'PUBLICATION_DISABLED' || code === 'DRAFT_PUBLICATION_DISABLED') {
      this.error.set('La operación está pausada. Recupera el estado actual antes de volver a intentarlo.');
    } else if (response?.status === 401 || response?.status === 403) {
      this.error.set('Tu sesión no permite esta operación. Vuelve a iniciar sesión.');
    } else if (response && response.status >= 400 && response.status < 500) {
      this.error.set(details?.message || 'El borrador o tus condiciones cambiaron. Recupera el estado actual.');
    } else {
      this.error.set('No pudimos confirmar el resultado. Recupera el estado antes de volver a intentarlo.');
    }
  }
}
