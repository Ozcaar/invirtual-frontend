import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, input, output, signal } from '@angular/core';
import { LucideArrowLeft, LucideCheck } from '@lucide/angular';
import { InvitationService } from './invitation.service';
import type { DraftReadDTO, TemplateReadDTO } from './invitation.types';

@Component({
  selector: 'app-template-gallery',
  standalone: true,
  imports: [LucideArrowLeft, LucideCheck],
  templateUrl: './template-gallery.component.html',
})
export class TemplateGalleryComponent implements OnInit {
  readonly draft = input.required<DraftReadDTO>();
  readonly demo = input.required<boolean>();
  readonly typeName = input.required<string>();
  readonly busy = input.required<boolean>();
  readonly back = output<void>();
  readonly save = output<string>();

  protected readonly templates = signal<TemplateReadDTO[]>([]);
  protected readonly selected = signal<TemplateReadDTO | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  constructor(private readonly invitations: InvitationService) {}

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    const draft = this.draft();
    this.loading.set(true);
    this.error.set('');
    try {
      const templates = await this.invitations.getTemplates(draft.plan.code, draft.invitationTypeId);
      this.templates.set(templates);
      this.selected.set(templates.find(template => template.id === draft.template?.id) ?? null);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.error.set('Tu sesión ya no está disponible. Vuelve a iniciar sesión.');
      } else if (error instanceof HttpErrorResponse && error.status === 403) {
        this.error.set('No tienes permiso para consultar las plantillas.');
      } else if (error instanceof HttpErrorResponse && [400, 404].includes(error.status)) {
        this.error.set('Revisa el plan y el tipo de evento en tu borrador antes de elegir una plantilla.');
      } else {
        this.error.set('No pudimos cargar las plantillas. Inténtalo de nuevo.');
      }
    } finally {
      this.loading.set(false);
    }
  }
}
