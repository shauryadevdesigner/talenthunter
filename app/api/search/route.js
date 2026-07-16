import { NextResponse } from 'next/server';
import { DiscoveryEngine } from '../../../lib/agent/DiscoveryEngine';

export async function POST(request) {
  try {
    const { query } = await request.json();
    
    if (!query) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const engine = new DiscoveryEngine();
    const result = await engine.runDiscovery(query);

    return NextResponse.json(result);
  } catch (error) {
    console.error('API /search error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
