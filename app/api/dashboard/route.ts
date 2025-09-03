import { NextRequest, NextResponse } from 'next/server';
import MCPOrchestrator from '@/mcp/orchestrator';

let orchestrator: MCPOrchestrator | undefined;

if (!orchestrator) {
  const geminiApiKey = process.env.GEMINI_API_KEY || 'demo-key';
  const firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || 'demo',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || 'demo',
    projectId: process.env.FIREBASE_PROJECT_ID || 'demo',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'demo',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || 'demo',
    appId: process.env.FIREBASE_APP_ID || 'demo'
  };

  orchestrator = new MCPOrchestrator(geminiApiKey, firebaseConfig);
}

if (!orchestrator) {
  throw new Error('Failed to initialize orchestrator');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, spec, id, data } = body;

    const request = {
      id: `dashboard_${Date.now()}`,
      type: 'dashboard' as const,
      payload: { action, spec, id, data },
      timestamp: new Date().toISOString()
    };

    const response = await orchestrator!.processRequest(request);

    if (!response.success) {
      return NextResponse.json(
        { error: response.error },
        { status: 500 }
      );
    }

    return NextResponse.json(response.data);

  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const template = searchParams.get('template');

    if (id) {
      const request = {
        id: `dashboard_get_${Date.now()}`,
        type: 'dashboard' as const,
        payload: { action: 'get', id },
        timestamp: new Date().toISOString()
      };

      const response = await orchestrator!.processRequest(request);
      
      if (!response.success) {
        return NextResponse.json(
          { error: response.error },
          { status: 404 }
        );
      }

      return NextResponse.json(response.data);
    }

    if (template) {
      const request = {
        id: `dashboard_template_${Date.now()}`,
        type: 'dashboard' as const,
        payload: { action: 'template', id: template },
        timestamp: new Date().toISOString()
      };

      const response = await orchestrator!.processRequest(request);
      
      return NextResponse.json(response.data);
    }

    // List templates
    const request = {
      id: `dashboard_templates_${Date.now()}`,
      type: 'dashboard' as const,
      payload: { action: 'template' },
      timestamp: new Date().toISOString()
    };

    const response = await orchestrator!.processRequest(request);
    return NextResponse.json(response.data);

  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}