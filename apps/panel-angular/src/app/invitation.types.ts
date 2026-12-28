export type PlanSelection = 'DEMO' | 'INVITATION_BASIC' | 'INVITATION_PREMIUM';

export interface PlanReadDTO {
  code: string;
  name: string;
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

export interface InvitationCreateDTO {
  name: string;
  invitationTypeId: number;
  slugUrl: string;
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
