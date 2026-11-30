import api from './api';

export interface CheckInStats {
  currentStreak: number;
  longestStreak: number;
  totalCheckins: number;
  totalXp: number;
  lastCheckinDate: string | null;
}

export interface CheckInQuest {
  key: string;
  title: string;
  description: string;
  metric: 'longest_streak' | 'total_checkins' | 'weekly_checkins';
  target: number;
  rewardXp: number;
  periodType: 'all_time' | 'iso_week';
  periodKey: string;
  progress: number;
  claimed: boolean;
  canClaim: boolean;
}

export interface CheckInStatus {
  enabled: boolean;
  serverDateUtc: string;
  serverTimeUtc: string;
  weekKey: string;
  xpRewards: number[];
  nextRewardXp: number;
  stats: CheckInStats;
  todayClaim: {
    id: string;
    xpAwarded: number;
    streakDay: number;
    claimedAt: string;
  } | null;
  quests: CheckInQuest[];
}

export interface DailyClaimResult {
  status: 'success';
  xpAwarded: number;
  streakDay: number;
  riskFlags: string[];
  stats: CheckInStats;
}

export interface QuestClaimResult {
  status: 'success';
  xpAwarded: number;
  totalXp: number;
}

export interface CheckInSettings {
  enabled: boolean;
  xpRewards: number[];
  updatedAt: string;
  updatedBy: string | null;
}

export interface CheckInActivity {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  checkinDate: string;
  streakDay: number;
  xpAwarded: number;
  ipAddress: string | null;
  userAgent: string | null;
  deviceFingerprint: string | null;
  riskFlags: string[];
  claimedAt: string;
}

export interface AdminCheckInOverview {
  settings: CheckInSettings;
  summary: {
    totalCheckins: number;
    participants: number;
    dailyXp: number;
    totalXp: number;
    flaggedCheckins: number;
  };
  activity: CheckInActivity[];
  total: number;
  page: number;
  pageSize: number;
}

export const getCheckInStatus = async () => {
  const response = await api.get<CheckInStatus>('/api/check-in');
  return response.data;
};

export const claimDailyCheckIn = async (deviceFingerprint: string | null) => {
  const response = await api.post<DailyClaimResult>('/api/check-in/claim', { deviceFingerprint });
  return response.data;
};

export const claimCheckInQuest = async (questKey: string, periodKey: string) => {
  const response = await api.post<QuestClaimResult>(`/api/check-in/quests/${encodeURIComponent(questKey)}/claim`, { periodKey });
  return response.data;
};

export const getAdminCheckInOverview = async (params: { page: number; pageSize: number; riskOnly: boolean; search?: string }) => {
  const response = await api.get<AdminCheckInOverview>('/api/admin/check-in', { params });
  return response.data;
};

export const updateCheckInSettings = async (update: { enabled?: boolean; xpRewards?: number[] }) => {
  const response = await api.patch<{ success: boolean; settings: CheckInSettings }>('/api/admin/check-in/settings', update);
  return response.data.settings;
};

export const checkInErrorMessage = (error: unknown, fallback: string) => {
  const response = (error as { response?: { data?: { message?: string } } })?.response;
  const requestMessage = (error as { message?: string })?.message;
  return response?.data?.message || requestMessage || fallback;
};
