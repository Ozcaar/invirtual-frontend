import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { AuthService, checkoutAttempt } from './auth.service';

export const authGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const attempt = route.queryParamMap.get('attemptId');
  if (await auth.getSession()) return true;

  const login = router.createUrlTree(['/login']);
  if (attempt) {
    auth.takePendingPlan();
    checkoutAttempt(attempt);
    return login;
  }
  const plans = route.queryParamMap.getAll('plan');
  if (!plans.length) return login;

  auth.rememberPlan(plans);
  return new RedirectCommand(login, { replaceUrl: true, info: 'pricing' });
};
