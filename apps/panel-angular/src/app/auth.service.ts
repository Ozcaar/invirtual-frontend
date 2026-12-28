import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import type { PlanSelection } from './invitation.types';

const pendingPlanKey = 'invirtual.pendingPlan';
const planLifetime = 30 * 60 * 1000;

const checkoutKey = 'invirtual.checkoutAttempt';

// This is only a lookup key. Ownership and delivery always come from the authenticated API.
export const attemptUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function checkoutAttempt(value?: string | null): string | null {
  try {
    if (value === null) sessionStorage.removeItem(checkoutKey);
    if (value && attemptUuid.test(value)) sessionStorage.setItem(checkoutKey, value);
    const stored = sessionStorage.getItem(checkoutKey);
    return stored && attemptUuid.test(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function readPlanSelection(values: readonly string[]): PlanSelection | 'invalid' | null {
  if (values.length === 0) return null;
  const [code] = values;
  if (values.length === 1 && (code === 'DEMO' || code === 'INVITATION_BASIC' || code === 'INVITATION_PREMIUM')) {
    return code;
  }
  return 'invalid';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(private readonly http: HttpClient) {}

  readonly isConfigured = Boolean(environment.supabaseUrl && environment.supabaseAnonKey);

  private readonly client: SupabaseClient | null = this.isConfigured
    ? createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
        auth: { flowType: 'pkce' },
      })
    : null;

  rememberPlan(values: string[]): void {
    const plan = readPlanSelection(values);
    try {
      sessionStorage.removeItem(pendingPlanKey);
      sessionStorage.setItem(pendingPlanKey, JSON.stringify({ plan, expiresAt: Date.now() + planLifetime }));
    } catch {
      // A browser that blocks storage can still continue to the normal login.
    }
  }

  takePendingPlan(): PlanSelection | 'invalid' | null {
    try {
      const saved = sessionStorage.getItem(pendingPlanKey);
      sessionStorage.removeItem(pendingPlanKey);
      if (!saved) return null;
      const { plan, expiresAt }: { plan: unknown; expiresAt: unknown } = JSON.parse(saved);
      const now = Date.now();
      if (typeof plan !== 'string' || typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)
          || expiresAt <= now || expiresAt > now + planLifetime) {
        return null;
      }
      return readPlanSelection([plan]);
    } catch {
      return null;
    }
  }

  async signInWithGoogle(): Promise<void> {
    if (!this.client) throw new Error('Supabase no está configurado.');

    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });

    if (error) throw error;
  }

  async getSession(): Promise<Session | null> {
    if (!this.client) return null;

    const { data, error } = await this.client.auth.getSession();
    return error ? null : data.session;
  }

  async provisionUser(accessToken: string): Promise<void> {
    await firstValueFrom(
      this.http.get<void>(new URL('/user/me', environment.apiBase).toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    );
  }
}
