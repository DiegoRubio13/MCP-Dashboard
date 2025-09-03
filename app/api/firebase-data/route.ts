import { NextRequest, NextResponse } from 'next/server';
import FirebaseReadOnlyMCP from '@/mcp/firebase-query/readonly';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const collection = searchParams.get('collection');
    const limit = parseInt(searchParams.get('limit') || '10');
    
    const firebaseReadOnly = new FirebaseReadOnlyMCP();
    
    if (collection) {
      // Get data from specific collection
      const data = await firebaseReadOnly.executeQuery({
        collection,
        limit
      });

      return NextResponse.json({
        success: true,
        collection,
        data,
        count: data.length
      });
    } else {
      // List all available collections by trying common ones
      const collections = ['users', 'orders', 'products', 'sales', 'metrics', 'logs', 'events', 'customers', 'transactions'];
      const availableCollections = [];

      for (const col of collections) {
        try {
          const data = await firebaseReadOnly.executeQuery({
            collection: col,
            limit: 1
          });
          if (data.length > 0) {
            const totalData = await firebaseReadOnly.executeQuery({
              collection: col,
              limit: 1000 // Get more to count
            });
            availableCollections.push({
              name: col,
              count: totalData.length,
              sample: data[0]
            });
          }
        } catch (error) {
          // Collection doesn't exist or no access
        }
      }

      return NextResponse.json({
        success: true,
        availableCollections,
        message: `Found ${availableCollections.length} collections with data`
      });
    }
  } catch (error) {
    console.error('Firebase data error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}