import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideInfo } from '@lucide/angular';
import { InvitationService } from './invitation.service';
import type { InvitationCreateDTO, InvitationTypeReadDTO } from './invitation.types';

@Component({
  selector: 'app-create-event',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideArrowLeft, LucideInfo],
  templateUrl: './create-event.component.html',
})
export class CreateEventComponent implements OnInit {
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(/\S/)] }),
    invitationTypeId: new FormControl<number | null>({ value: null, disabled: true }, Validators.required),
    slugUrl: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)] }),
  });
  protected readonly types = signal<InvitationTypeReadDTO[]>([]);
  protected readonly loadingTypes = signal(true);
  protected readonly catalogError = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly created = signal(false);
  private slugEdited = false;

  constructor(private readonly invitations: InvitationService, private readonly router: Router) {}

  ngOnInit(): void {
    void this.loadTypes();
  }

  protected async loadTypes(): Promise<void> {
    this.loadingTypes.set(true);
    this.catalogError.set(null);
    this.form.controls.invitationTypeId.disable();
    try {
      const types = await this.invitations.getInvitationTypes();
      this.types.set(types);
      if (!types.some(type => type.invitationTypeId === this.form.controls.invitationTypeId.value)) {
        this.form.controls.invitationTypeId.setValue(null);
      }
      if (types.length > 0) this.form.controls.invitationTypeId.enable();
    } catch (error: unknown) {
      this.types.set([]);
      this.catalogError.set(error instanceof HttpErrorResponse && error.status === 401
        ? 'Tu sesión no está disponible. Inicia sesión nuevamente.'
        : error instanceof HttpErrorResponse && error.status === 403
          ? 'No tienes permiso para consultar los tipos de evento.'
          : 'No pudimos cargar los tipos de evento. Inténtalo de nuevo.');
    } finally {
      this.loadingTypes.set(false);
    }
  }

  protected onNameInput(): void {
    if (!this.slugEdited) this.form.controls.slugUrl.setValue(this.toSlug(this.form.controls.name.value).slice(0, 50).replace(/-+$/, ''));
  }

  protected onSlugInput(): void {
    this.slugEdited = true;
  }

  protected normalizeSlug(): void {
    this.form.controls.slugUrl.setValue(this.toSlug(this.form.controls.slugUrl.value));
  }

  protected trimName(): void {
    this.form.controls.name.setValue(this.form.controls.name.value.trim());
    this.onNameInput();
  }

  protected selectedTypeName(): string {
    return this.types().find(type => type.invitationTypeId === this.form.controls.invitationTypeId.value)?.name ?? 'Tipo de evento';
  }

  protected fieldError(field: keyof InvitationCreateDTO): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) return null;
    if (control.hasError('server')) return String(control.getError('server'));
    if (control.hasError('required')) return 'Este campo es obligatorio.';
    if (control.hasError('minlength')) return 'Escribe al menos 3 caracteres.';
    if (control.hasError('maxlength')) return field === 'name' ? 'Usa un máximo de 100 caracteres.' : 'Usa un máximo de 50 caracteres.';
    return field === 'name' ? 'Escribe un nombre válido.' : 'Utiliza letras minúsculas, números y guiones entre palabras.';
  }

  protected async submit(): Promise<void> {
    if (this.isSubmitting() || this.created() || this.loadingTypes() || this.catalogError() || !this.types().length) return;
    this.trimName();
    this.normalizeSlug();
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { name, slugUrl, invitationTypeId } = this.form.getRawValue();
    if (invitationTypeId === null) return;
    this.isSubmitting.set(true);
    this.submitError.set(null);
    try {
      await this.invitations.createInvitation({ name, slugUrl, invitationTypeId });
      this.created.set(true);
    } catch (error: unknown) {
      this.handleSubmitError(error);
    } finally {
      this.isSubmitting.set(false);
    }
    if (this.created()) {
      try {
        await this.router.navigateByUrl('/panel', { state: { eventCreated: true } });
      } catch {
        // The success message offers a link back if navigation fails.
      }
    }
  }

  private toSlug(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  private handleSubmitError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.submitError.set('No pudimos crear el evento. Verifica que tu sesión siga activa.');
      return;
    }
    const body = error.error as { error?: { message?: string; details?: { field: string; issue: string }[] } } | null;
    if (error.status === 400) {
      for (const detail of body?.error?.details ?? []) {
        if (detail.field === 'name' || detail.field === 'slugUrl' || detail.field === 'invitationTypeId') {
          const control = this.form.controls[detail.field];
          control.setErrors({ ...control.errors, server: detail.issue });
          control.markAsTouched();
        }
      }
      this.submitError.set(body?.error?.message ?? 'Revisa los datos indicados. Si el tipo ya no está disponible, vuelve a cargar el catálogo.');
    } else if (error.status === 401) {
      this.submitError.set('Tu sesión no está disponible. Inicia sesión nuevamente.');
    } else if (error.status === 403) {
      this.submitError.set(body?.error?.message ?? 'No tienes derechos disponibles para crear otro evento.');
    } else if (error.status === 404) {
      this.submitError.set(body?.error?.message ?? 'El tipo seleccionado ya no existe. Vuelve a cargar el catálogo.');
    } else if (error.status === 409) {
      this.submitError.set(body?.error?.message ?? 'El nombre o el identificador del enlace ya está en uso.');
    } else {
      this.submitError.set('No pudimos confirmar la creación. Consulta tus eventos antes de volver a enviarlo para evitar duplicados.');
    }
  }
}
