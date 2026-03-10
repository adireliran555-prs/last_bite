import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  getPeriodBoundaries,
  getRemainingBudget,
  getTimeUntilReset,
  type BudgetConfig,
} from '@/lib/budget';

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('user_id');
  if (!userId) {
    return NextResponse.json({ error: 'Missing user_id' }, { status: 400 });
  }

  try {
    const supabase = createSupabaseAdminClient();

    const { data: config } = await supabase
      .from('budget_configs')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (!config) {
      return NextResponse.json({ error: 'No active budget config' }, { status: 404 });
    }

    const typedConfig = config as BudgetConfig;
    const now = new Date();
    const { start, end } = getPeriodBoundaries(typedConfig, now);

    const { data: usages } = await supabase
      .from('budget_usage')
      .select('*')
      .eq('config_id', config.id)
      .gte('period_start', start.toISOString())
      .order('reported_at', { ascending: false });

    const remaining = getRemainingBudget(typedConfig, usages || []);
    const timeLeft = getTimeUntilReset(typedConfig, now);
    const totalUsed = typedConfig.budget_amount - remaining;

    return NextResponse.json({
      config: {
        platform: config.platform,
        budget_amount: config.budget_amount,
        reset_period: config.reset_period,
      },
      status: {
        remaining,
        total_used: totalUsed,
        usage_percent: Math.round((totalUsed / typedConfig.budget_amount) * 100),
        period_start: start.toISOString(),
        period_end: end.toISOString(),
        resets_in: timeLeft,
      },
      recent_usage: (usages || []).slice(0, 10),
    });
  } catch (error) {
    console.error('Budget status error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
