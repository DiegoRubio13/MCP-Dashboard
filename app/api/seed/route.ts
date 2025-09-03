import { NextRequest, NextResponse } from 'next/server';
import FirebaseAdminMCP from '@/mcp/firebase-query/admin';

export async function POST(req: NextRequest) {
  try {
    const firebaseAdmin = new FirebaseAdminMCP();
    await firebaseAdmin.seedSampleData();

    return NextResponse.json({
      success: true,
      message: 'Sample data seeded successfully'
    });
  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Use POST to seed sample data'
  });
}