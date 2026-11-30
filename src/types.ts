export type LanguageCode = 'en' | 'hi' | 'mr' | 'or';

export type UserRole = 'asha' | 'supervisor';

export type VisitType = 'ANC' | 'PNC' | 'Immunization' | 'Newborn' | 'General';

export type RiskLevel = 'routine' | 'attention' | 'urgent';

export type ReviewStatus = 'none' | 'pending_review' | 'reviewed' | 'escalated';

export type SyncStatus = 'synced' | 'waiting_to_sync' | 'saved_locally' | 'sync_failed';

export type WorkerTab = 'home' | 'patients' | 'voice' | 'followups' | 'profile';

export type SupervisorTab = 'overview' | 'alerts' | 'workers' | 'rules';

export interface UserAccount {
  id: string;
  name: string;
  role: UserRole;
  assignedArea: string;
  preferredLanguage: LanguageCode;
}

export interface Patient {
  id: string;
  demoCode: string;
  workerId: string;
  workerName: string;
  fullName: string;
  age: number;
  village: string;
  phone: string;
  category: 'pregnant' | 'postnatal' | 'infant' | 'general';
  pregnancyStatus: string;
  pregnancyStage: string;
  lastBpSystolic: number;
  lastBpDiastolic: number;
  lastWeightKg: number;
  lastVisitSummary: string;
  lastVisitDate: string;
  nextFollowUpDate: string;
  attentionStatus: RiskLevel;
  consentObtained: boolean;
}

export interface VisitRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientDemoCode: string;
  workerId: string;
  workerName: string;
  village: string;
  language: LanguageCode;
  visitType: VisitType;
  transcript: string;
  structuredSummary: string;
  pregnancyStage: string;
  bpSystolic: number;
  bpDiastolic: number;
  weightKg: number;
  symptoms: string[];
  medicines: string[];
  nutritionNotes: string;
  immunizationNotes: string;
  observations: string;
  followUpRequired: boolean;
  followUpDate: string;
  followUpReason: string;
  riskLevel: RiskLevel;
  riskFlags: string[];
  reviewStatus: ReviewStatus;
  reviewedBy: string;
  reviewNotes: string;
  reviewedAt: string;
  consentConfirmed: boolean;
  workerConfirmed: boolean;
  syncStatus: SyncStatus;
  capturedOffline: boolean;
  visitDate: string;
  createdAtIso: string;
}

export interface FollowUp {
  id: string;
  patientId: string;
  patientName: string;
  visitId: string;
  workerId: string;
  workerName: string;
  village: string;
  reason: string;
  dueDate: string;
  priority: 'routine' | 'priority' | 'urgent';
  status: 'pending' | 'completed';
  completedAt: string;
}

export interface AlertRule {
  id: string;
  code: string;
  title: string;
  description: string;
  severity: 'attention' | 'urgent';
  enabled: boolean;
  bpSystolicThreshold: number;
  bpDiastolicThreshold: number;
  updatedBy: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  availableQty: number;
  minStockLevel: number;
  lastUpdatedIso: string;
  history: { date: string; delta: number; note: string }[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: 'followup' | 'alert' | 'sync' | 'inventory';
  createdAtIso: string;
  read: boolean;
}

export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestampIso: string;
}

export interface UncertainField {
  field: string;
  reason: string;
  questionInWorkerLanguage: string;
}

export interface MissingField {
  field: string;
  questionInWorkerLanguage: string;
}

export interface ExtractedVisitDraft {
  matchedPatientId: string;
  patientName: string;
  patientAge: number;
  village: string;
  visitType: VisitType;
  pregnancyStage: string;
  bpSystolic: number;
  bpDiastolic: number;
  weightKg: number;
  symptoms: string[];
  medicines: string[];
  nutritionNotes: string;
  immunizationNotes: string;
  observations: string;
  followUpRequired: boolean;
  followUpDays: number;
  followUpReason: string;
  structuredSummary: string;
  patientConsentMentioned: boolean;
  uncertainFields: UncertainField[];
  missingFields: MissingField[];
}

export interface OfflineQueueItem {
  localId: string;
  queuedAt: string;
  patientPayload: Patient & { isNew: boolean };
  visitPayload: VisitRecord;
  followUpPayload?: FollowUp;
}

export interface AccessibilitySettings {
  largeText: boolean;
  highContrast: boolean;
  voiceReadback: boolean;
  dailyVisitTarget: number;
}
