import { NextRequest, NextResponse } from 'next/server';
import MCPOrchestrator from '@/mcp/orchestrator';

let orchestrator: MCPOrchestrator | undefined;

// Initialize orchestrator (in production, this should be done more robustly)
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
    const { message, userId } = await req.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required and must be a string' },
        { status: 400 }
      );
    }

    const request = {
      id: `req_${Date.now()}`,
      type: 'chat' as const,
      payload: { message, userId: userId || 'anonymous' },
      userId: userId || 'anonymous',
      timestamp: new Date().toISOString()
    };

    const response = await orchestrator!.processRequest(request);

    if (!response.success) {
      return NextResponse.json(
        { error: response.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: response.data.message,
      actions: response.data.actions || [],
      suggestions: response.data.suggestions || []
    });

  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const stats = orchestrator!.getStats();
    return NextResponse.json({
      status: 'healthy',
      stats
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Service unavailable' },
      { status: 503 }
    );
  }
}