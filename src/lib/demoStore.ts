import {
  buildInitialAuditEvents,
  buildInitialFollowUps,
  buildInitialInventory,
  buildInitialNotifications,
  buildInitialPatients,
  buildInitialVisits,
  INITIAL_ALERT_RULES,
} from './demoSeedData';
import type {
  AccessibilitySettings,
  AlertRule,
  AppNotification,
  AuditEvent,
  FollowUp,
  InventoryItem,
  Patient,
  VisitRecord,
} from '../types';

const STORAGE_KEY = 'bolasha_workspace_v2';

export interface BolashaWorkspaceState {
  patients: Patient[];
  visits: VisitRecord[];
  followUps: FollowUp[];
  alertRules: AlertRule[];
  inventory: InventoryItem[];
  notifications: AppNotification[];
  auditEvents: AuditEvent[];
  accessibility: AccessibilitySettings;
}

export function createInitialWorkspaceState(): BolashaWorkspaceState {
  return {
    patients: buildInitialPatients(),
    visits: buildInitialVisits(),
    followUps: buildInitialFollowUps(),
    alertRules: INITIAL_ALERT_RULES,
    inventory: buildInitialInventory(),
    notifications: buildInitialNotifications(),
    auditEvents: buildInitialAuditEvents(),
    accessibility: {
      largeText: false,
      highContrast: false,
      voiceReadback: true,
      dailyVisitTarget: 10,
    },
  };
}

export function loadWorkspaceState(): BolashaWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialWorkspaceState();
      saveWorkspaceState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<BolashaWorkspaceState>;
    const fallback = createInitialWorkspaceState();
    return {
      patients: Array.isArray(parsed.patients) && parsed.patients.length > 0 ? parsed.patients : fallback.patients,
      visits: Array.isArray(parsed.visits) && parsed.visits.length > 0 ? parsed.visits : fallback.visits,
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps : fallback.followUps,
      alertRules: Array.isArray(parsed.alertRules) && parsed.alertRules.length > 0 ? parsed.alertRules : fallback.alertRules,
      inventory: Array.isArray(parsed.inventory) && parsed.inventory.length > 0 ? parsed.inventory : fallback.inventory,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : fallback.auditEvents,
      accessibility: parsed.accessibility ?? fallback.accessibility,
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveWorkspaceState(state: BolashaWorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota warnings
  }
}

export function resetWorkspaceState(): BolashaWorkspaceState {
  const fresh = createInitialWorkspaceState();
  saveWorkspaceState(fresh);
  return fresh;
}
