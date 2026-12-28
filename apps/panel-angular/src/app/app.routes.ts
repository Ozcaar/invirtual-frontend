import { inject } from '@angular/core';
import { RedirectFunction, Router, Routes } from '@angular/router';
import { AuthCallbackComponent } from './auth-callback.component';
import { authGuard } from './auth.guard';
import { HomeComponent } from './home.component';
import { CreateEventComponent } from './create-event.component';
import { LoginComponent } from './login.component';
import { PanelLayoutComponent } from './panel-layout.component';

const checkoutReturn: RedirectFunction = ({ queryParams }) => inject(Router).createUrlTree(
  ['/panel/eventos/nuevo'], { queryParams: { attemptId: queryParams['attemptId'] } },
);

export const routes: Routes = [
  { path: 'billing/success', redirectTo: checkoutReturn },
  { path: 'billing/cancel', redirectTo: checkoutReturn },
  { path: 'login', component: LoginComponent },
  { path: 'auth/callback', component: AuthCallbackComponent },
  {
    path: 'panel',
    component: PanelLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', component: HomeComponent },
      { path: 'eventos/nuevo', component: CreateEventComponent },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'panel' },
  { path: '**', redirectTo: 'panel' },
];
