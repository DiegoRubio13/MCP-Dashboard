import { NextRequest, NextResponse } from 'next/server';
import FirebaseAdminMCP from '@/mcp/firebase-query/admin';
import DashboardGeneratorMCP from '@/mcp/dashboard-generator';

export async function POST(req: NextRequest) {
  try {
    const { type = 'sales' } = await req.json();

    // Get data from Firebase
    const firebaseAdmin = new FirebaseAdminMCP();
    const data = await firebaseAdmin.executeQuery({
      collection: type === 'sales' ? 'sales' : 'metrics',
      limit: 10,
      orderBy: { field: 'date', direction: 'desc' }
    });

    // Generate dashboard
    const dashboardMCP = new DashboardGeneratorMCP();
    const template = dashboardMCP.getTemplate(type === 'sales' ? 'sales-overview' : 'system-monitoring');
    
    if (!template) {
      return NextResponse.json(
        { error: 'Template not found' },
        { status: 404 }
      );
    }

    // Prepare data for dashboard
    const mockData: any = {};
    mockData[type === 'sales' ? 'sales' : 'metrics'] = data;

    const dashboard = dashboardMCP.generateDashboard(template, mockData);

    return NextResponse.json({
      success: true,
      dashboard,
      dataCount: data.length
    });
  } catch (error) {
    console.error('Dashboard generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}