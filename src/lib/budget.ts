import {
  startOfHour,
  endOfHour,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addHours,
  addDays,
  addWeeks,
  addMonths,
  setHours,
  setDay,
  setDate,
  differenceInMinutes,
  differenceInHours,
  format,
  isAfter,
  isBefore,
} from 'date-fns';

export interface BudgetConfig {
  id: string;
  user_id: string;
  platform: string;
  budget_amount: number;
  reset_period: 'hourly' | 'daily' | 'weekly' | 'monthly';
  reset_day_of_week: number | null;
  reset_day_of_month: number | null;
  reset_hour: number;
  reminder_frequency: string;
  reminder_hours_before: number[];
  auto_purchase_enabled: boolean;
  is_active: boolean;
}

export interface BudgetUsage {
  id: string;
  amount: number;
  description: string;
  reported_at: string;
}

export interface PeriodBoundaries {
  start: Date;
  end: Date;
}

export function getPeriodBoundaries(config: BudgetConfig, now?: Date): PeriodBoundaries {
  const current = now || new Date();

  switch (config.reset_period) {
    case 'hourly':
      return {
        start: startOfHour(current),
        end: endOfHour(current),
      };

    case 'daily': {
      const resetHour = config.reset_hour || 0;
      let periodStart = setHours(startOfDay(current), resetHour);
      if (isAfter(periodStart, current)) {
        periodStart = addDays(periodStart, -1);
      }
      const periodEnd = addDays(periodStart, 1);
      return { start: periodStart, end: periodEnd };
    }

    case 'weekly': {
      const resetDay = config.reset_day_of_week ?? 0;
      const resetHour = config.reset_hour || 0;
      let weekStart = setHours(
        startOfDay(setDay(startOfWeek(current, { weekStartsOn: 0 }), resetDay)),
        resetHour
      );
      if (isAfter(weekStart, current)) {
        weekStart = addWeeks(weekStart, -1);
      }
      const weekEnd = addWeeks(weekStart, 1);
      return { start: weekStart, end: weekEnd };
    }

    case 'monthly': {
      const resetDay = config.reset_day_of_month ?? 1;
      const resetHour = config.reset_hour || 0;
      const clampedDay = Math.min(resetDay, 28);
      let monthStart = setHours(startOfDay(setDate(current, clampedDay)), resetHour);
      if (isAfter(monthStart, current)) {
        monthStart = addMonths(monthStart, -1);
      }
      const monthEnd = addMonths(monthStart, 1);
      return { start: monthStart, end: monthEnd };
    }

    default:
      return { start: startOfDay(current), end: endOfDay(current) };
  }
}

export function getRemainingBudget(config: BudgetConfig, usages: BudgetUsage[]): number {
  const totalUsed = usages.reduce((sum, u) => sum + Number(u.amount), 0);
  return Math.max(0, config.budget_amount - totalUsed);
}

export function getTimeUntilReset(config: BudgetConfig, now?: Date): {
  minutes: number;
  hours: number;
  formatted: string;
} {
  const current = now || new Date();
  const { end } = getPeriodBoundaries(config, current);
  const minutes = differenceInMinutes(end, current);
  const hours = differenceInHours(end, current);

  let formatted: string;
  if (minutes < 60) {
    formatted = `${minutes} minutes`;
  } else if (hours < 24) {
    const remainingMins = minutes % 60;
    formatted = `${hours}h ${remainingMins}m`;
  } else {
    const days = Math.floor(hours / 24);
    const remainingHrs = hours % 24;
    formatted = `${days}d ${remainingHrs}h`;
  }

  return { minutes, hours, formatted };
}

export function formatBudgetStatus(
  config: BudgetConfig,
  remaining: number,
  usages: BudgetUsage[],
  now?: Date
): string {
  const current = now || new Date();
  const { end } = getPeriodBoundaries(config, current);
  const timeLeft = getTimeUntilReset(config, current);
  const totalUsed = config.budget_amount - remaining;
  const usagePercent = Math.round((totalUsed / config.budget_amount) * 100);

  const platformName =
    config.platform === 'cibus'
      ? 'Cibus'
      : config.platform === 'tenbis'
        ? '10bis'
        : config.platform;

  const progressBar = buildProgressBar(usagePercent);
  const urgencyEmoji = remaining > 0 && timeLeft.minutes < 60 ? '🔴' : remaining > 0 && timeLeft.minutes < 360 ? '🟡' : '🟢';

  let status = `💰 <b>${platformName} Budget Status</b>\n\n`;
  status += `${progressBar}\n`;
  status += `💵 Remaining: <b>₪${remaining.toFixed(0)}</b> / ₪${config.budget_amount.toFixed(0)}\n`;
  status += `📊 Used: ₪${totalUsed.toFixed(0)} (${usagePercent}%)\n`;
  status += `${urgencyEmoji} Resets in: <b>${timeLeft.formatted}</b>\n`;
  status += `📅 Reset: ${format(end, 'dd/MM HH:mm')}\n`;
  status += `🔄 Period: ${config.reset_period}`;

  return status;
}

function buildProgressBar(percent: number): string {
  const filled = Math.round(percent / 10);
  const empty = 10 - filled;
  return '▓'.repeat(filled) + '░'.repeat(empty) + ` ${percent}%`;
}

export function shouldSendReminder(
  config: BudgetConfig,
  remaining: number,
  now?: Date
): { shouldRemind: boolean; urgency: 'low' | 'medium' | 'high' | 'critical' } {
  if (remaining <= 0) return { shouldRemind: false, urgency: 'low' };

  const current = now || new Date();
  const timeLeft = getTimeUntilReset(config, current);

  for (const hoursBefore of config.reminder_hours_before) {
    const windowStart = hoursBefore * 60;
    const windowEnd = windowStart - 15;
    if (timeLeft.minutes <= windowStart && timeLeft.minutes > Math.max(0, windowEnd)) {
      let urgency: 'low' | 'medium' | 'high' | 'critical' = 'low';
      if (timeLeft.minutes <= 5) urgency = 'critical';
      else if (timeLeft.minutes <= 30) urgency = 'high';
      else if (timeLeft.minutes <= 120) urgency = 'medium';

      return { shouldRemind: true, urgency };
    }
  }

  if (timeLeft.minutes <= 5 && remaining > 0) {
    return { shouldRemind: true, urgency: 'critical' };
  }

  return { shouldRemind: false, urgency: 'low' };
}
