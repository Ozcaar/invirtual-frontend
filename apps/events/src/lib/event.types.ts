export type SectionId = 'countdown' | 'location';

export interface EventData {
  name: string;
  startsAt: string; // ISO 8601 with an explicit offset.
  timeZone: string;
  city: string;
  venue: {
    name: string;
    address: string;
  };
}

export interface EventConfiguration {
  schemaVersion: number;
  sections: Record<SectionId, boolean>;
}

export interface EventRenderData {
  template: {
    code: string;
    revision: number;
    schemaVersion: number;
  };
  event: EventData;
  configuration: EventConfiguration;
  availableSections: readonly SectionId[];
}

export interface WeddingInvitation extends EventRenderData {
  wedding: {
    couple: [string, string];
    introduction: string;
    portrait: { src: string; alt: string };
  };
  configuration: EventConfiguration & {
    appearance: { accent: 'burgundy' | 'olive' };
  };
}

// Only event kinds with an implemented template can be rendered.
export type RenderableEvent = WeddingInvitation;
