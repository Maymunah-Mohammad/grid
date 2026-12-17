import type { Project } from '../types/project';

export interface AuthUser {
  email: string;
  name: string;
  picture: string;
}

export interface SessionStatus {
  authEnabled: boolean;
  googleClientId: string;
  user: AuthUser | null;
  cloudEnabled: boolean;
  aiReady: boolean;
}

export async function fetchSessionStatus(): Promise<SessionStatus> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) throw new Error('status error');
    return (await res.json()) as SessionStatus;
  } catch {
    return {
      authEnabled: false,
      googleClientId: '',
      user: null,
      cloudEnabled: false,
      aiReady: false,
    };
  }
}

export async function verifyGoogleCredential(credential: string): Promise<AuthUser> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ credential }),
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تسجيل الدخول بحساب Google.');
  }
  return data.user;
}

export async function logoutSession(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}

export async function fetchCloudProjects(): Promise<{
  projects: Project[];
  cloudEnabled: boolean;
}> {
  const res = await fetch('/api/projects', { credentials: 'include' });
  if (!res.ok) throw new Error('تعذر تحميل المشاريع.');
  return (await res.json()) as { projects: Project[]; cloudEnabled: boolean };
}

export async function saveCloudProject(project: Project): Promise<void> {
  await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(project),
  });
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
}

export async function importCloudProjects(projects: Project[]): Promise<number> {
  const res = await fetch('/api/projects/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ projects }),
  });
  if (!res.ok) throw new Error('تعذر استيراد المشاريع.');
  const data = (await res.json()) as { imported?: number };
  return data.imported ?? 0;
}
