import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import FirebaseAdminMCP from '@/mcp/firebase-query/admin';
import DashboardGeneratorMCP from '@/mcp/dashboard-generator';

const geminiApiKey = process.env.GEMINI_API_KEY!;
const genAI = new GoogleGenerativeAI(geminiApiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

export async function POST(req: NextRequest) {
  try {
    const { message, userId } = await req.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required and must be a string' },
        { status: 400 }
      );
    }

    // Simple prompt for Gemini
    const prompt = `
    Eres un asistente de dashboards. El usuario dice: "${message}"
    
    Si el usuario pide:
    - "gráfica/dashboard de ventas" o similar → responde "dashboard_sales"
    - "gráfica/dashboard de sistema" o similar → responde "dashboard_system"  
    - "10 registros recientes" o similar → responde "query_recent"
    - otra cosa → responde con una explicación amigable
    
    Responde SOLO con la acción (dashboard_sales, dashboard_system, query_recent) o un mensaje amigable.`;

    const result = await model.generateContent(prompt);
    const response = result.response.text().trim();

    let actions = [];
    let responseMessage = response;

    // Check if it's an action
    if (response === 'dashboard_sales' || response.includes('dashboard_sales')) {
      // Use existing sales data from Firebase
      const firebaseAdmin = new FirebaseAdminMCP();
      const data = await firebaseAdmin.executeQuery({
        collection: 'sales',
        limit: 10,
        orderBy: { field: 'date', direction: 'desc' }
      });

      const dashboardMCP = new DashboardGeneratorMCP();
      const template = dashboardMCP.getTemplate('sales-overview');
      
      if (template) {
        const mockData = { sales: data };
        const dashboard = dashboardMCP.generateDashboard(template, mockData);
        
        actions.push({
          action: 'create_dashboard',
          success: true,
          data: dashboard
        });
        
        responseMessage = `He creado un dashboard de ventas con los ${data.length} registros más recientes. Los datos incluyen ventas desde ${data[data.length-1]?.date} hasta ${data[0]?.date}.`;
      }
    } else if (response === 'query_recent' || response.includes('query_recent')) {
      // Query recent records
      const firebaseAdmin = new FirebaseAdminMCP();
      const data = await firebaseAdmin.executeQuery({
        collection: 'sales',
        limit: 10,
        orderBy: { field: 'date', direction: 'desc' }
      });

      actions.push({
        action: 'query_data',
        success: true,
        data: data
      });

      responseMessage = `Aquí tienes los 10 registros más recientes. El total de ventas en estos registros es $${data.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}.`;
    } else if (response === 'dashboard_system' || response.includes('dashboard_system')) {
      // Generate system dashboard
      const firebaseAdmin = new FirebaseAdminMCP();
      const data = await firebaseAdmin.executeQuery({
        collection: 'metrics',
        limit: 20,
        orderBy: { field: 'timestamp', direction: 'desc' }
      });

      const dashboardMCP = new DashboardGeneratorMCP();
      const template = dashboardMCP.getTemplate('system-monitoring');
      
      if (template) {
        const mockData = { metrics: data };
        const dashboard = dashboardMCP.generateDashboard(template, mockData);
        
        actions.push({
          action: 'create_dashboard',
          success: true,
          data: dashboard
        });
        
        responseMessage = `He creado un dashboard de monitoreo del sistema con ${data.length} métricas recientes.`;
      }
    }

    return NextResponse.json({
      message: responseMessage,
      actions: actions,
      suggestions: [
        'Create a sales dashboard',
        'Show me recent data',
        'Generate system monitoring dashboard'
      ]
    });

  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: 'Error processing request: ' + (error instanceof Error ? error.message : 'Unknown error') },
      { status: 500 }
    );
  }
}