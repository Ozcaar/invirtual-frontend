import { HttpErrorResponse } from "@angular/common/http";
import { Component, OnInit, signal } from "@angular/core";
import { LucideCirclePlus } from "@lucide/angular";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { readPlanSelection } from "./auth.service";
import { InvitationService } from "./invitation.service";
import type { InvitationReadDTO, PlanSelection } from "./invitation.types";

@Component({
  selector: "app-home",
  standalone: true,
  imports: [LucideCirclePlus, RouterLink],
  templateUrl: "./home.component.html",
})
export class HomeComponent implements OnInit {
  protected readonly events = signal<InvitationReadDTO[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly eventCreated: boolean;
  protected readonly planMessage = signal("");
  protected readonly planCheckFailed = signal(false);
  private readonly selection: PlanSelection | "invalid" | null;

  constructor(
    private readonly invitationService: InvitationService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {
    this.eventCreated = router.getCurrentNavigation()?.extras.state?.['eventCreated'] === true;
    this.selection = readPlanSelection(route.snapshot.queryParamMap.getAll("plan"));
  }

  ngOnInit(): void {
    void this.loadEvents();
    if (this.selection) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { plan: null },
        queryParamsHandling: "merge",
        preserveFragment: true,
        replaceUrl: true,
      });
      void this.checkPlan();
    }
  }

  protected async checkPlan(): Promise<void> {
    const selection = this.selection;
    if (!selection) return;
    if (selection === "invalid") {
      this.planMessage.set("El enlace no identifica un plan válido. Vuelve a elegir uno en la página de planes.");
      return;
    }

    this.planCheckFailed.set(false);
    this.planMessage.set("Consultando tu selección…");
    try {
      const { demo, availableEntitlement } = await this.invitationService.getCreationContext();
      const acquired = availableEntitlement?.plan;
      if (selection === "DEMO") {
        const { maxPeople, durationDays } = demo.capabilities;
        const eligibility = demo.eligible
          ? `Puedes probar la demo para ${maxPeople} personas durante ${durationDays} días.`
          : demo.blockedReason === "ACTIVE_DEMO_EXISTS"
            ? "Ya tienes una demo activa. Podrás probar otra cuando termine su vigencia."
            : "La demo no está disponible para tu cuenta en este momento.";
        const entitlement = availableEntitlement
          ? " El formulario actual usará primero tu derecho de uso disponible si creas un evento."
          : "";
        this.planMessage.set(eligibility + entitlement);
        return;
      }

      const name = selection === "INVITATION_BASIC" ? "Básico" : "Premium";
      if (availableEntitlement && acquired?.code === selection) {
        const { maxPeople, durationDays } = availableEntitlement.capabilities;
        if (!acquired.id || !(maxPeople > 0 && durationDays > 0)) {
          this.planMessage.set("No se pudieron confirmar las condiciones de tu derecho disponible.");
          return;
        }
        this.planMessage.set(
          `Ya tienes un derecho disponible para ${acquired.name || name}. Incluye hasta ${maxPeople} personas durante ${durationDays} días.`,
        );
        return;
      }

      const plans = await this.invitationService.getActivePlans();
      const active = plans.find(plan => plan.code === selection);
      const preference = active
        ? `Elegiste ${active.name || name}.`
        : `El plan ${name} ya no está disponible para nuevas compras.`;
      if (availableEntitlement) {
        const conflict = acquired?.code
          ? `Tu derecho disponible corresponde a otro plan${acquired.name ? ` (${acquired.name})` : ""}.`
          : "No pudimos identificar el plan de tu derecho disponible.";
        this.planMessage.set(`${preference} ${conflict} Tu derecho se conserva.`);
      } else {
        this.planMessage.set(active ? `${preference} Para usarlo necesitarás adquirirlo.` : preference);
      }
    } catch {
      this.planMessage.set("No pudimos verificar tu selección. Comprueba tu conexión e inténtalo de nuevo.");
      this.planCheckFailed.set(true);
    }
  }

  protected async loadEvents(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      this.events.set(await this.invitationService.getInvitations());
    } catch (error: unknown) {
      this.events.set([]);
      this.errorMessage.set(this.getErrorMessage(error));
    } finally {
      this.isLoading.set(false);
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      return "Tu sesión no está disponible. Inicia sesión nuevamente.";
    }

    if (error instanceof HttpErrorResponse && error.status === 403) {
      return "No tienes permiso para consultar estos eventos.";
    }

    return "No fue posible cargar tus eventos. Comprueba tu conexión e inténtalo de nuevo.";
  }
}
