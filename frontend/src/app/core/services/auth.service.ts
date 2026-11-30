import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { ApiService } from './api.service';
import { User, LoginRequest, RegisterRequest, AuthResponse } from '../models';
import { tap, catchError, finalize } from 'rxjs';

export type DemoRole = 'student' | 'instructor' | 'admin';

export interface LoginConfigResponse {
  success: boolean;
  data: { demo: boolean };
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  // Expuesto como signal pública para consumo en Guards y Components (Solicitud Tech Lead)
  public userSignal = signal<User | null>(null);
  private tokenSignal = signal<string | null>(null);

  // Modo de vista: permite a instructores/admin alternar entre faceta creadora y estudiante
  public viewModeSignal = signal<'student' | 'instructor'>('student');

  // Computeds basados en el nombre del rol (RBAC Custom)
  user = computed(() => this.userSignal());
  isAuthenticated = computed(() => !!this.tokenSignal() && !!this.userSignal());
  isAdmin = computed(() => this.userSignal()?.role === 'admin');
  isInstructor = computed(() => this.userSignal()?.role === 'instructor' || this.userSignal()?.role === 'docente');
  isStudent = computed(() => this.userSignal()?.role === 'student');
  viewMode = computed(() => this.viewModeSignal());
  isViewingAsStudent = computed(() => this.viewModeSignal() === 'student');
  isViewingAsInstructor = computed(() => this.viewModeSignal() === 'instructor');

  constructor() {
    this.loadFromStorage();
    this.loadViewMode();
  }

  private loadViewMode(): void {
    const saved = localStorage.getItem('viewMode');
    if (saved === 'instructor' || saved === 'student') {
      this.viewModeSignal.set(saved);
    }
  }

  toggleViewMode(): void {
    const user = this.userSignal();
    if (!user || (user.role_id !== 1 && user.role_id !== 2)) return;

    const next = this.viewModeSignal() === 'student' ? 'instructor' : 'student';
    this.viewModeSignal.set(next);
    localStorage.setItem('viewMode', next);
  }

  private loadFromStorage(): void {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    if (token && user) {
      this.tokenSignal.set(token);
      this.userSignal.set(JSON.parse(user));
    }
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('auth/login', credentials).pipe(
      tap((response) => this.storeSession(response)),
    );
  }

  /** Public login settings: whether the backend runs as the portfolio demo. */
  loginConfig(): Observable<LoginConfigResponse> {
    return this.api.get<LoginConfigResponse>('auth/config');
  }

  /** Portfolio demo only: signs in as the seeded account of a role. */
  demoLogin(role: DemoRole): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('auth/demo', { role }).pipe(
      tap((response) => this.storeSession(response)),
    );
  }

  private storeSession(response: AuthResponse): void {
    if (response.success && response.data) {
      this.tokenSignal.set(response.data.token);
      this.userSignal.set(response.data.user);
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
  }

  register(data: RegisterRequest): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('auth/register', data).pipe(
      tap((response) => this.storeSession(response)),
    );
  }

  logout(): void {
    this.api.post('auth/logout', {}).pipe(
      catchError(() => of(null)),
      finalize(() => this.clearSession()),
    ).subscribe();
  }

  clearSession(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('viewMode');
    this.router.navigate(['/']);
  }

  /**
   * Establece el token de sesión y actualiza la señal reactiva.
   * Vital para que el interceptor añada el header Authorization.
   */
  setToken(token: string): void {
    this.tokenSignal.set(token);
    localStorage.setItem('token', token);
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  /**
   * Refresca los datos del usuario actual desde el servidor.
   * Vital para detectar cambios de rol (ej. tras aprobación) en tiempo real.
   */
  refreshUserSession(): void {
    this.api.get<any>('auth/me').subscribe({
      next: (response) => {
        if (response.success && response.data?.user) {
          const updatedUser = response.data.user;
          // Merge subscription data if available
          if (updatedUser.subscription) {
            updatedUser.subscription = {
              ...updatedUser.subscription,
              plan: { name: updatedUser.subscription.plan_name }
            };
          }
          this.userSignal.set(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
        }
      },
      error: (err) => {
        if (err.status === 401) this.clearSession();
      }
    });
  }
}
