import { NextRequest, NextResponse } from 'next/server';
import FirebaseAdminMCP from '@/mcp/firebase-query/admin';

export async function POST(req: NextRequest) {
  try {
    const { collection, limit = 10, orderBy } = await req.json();
    
    const firebaseAdmin = new FirebaseAdminMCP();
    
    const data = await firebaseAdmin.executeQuery({
      collection: collection || 'sales',
      limit,
      orderBy: orderBy || { field: 'date', direction: 'desc' }
    });

    return NextResponse.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    console.error('Query error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const collection = searchParams.get('collection') || 'sales';
    const limit = parseInt(searchParams.get('limit') || '10');
    
    const firebaseAdmin = new FirebaseAdminMCP();
    
    const data = await firebaseAdmin.executeQuery({
      collection,
      limit,
      orderBy: { field: 'date', direction: 'desc' }
    });

    return NextResponse.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    console.error('Query error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}