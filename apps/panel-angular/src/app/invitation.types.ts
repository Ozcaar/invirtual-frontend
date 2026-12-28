export type PlanSelection = 'DEMO' | 'INVITATION_BASIC' | 'INVITATION_PREMIUM';

export interface PlanReadDTO {
  code: string;
  name: string;
  maxPeople: number;
  durationDays: number;
  description: string | null;
  features: string[];
}

export interface InvitationCreationContextReadDTO {
  availableEntitlement: {
    plan: { id: string; code: string | null; name: string | null } | null;
    capabilities: { maxPeople: number; durationDays: number };
  } | null;
  demo: {
    eligible: boolean;
    blockedReason: string | null;
    capabilities: { maxPeople: number; durationDays: number };
  };
}

export interface DraftCreateDTO {
  planCode: string;
  name?: string | null;
  invitationTypeId?: number | null;
  slugUrl?: string | null;
}

export interface DraftUpdateDTO extends DraftCreateDTO {
  id: string;
  version: number;
  templateId: string | null;
  schemaVersion: number;
  configuration: Record<string, unknown>;
}

export interface TemplateReadDTO {
  id: string;
  name: string;
  description: string | null;
  thumbnailUrl: string | null;
}

export interface DraftReadDTO {
  id: string;
  version: number;
  plan: { id: string; code: string; name: string; active: boolean };
  name: string | null;
  invitationTypeId: number | null;
  template: { id: string; name: string; active: boolean } | null;
  slugUrl: string | null;
  schemaVersion: number;
  configuration: Record<string, unknown>;
  entitlementPlanMatch: 'NO_ENTITLEMENT' | 'SAME_PLAN' | 'DIFFERENT_PLAN' | 'UNKNOWN_PLAN';
  updatedAt: string;
}

export interface DraftPublicationRequest {
  draftId: string;
  version: number;
  mode: 'DEMO' | 'ENTITLEMENT';
}

export interface DraftPublishReadDTO extends DraftPublicationRequest {
  invitationUuid: string;
  replayed: boolean;
}

export interface DraftCheckoutReadDTO {
  attemptId: string;
  draftId: string;
  version: number;
  checkoutUrl: string | null;
  paymentKind: 'MONETARY' | 'NO_COST_DISCOUNT' | null;
  status: 'CREATING' | 'OPEN' | 'PAID_PENDING' | 'EXPIRED' | 'CANCELLED' | 'FAILED' | 'FULFILLED' | 'RESOLVED';
  fulfillmentStatus: 'PENDING' | 'FULFILLED' | 'REQUIRES_REVIEW' | 'RESOLVED' | null;
  invitationUuid: string | null;
}

export interface InvitationTypeReadDTO {
  invitationTypeId: number;
  name: string;
}

export interface InvitationReadDTO {
  invitationUuid: string;
  name: string;
  invitationTypeId: number;
  maxPeople: number;
  slugUrl: string;
  creationDate: string;
  limitDate: string;
  isDemo: boolean;
  active: boolean;
}
