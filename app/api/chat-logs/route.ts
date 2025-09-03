import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import FirebaseReadOnlyMCP from '../../../mcp/firebase-query/readonly';
import DynamicDashboardMCP from '../../../mcp/dashboard-generator/dynamic';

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

    const firebaseReadOnly = new FirebaseReadOnlyMCP();

    // Get available data from Firebase (READ ONLY)
    const logsData = await firebaseReadOnly.executeQuery({
      collection: 'logs',
      limit: 20,
      orderBy: { field: 'timestamp', direction: 'desc' }
    });

    const salesData = await firebaseReadOnly.executeQuery({
      collection: 'sales', 
      limit: 20,
      orderBy: { field: 'date', direction: 'desc' }
    });

    const metricsData = await firebaseReadOnly.executeQuery({
      collection: 'metrics',
      limit: 20,
      orderBy: { field: 'timestamp', direction: 'desc' }
    });

    // Simple prompt for Gemini with available data info
    const prompt = `
    Usuario dice: "${message}"
    
    Tengo estos datos disponibles en Firebase:
    - logs: ${logsData.length} registros con timestamp, cpu_usage, ram_usage, latency_ms, anomaly, sla_compliance
    - sales: ${salesData.length} registros con date, amount, orders, customer
    - metrics: ${metricsData.length} registros con timestamp, cpu, memory, disk
    
    Si el usuario pide:
    - gráfica/registros recientes/logs → usar "logs" (datos originales del usuario)
    - ventas/sales → usar "sales" 
    - métricas/sistema/monitoring → usar "metrics"
    
    Responde con: logs, sales, metrics, o un mensaje explicativo.`;

    const result = await model.generateContent(prompt);
    const response = result.response.text().trim();

    let actions = [];
    let responseMessage = response;
    let dataUsed = null;

    // Check response and use appropriate data
    if (response.includes('logs') || message.toLowerCase().includes('log') || 
        message.toLowerCase().includes('registros recientes') || 
        message.toLowerCase().includes('últimos registros') ||
        message.toLowerCase().includes('gráfica') ||
        message.toLowerCase().includes('dashboard')) {
      
      // Use logs data with dynamic dashboard
      dataUsed = logsData.slice(0, 20);
      
      const dynamicMCP = new DynamicDashboardMCP();
      const dashboard = dynamicMCP.generateFromData(dataUsed, 'logs', 'System Logs Dashboard');
      const processedDashboard = dynamicMCP.processGeneratedDashboard(dashboard, dataUsed);

      actions.push({
        action: 'create_dashboard',
        success: true,
        data: processedDashboard
      });

      responseMessage = `He creado un dashboard dinámico con los ${dataUsed.length} registros de logs más recientes. 
      - Total registros: ${logsData.length}
      - CPU promedio: ${Math.round(logsData.reduce((sum, item) => sum + (item.cpu_usage || 0), 0) / logsData.length)}%
      - RAM promedio: ${Math.round(logsData.reduce((sum, item) => sum + (item.ram_usage || 0), 0) / logsData.length)}%
      - Latencia promedio: ${Math.round(logsData.reduce((sum, item) => sum + (item.latency_ms || 0), 0) / logsData.length)}ms
      - Anomalías detectadas: ${logsData.filter(item => item.anomaly).length}`;

    } else if (response.includes('sales')) {
      // Use sales data with dynamic dashboard
      dataUsed = salesData.slice(0, 20);
      
      const dynamicMCP = new DynamicDashboardMCP();
      const dashboard = dynamicMCP.generateFromData(dataUsed, 'sales', 'Sales Dashboard');
      const processedDashboard = dynamicMCP.processGeneratedDashboard(dashboard, dataUsed);
      
      actions.push({
        action: 'create_dashboard',
        success: true,
        data: processedDashboard
      });
      
      responseMessage = `He creado un dashboard de ventas dinámico con ${dataUsed.length} registros. 
      Total en ventas: $${dataUsed.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}`;

    } else if (response.includes('metrics')) {
      // Use metrics data with dynamic dashboard
      dataUsed = metricsData.slice(0, 20);
      
      const dynamicMCP = new DynamicDashboardMCP();
      const dashboard = dynamicMCP.generateFromData(dataUsed, 'metrics', 'System Metrics Dashboard');
      const processedDashboard = dynamicMCP.processGeneratedDashboard(dashboard, dataUsed);
      
      actions.push({
        action: 'create_dashboard', 
        success: true,
        data: processedDashboard
      });
      
      responseMessage = `Dashboard de monitoreo del sistema creado dinámicamente con ${dataUsed.length} registros de métricas.`;
    } else {
      responseMessage = `Tengo acceso a tus datos reales en Firebase:
      
      📋 **LOGS** (${logsData.length} registros): CPU, RAM, latencia, anomalías
      📊 **SALES** (${salesData.length} registros): Ventas, órdenes, clientes  
      💻 **METRICS** (${metricsData.length} registros): CPU, memoria, disco
      
      ¿Qué tipo de gráfica o análisis quieres ver?`;
    }

    return NextResponse.json({
      message: responseMessage,
      actions: actions,
      dataInfo: {
        logsCount: logsData.length,
        salesCount: salesData.length, 
        metricsCount: metricsData.length
      },
      suggestions: [
        'Muestra los logs más recientes',
        'Crea dashboard de ventas',
        'Genera gráfica del sistema'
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