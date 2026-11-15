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
