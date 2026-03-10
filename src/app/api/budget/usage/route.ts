import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPeriodBoundaries, type BudgetConfig } from '@/lib/budget';

export async function GET(request: NextRequest) {
  const configId = request.nextUrl.searchParams.get('config_id');
  const limit = parseInt(request.nextUrl.searchParams.get('limit') || '20');

  if (!configId) {
    return NextResponse.json({ error: 'Missing config_id' }, { status: 400 });
  }

  try {
    const supabase = createSupabaseAdminClient();

    const { data: usages, error } = await supabase
      .from('budget_usage')
      .select('*')
      .eq('config_id', configId)
      .order('reported_at', { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ usages: usages || [] });
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user_id, config_id, amount, description } = await request.json();

    if (!user_id || !config_id || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields: user_id, config_id, amount' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdminClient();

    const { data: config } = await supabase
      .from('budget_configs')
      .select('*')
      .eq('id', config_id)
      .single();

    if (!config) {
      return NextResponse.json({ error: 'Config not found' }, { status: 404 });
    }

    const { start } = getPeriodBoundaries(config as BudgetConfig);

    const { data: usage, error } = await supabase
      .from('budget_usage')
      .insert({
        user_id,
        config_id,
        amount,
        description: description || 'Food purchase',
        period_start: start.toISOString(),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ usage });
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
