import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideInfo } from '@lucide/angular';
import { attemptUuid, checkoutAttempt, readPlanSelection } from './auth.service';
import { DraftPublicationComponent } from './draft-publication.component';
import { InvitationService } from './invitation.service';
import { TemplateGalleryComponent } from './template-gallery.component';
import type {
  DraftCheckoutReadDTO, DraftReadDTO, InvitationCreationContextReadDTO,
  InvitationTypeReadDTO, PlanReadDTO, PlanSelection,
} from './invitation.types';

@Component({
  selector: 'app-create-event',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, LucideArrowLeft, LucideInfo, TemplateGalleryComponent, DraftPublicationComponent],
  templateUrl: './create-event.component.html',
})
export class CreateEventComponent implements OnInit {
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.minLength(3), Validators.maxLength(100)] }),
    invitationTypeId: new FormControl<number | null>(null),
    slugUrl: new FormControl('', { nonNullable: true, validators: [Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)] }),
  });
  protected readonly screen = signal<'loading' | 'error' | 'checkout' | 'review' | 'recover' | 'edit' | 'saved'>('loading');
  private attemptId: string | null = null;
  protected readonly draft = signal<DraftReadDTO | null>(null);
  protected readonly checkout = signal<DraftCheckoutReadDTO | null>(null);
  protected readonly context = signal<InvitationCreationContextReadDTO | null>(null);
  protected readonly plans = signal<PlanReadDTO[]>([]);
  protected readonly types = signal<InvitationTypeReadDTO[]>([]);
  protected readonly mode = signal<'DEMO' | 'PLAN' | null>(null);
  protected readonly planCode = signal('');
  protected readonly keepingConflict = signal(false);
  protected readonly removeTemplate = signal(false);
  protected readonly confirmingDiscard = signal(false);
  protected readonly galleryOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly reloadRequired = signal(false);
  protected readonly notice = signal('');
  protected readonly selection: PlanSelection | 'invalid' | null;
  private slugEdited = false;

  protected readonly acquired = computed(() => this.context()?.availableEntitlement ?? null);
  protected readonly acquiredCode = computed(() => {
    const right = this.acquired();
    if (!right?.plan?.id || !right.plan.code || right.plan.code === 'DEMO'
        || !(right.capabilities.maxPeople > 0 && right.capabilities.durationDays > 0)) return null;
    return right.plan.code;
  });

  protected readonly options = computed(() => {
    const options = this.plans().map(plan => ({ code: plan.code, name: plan.name, active: true }));
    if (this.mode() === 'DEMO') return options;
    const current = this.draft()?.plan;
    if (current && current.code !== 'DEMO' && !options.some(plan => plan.code === current.code)) options.push(current);
    const code = this.acquiredCode();
    if (code && !options.some(plan => plan.code === code)) {
      options.push({ code, name: this.acquired()?.plan?.name || code, active: false });
    }
    return options;
  });

  protected readonly selectedPlan = computed(() => this.options().find(plan => plan.code === this.planCode()));
  protected readonly match = computed<DraftReadDTO['entitlementPlanMatch']>(() => {
    const draft = this.draft();
    const right = this.acquired();
    if (draft && draft.plan.code === this.planCode()) {
      if (draft.entitlementPlanMatch === 'NO_ENTITLEMENT' && !right) return 'NO_ENTITLEMENT';
      if (draft.entitlementPlanMatch === 'SAME_PLAN' && right && draft.plan.id === right.plan?.id
          && right.capabilities.maxPeople > 0 && right.capabilities.durationDays > 0) return 'SAME_PLAN';
      if (draft.entitlementPlanMatch === 'DIFFERENT_PLAN' && this.acquiredCode()
          && draft.plan.id !== right?.plan?.id) return 'DIFFERENT_PLAN';
      return 'UNKNOWN_PLAN';
    }
    if (!right) return 'NO_ENTITLEMENT';
    if (!this.acquiredCode()) return 'UNKNOWN_PLAN';
    return this.acquiredCode() === this.planCode() ? 'SAME_PLAN' : 'DIFFERENT_PLAN';
  });

  protected readonly conflict = computed(() => this.mode() === 'PLAN' && !!this.selectedPlan()
    && (this.match() === 'DIFFERENT_PLAN' || this.match() === 'UNKNOWN_PLAN'));

  protected readonly capabilities = computed(() => {
    if (!this.mode()) return undefined;
    if (this.mode() === 'DEMO') return this.context()?.demo.capabilities;
    if (this.match() === 'SAME_PLAN') return this.acquired()?.capabilities;
    return this.plans().find(plan => plan.code === this.planCode());
  });

  constructor(
    private readonly invitations: InvitationService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {
    this.selection = readPlanSelection(route.snapshot.queryParamMap.getAll('plan'));
  }

  ngOnInit(): void {
    const returned = this.route.snapshot.queryParamMap.get('attemptId');
    this.attemptId = returned && attemptUuid.test(returned) ? returned : checkoutAttempt();
    if (returned) {
      void this.router.navigate(['/panel/eventos/nuevo'], { replaceUrl: true });
    } else if (this.selection) {
      void this.router.navigate([], {
        relativeTo: this.route, queryParams: { plan: null }, queryParamsHandling: 'merge', replaceUrl: true,
      });
    }
    void this.load();
  }

  protected async load(): Promise<void> {
    this.attemptId ??= checkoutAttempt();
    this.checkout.set(null);
    this.galleryOpen.set(false);
    this.screen.set('loading');
    this.error.set('');
    this.reloadRequired.set(false);
    this.confirmingDiscard.set(false);
    this.notice.set('');
    try {
      // Checkout can finish publication and delete the draft while refreshing its status.
      let checkout = await this.invitations.getCurrentCheckout();
      const returning = !!this.attemptId;
      if (this.attemptId && !checkout) {
        try {
          checkout = await this.invitations.getCheckout(this.attemptId);
        } catch (error) {
          if (!(error instanceof HttpErrorResponse && error.status === 404)) throw error;
          this.notice.set('No encontramos esa compra en tu cuenta. Consulta tus eventos antes de volver a intentarlo.');
          this.clearAttempt();
        }
      }
      if (checkout) {
        this.attemptId = checkout.attemptId;
        checkoutAttempt(checkout.attemptId);
        this.checkout.set(checkout);
        this.screen.set('checkout');
        return;
      }
      const draft = await this.invitations.getCurrentDraft();
      this.draft.set(draft);
      const [context, plans, types] = await Promise.all([
        this.invitations.getCreationContext(), this.invitations.getActivePlans(), this.invitations.getInvitationTypes(),
      ]);
      this.context.set(context);
      this.plans.set(plans.filter(plan => plan.code !== 'DEMO'));
      this.types.set(types);
      if (draft) {
        this.screen.set('recover');
      } else {
        this.busy.set(false);
        this.edit();
        if (returning && !this.notice()) this.notice.set('No encontramos el borrador. Consulta tus eventos antes de crear otro.');
      }
    } catch (error) {
      this.error.set(this.errorText(error, 'No pudimos consultar el borrador y sus condiciones. Inténtalo de nuevo.'));
      this.screen.set('error');
    }
  }

  private clearAttempt(): void {
    this.attemptId = null;
    checkoutAttempt(null);
  }

  protected async returnToDraft(): Promise<void> {
    this.clearAttempt();
    await this.load();
  }

  protected async review(saved: DraftReadDTO): Promise<void> {
    if (this.busy() || this.reloadRequired() || this.checkout()) return;
    this.busy.set(true);
    const mode = this.savedMode(saved);
    try {
      await this.load();
      const current = this.draft();
      if (this.screen() === 'checkout' || this.screen() === 'error') return;
      if (!current || saved.id !== current.id || saved.version !== current.version) {
        this.notice.set('El borrador cambió. Revisa el estado actual y tus eventos antes de publicar.');
        return;
      }
      this.mode.set(mode);
      this.planCode.set(current.plan.code);
      this.screen.set('review');
    } finally {
      this.busy.set(false);
    }
  }

  protected selectionName(): string {
    switch (this.selection) {
      case 'DEMO': return 'Demo';
      case 'INVITATION_BASIC': return 'Básico';
      case 'INVITATION_PREMIUM': return 'Premium';
      default: return '';
    }
  }

  protected canUseSelection(): boolean {
    const code = this.selection;
    if (!code || code === 'invalid') return false;
    if (code === 'DEMO') return this.plans().length > 0;
    return this.plans().some(plan => plan.code === code) || this.acquiredCode() === code;
  }

  protected edit(applySelection = false): void {
    if (this.busy() || this.reloadRequired() || this.checkout()) return;
    const draft = this.draft();
    this.form.reset({ name: draft?.name ?? '', invitationTypeId: draft?.invitationTypeId ?? null, slugUrl: draft?.slugUrl ?? '' });
    this.slugEdited = !!draft;
    this.error.set('');
    this.notice.set('');
    this.confirmingDiscard.set(false);
    this.removeTemplate.set(false);
    this.keepingConflict.set(false);
    if (draft) {
      this.mode.set(this.savedMode(draft));
      this.planCode.set(draft.plan.code);
    } else {
      this.mode.set('PLAN');
      this.planCode.set(this.acquiredCode() ?? '');
    }
    if ((!draft || applySelection) && this.selection) {
      if (this.canUseSelection()) {
        this.chooseMode(this.selection === 'DEMO' ? 'DEMO' : 'PLAN');
        if (this.selection !== 'DEMO') this.choosePlan(this.selection);
      } else {
        this.notice.set(this.selection === 'invalid'
          ? 'El enlace no identifica un plan válido. Elige una opción disponible.'
          : 'La opción que elegiste ya no está disponible. Revisa las alternativas antes de guardar.');
        this.mode.set(null);
        this.planCode.set('');
      }
    }
    this.screen.set('edit');
  }

  protected chooseMode(mode: 'DEMO' | 'PLAN'): void {
    if (this.mode() === mode && this.selectedPlan()) return;
    this.mode.set(mode);
    if (mode === 'DEMO') {
      const active = this.plans();
      const basic = active.find(plan => plan.code === 'INVITATION_BASIC');
      this.choosePlan(basic?.code ?? (active.length === 1 ? active[0].code : ''));
    } else {
      this.choosePlan(this.planCode() || this.acquiredCode() || '');
    }
  }

  protected choosePlan(code: string): void {
    this.planCode.set(code);
    this.keepingConflict.set(false);
    this.removeTemplate.set(false);
    this.notice.set('');
  }

  protected get hasUnavailableType(): boolean {
    const id = this.draft()?.invitationTypeId;
    return id != null && !this.types().some(type => type.invitationTypeId === id);
  }

  protected templateAffected(): boolean {
    const draft = this.draft();
    return !!draft?.template && (draft.plan.code !== this.planCode()
      || draft.invitationTypeId !== this.form.controls.invitationTypeId.value);
  }

  protected restoreTemplateSelection(): void {
    const draft = this.draft();
    if (!draft?.template) return;
    this.mode.set(this.savedMode(draft));
    this.choosePlan(draft.plan.code);
    this.form.controls.invitationTypeId.setValue(draft.invitationTypeId);
    this.error.set('');
  }

  protected onNameInput(): void {
    if (this.slugEdited) return;
    const slug = this.toSlug(this.form.controls.name.value).slice(0, 50).replace(/-+$/, '');
    this.form.controls.slugUrl.setValue(slug.length >= 3 ? slug : '');
  }

  protected onSlugInput(): void {
    this.slugEdited = true;
  }

  protected normalizeSlug(): void {
    this.form.controls.slugUrl.setValue(this.toSlug(this.form.controls.slugUrl.value));
  }

  protected trimName(): void {
    this.form.controls.name.setValue(this.form.controls.name.value.trim());
  }

  protected selectedTypeName(): string {
    const id = this.form.controls.invitationTypeId.value;
    return this.types().find(type => type.invitationTypeId === id)?.name ?? (id ? 'Tipo guardado' : 'Tipo por elegir');
  }

  protected fieldError(field: 'name' | 'slugUrl' | 'invitationTypeId'): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) return null;
    if (control.hasError('server')) return String(control.getError('server'));
    if (control.hasError('minlength')) return 'Escribe al menos 3 caracteres.';
    if (control.hasError('maxlength')) return field === 'name' ? 'Usa un máximo de 100 caracteres.' : 'Usa un máximo de 50 caracteres.';
    return 'Utiliza letras minúsculas, números y guiones entre palabras.';
  }

  protected async submit(): Promise<void> {
    if (this.busy() || this.screen() !== 'edit' || this.reloadRequired() || !this.mode() || !this.selectedPlan()
        || (this.conflict() && !this.keepingConflict())) return;
    this.trimName();
    this.normalizeSlug();
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const draft = this.draft();
    const { name, slugUrl, invitationTypeId } = this.form.getRawValue();
    const planCode = this.planCode();
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = draft
        ? await this.invitations.updateDraft({
            id: draft.id, version: draft.version, planCode, name: name || null,
            invitationTypeId, slugUrl: slugUrl || null,
            templateId: this.removeTemplate() && this.templateAffected() ? null : draft.template?.id ?? null,
            schemaVersion: draft.schemaVersion, configuration: draft.configuration,
          })
        : await this.invitations.createDraft({
            planCode, ...(name && { name }), ...(invitationTypeId !== null && { invitationTypeId }), ...(slugUrl && { slugUrl }),
          });
      this.rememberMode(saved, this.mode());
      this.draft.set(saved);
      this.screen.set('saved');
    } catch (error) {
      this.handleWriteError(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly publicationType = computed(() => {
    const typeId = this.draft()?.invitationTypeId;
    return this.types().find(type => type.invitationTypeId === typeId)?.name ?? null;
  });

  protected savedTypeName(draft: DraftReadDTO): string {
    if (draft.invitationTypeId === null) return 'Tipo por elegir';
    return this.types().find(type => type.invitationTypeId === draft.invitationTypeId)?.name ?? 'Tipo guardado';
  }

  protected openGallery(draft: DraftReadDTO): void {
    this.mode.set(this.savedMode(draft));
    if (this.screen() === 'review') this.screen.set('recover');
    this.error.set('');
    this.galleryOpen.set(true);
  }

  protected async saveTemplate(templateId: string): Promise<void> {
    const draft = this.draft();
    if (!draft || !this.galleryOpen() || this.busy() || this.reloadRequired() || this.checkout()
        || draft.template?.id === templateId) return;
    this.busy.set(true);
    try {
      const saved = await this.invitations.updateDraft({
        id: draft.id, version: draft.version, planCode: draft.plan.code,
        name: draft.name, invitationTypeId: draft.invitationTypeId, slugUrl: draft.slugUrl,
        templateId, schemaVersion: draft.schemaVersion, configuration: draft.configuration,
      });
      this.rememberMode(saved, this.mode());
      this.draft.set(saved);
      this.screen.set('saved');
    } catch (error) {
      this.handleWriteError(error);
    } finally {
      this.galleryOpen.set(false);
      this.busy.set(false);
    }
  }

  protected async discard(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.busy() || !this.confirmingDiscard() || this.reloadRequired() || this.checkout()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const checkout = await this.invitations.getCurrentCheckout();
      const current = await this.invitations.getCurrentDraft();
      if (checkout) {
        this.attemptId = checkout.attemptId;
        checkoutAttempt(checkout.attemptId);
        this.checkout.set(checkout);
        this.screen.set('checkout');
        return;
      }
      if (!current || current.id !== draft.id || current.version !== draft.version) {
        this.reloadRequired.set(true);
        this.error.set('El borrador cambió. Recupéralo de nuevo antes de descartarlo.');
        return;
      }
      await this.invitations.discardDraft(draft.id);
      this.rememberMode(draft, null);
      this.draft.set(null);
    } catch (error) {
      this.handleWriteError(error);
      return;
    } finally {
      this.busy.set(false);
    }
    await this.load();
    if (this.screen() === 'edit') this.notice.set('Descartaste el borrador. Puedes empezar uno nuevo.');
  }

  // The server stores a plan, not the intended publication mode. Tie the tab hint to the saved revision.
  private modeKey(draft: DraftReadDTO): string {
    return 'invirtual.draftMode.' + draft.id + '.' + draft.version;
  }

  protected savedMode(draft: DraftReadDTO): 'DEMO' | 'PLAN' | null {
    if (this.screen() === 'saved') return this.mode();
    try {
      const mode = sessionStorage.getItem(this.modeKey(draft));
      return mode === 'DEMO' || mode === 'PLAN' ? mode : null;
    } catch {
      return null;
    }
  }

  private rememberMode(draft: DraftReadDTO, mode: 'DEMO' | 'PLAN' | null): void {
    try {
      const previous = this.draft();
      if (previous) sessionStorage.removeItem(this.modeKey(previous));
      if (mode) sessionStorage.setItem(this.modeKey(draft), mode);
    } catch {
      // The draft is already persisted. Ask for the mode again when resuming without storage.
    }
  }

  private toSlug(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  private handleWriteError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 400) {
      const body = error.error as { error?: { message?: string; details?: { field: string; issue: string }[] } } | null;
      for (const detail of body?.error?.details ?? []) {
        if (detail.field === 'name' || detail.field === 'slugUrl' || detail.field === 'invitationTypeId') {
          const control = this.form.controls[detail.field];
          control.setErrors({ ...control.errors, server: detail.issue });
          control.markAsTouched();
        }
      }
      this.error.set(body?.error?.message ?? 'Revisa los datos del borrador antes de guardar.');
      return;
    }
    this.reloadRequired.set(true);
    const changed = error instanceof HttpErrorResponse && (error.status === 409 || error.status === 404);
    this.error.set(this.errorText(error, changed
      ? 'El borrador o las opciones disponibles cambiaron. Recupera el estado actual antes de continuar.'
      : 'No pudimos confirmar la operación. Recupera el estado actual antes de intentarlo de nuevo.'));
  }

  private errorText(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Tu sesión no está disponible. Vuelve a iniciar sesión.';
      if (error.status === 403) return 'No tienes permiso para gestionar este borrador.';
    }
    return fallback;
  }
}
