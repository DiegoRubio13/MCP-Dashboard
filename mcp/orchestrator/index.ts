import FirebaseReadOnlyMCP, { QueryParams, AggregationParams } from '../firebase-query/readonly';
import DynamicDashboardMCP from '../dashboard-generator/dynamic';
import { DashboardSpec } from '../dashboard-generator';
import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';

export interface MCPRequest {
  id: string;
  type: 'query' | 'dashboard' | 'chat' | 'aggregate';
  payload: any;
  userId?: string;
  timestamp: string;
}

export interface MCPResponse {
  id: string;
  success: boolean;
  data?: any;
  error?: string;
  timestamp: string;
  executionTime: number;
}

export interface ConversationContext {
  userId: string;
  history: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
  }>;
  currentDashboard?: DashboardSpec;
  pendingActions?: string[];
}

class MCPOrchestrator {
  private firebaseMCP: FirebaseReadOnlyMCP;
  private dynamicMCP: DynamicDashboardMCP;
  private geminiAI: GenerativeModel;
  private conversations: Map<string, ConversationContext> = new Map();
  private requestQueue: MCPRequest[] = [];
  private isProcessing = false;
  private rateLimiter: Map<string, number[]> = new Map();

  constructor(geminiApiKey: string, firebaseConfig?: any) {
    this.firebaseMCP = new FirebaseReadOnlyMCP();
    this.dynamicMCP = new DynamicDashboardMCP();
    
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    this.geminiAI = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    this.startQueueProcessor();
  }

  async processRequest(request: MCPRequest): Promise<MCPResponse> {
    const startTime = Date.now();
    
    try {
      // Rate limiting check
      if (!this.checkRateLimit(request.userId || 'anonymous')) {
        throw new Error('Rate limit exceeded. Please wait before making another request.');
      }

      let result: any;

      switch (request.type) {
        case 'query':
          result = await this.handleQuery(request.payload);
          break;
        case 'dashboard':
          result = await this.handleDashboard(request.payload);
          break;
        case 'chat':
          result = await this.handleChat(request.payload, request.userId);
          break;
        case 'aggregate':
          result = await this.handleAggregation(request.payload);
          break;
        default:
          throw new Error(`Unknown request type: ${request.type}`);
      }

      return {
        id: request.id,
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        id: request.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        executionTime: Date.now() - startTime
      };
    }
  }

  private async handleQuery(payload: QueryParams): Promise<any> {
    return await this.firebaseMCP.executeQuery(payload);
  }

  private async handleAggregation(payload: AggregationParams): Promise<any> {
    return await this.firebaseMCP.aggregate(payload);
  }

  private async handleDashboard(payload: { action: string; spec?: DashboardSpec; id?: string; data?: any; dataType?: 'logs' | 'metrics' | 'sales'; title?: string }): Promise<any> {
    const { action, spec, id, data, dataType, title } = payload;

    switch (action) {
      case 'generate':
        if (spec && data) {
          // Use traditional spec-based generation
          return this.dynamicMCP.processGeneratedDashboard(spec, data);
        } else if (data && dataType) {
          // Use dynamic data-driven generation
          const generatedSpec = this.dynamicMCP.generateFromData(data, dataType, title);
          return this.dynamicMCP.processGeneratedDashboard(generatedSpec, data);
        } else {
          throw new Error('Either (spec + data) or (data + dataType) are required for generation');
        }
      
      case 'save':
        if (!spec) {
          throw new Error('Dashboard spec is required for saving');
        }
        return { id: this.dynamicMCP.saveDashboard(spec) };
      
      case 'get':
        if (!id) {
          throw new Error('Dashboard ID is required');
        }
        const dashboard = this.dynamicMCP.getDashboard(id);
        if (!dashboard) {
          throw new Error(`Dashboard ${id} not found`);
        }
        return dashboard;
      
      case 'list':
        return {
          dashboards: this.dynamicMCP.listDashboards()
        };
      
      default:
        throw new Error(`Unknown dashboard action: ${action}`);
    }
  }

  private async handleChat(payload: { message: string; userId?: string }, userId?: string): Promise<any> {
    const user = userId || payload.userId || 'anonymous';
    let context = this.conversations.get(user);

    if (!context) {
      context = {
        userId: user,
        history: [],
        pendingActions: []
      };
      this.conversations.set(user, context);
    }

    // Add user message to history
    context.history.push({
      role: 'user',
      content: payload.message,
      timestamp: new Date().toISOString()
    });

    try {
      // Build conversation prompt for Gemini
      const conversationPrompt = this.buildConversationPrompt(context, payload.message);
      
      const result = await this.geminiAI.generateContent(conversationPrompt);
      const response = result.response.text();
      
      // Parse Gemini response for actions
      const parsedResponse = await this.parseGeminiResponse(response, context);
      
      // Add assistant response to history
      context.history.push({
        role: 'assistant',
        content: parsedResponse.message,
        timestamp: new Date().toISOString()
      });

      // Execute any actions suggested by Gemini
      if (parsedResponse.actions && parsedResponse.actions.length > 0) {
        const actionResults = await this.executeActions(parsedResponse.actions, context);
        return {
          message: parsedResponse.message,
          actions: actionResults,
          suggestions: parsedResponse.suggestions
        };
      }

      return {
        message: parsedResponse.message,
        suggestions: parsedResponse.suggestions
      };
    } catch (error) {
      const errorMessage = 'I apologize, but I encountered an error processing your request. Please try again.';
      context.history.push({
        role: 'assistant',
        content: errorMessage,
        timestamp: new Date().toISOString()
      });
      
      throw error;
    }
  }

  private buildConversationPrompt(context: ConversationContext, message: string): string {
    const systemPrompt = `You are an AI assistant specialized in creating data dashboards. You help users:
1. Query data from Firebase collections
2. Create and customize dashboards with various chart types
3. Aggregate and analyze data
4. Export dashboards in different formats

Available chart types: line, bar, pie, doughnut, area, radar, scatter, heatmap
Available data sources: You can query any Firebase collection
Dynamic dashboard generation: Creates dashboards automatically based on data structure and type

When users ask for dashboards, respond with structured JSON containing:
- action: "create_dashboard" | "query_data" | "aggregate_data"
- parameters: relevant parameters for the action
- explanation: human-readable explanation

Recent conversation context:
${context.history.slice(-5).map(h => `${h.role}: ${h.content}`).join('\n')}

Current message: ${message}

Respond with helpful information and any suggested actions in JSON format when applicable.`;

    return systemPrompt;
  }

  private async parseGeminiResponse(response: string, context: ConversationContext): Promise<{
    message: string;
    actions?: Array<{
      type: string;
      parameters: any;
    }>;
    suggestions?: string[];
  }> {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const actionData = JSON.parse(jsonMatch[0]);
        
        return {
          message: response.replace(jsonMatch[0], '').trim() || 'I can help you with that!',
          actions: actionData.action ? [{
            type: actionData.action,
            parameters: actionData.parameters || actionData
          }] : undefined,
          suggestions: actionData.suggestions
        };
      }

      // If no JSON found, analyze text for dashboard requests
      const lowerResponse = response.toLowerCase();
      const actions: any[] = [];

      if (lowerResponse.includes('dashboard') || lowerResponse.includes('chart') || lowerResponse.includes('graph')) {
        if (lowerResponse.includes('sales') || lowerResponse.includes('revenue')) {
          actions.push({
            type: 'create_dashboard',
            parameters: {
              template: 'sales-overview',
              title: 'Sales Dashboard'
            }
          });
        } else if (lowerResponse.includes('system') || lowerResponse.includes('monitoring') || lowerResponse.includes('cpu')) {
          actions.push({
            type: 'create_dashboard',
            parameters: {
              template: 'system-monitoring',
              title: 'System Monitoring Dashboard'
            }
          });
        }
      }

      return {
        message: response,
        actions: actions.length > 0 ? actions : undefined,
        suggestions: [
          'Create a sales overview dashboard',
          'Show system monitoring metrics',
          'Query specific data from collections',
          'Export dashboard to PDF'
        ]
      };
    } catch (error) {
      return {
        message: response,
        suggestions: ['Try asking for a specific type of dashboard or data query']
      };
    }
  }

  private async executeActions(actions: Array<{ type: string; parameters: any }>, context: ConversationContext): Promise<any[]> {
    const results = [];

    for (const action of actions) {
      try {
        let result;

        switch (action.type) {
          case 'create_dashboard':
            // Get real data from Firebase instead of mock data
            const dataType = action.parameters.dataType || 'logs';
            const collection = this.getCollectionForDataType(dataType);
            
            try {
              const realData = await this.firebaseMCP.executeQuery({
                collection,
                limit: 20,
                orderBy: { field: 'timestamp', direction: 'desc' }
              });
              
              if (realData.length > 0) {
                const generatedSpec = this.dynamicMCP.generateFromData(realData, dataType, action.parameters.title);
                result = this.dynamicMCP.processGeneratedDashboard(generatedSpec, realData);
              } else {
                result = { error: 'No data found in collection' };
              }
            } catch (error) {
              result = { error: `Failed to fetch data: ${error instanceof Error ? error.message : 'Unknown error'}` };
            }
            break;

          case 'query_data':
            result = await this.firebaseMCP.executeQuery(action.parameters);
            break;

          case 'aggregate_data':
            result = await this.firebaseMCP.aggregate(action.parameters);
            break;

          default:
            result = { error: `Unknown action: ${action.type}` };
        }

        results.push({
          action: action.type,
          success: !result.error,
          data: result
        });
      } catch (error) {
        results.push({
          action: action.type,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return results;
  }

  private getCollectionForDataType(dataType: 'logs' | 'metrics' | 'sales'): string {
    switch (dataType) {
      case 'logs':
        return 'logs';
      case 'metrics':
        return 'metrics';
      case 'sales':
        return 'sales';
      default:
        return 'logs';
    }
  }

  private async generateMockData(template: DashboardSpec): Promise<any> {
    const mockData: any = {};

    // Generate mock data based on template widgets
    template.widgets.forEach(widget => {
      if (!mockData[widget.dataSource]) {
        switch (widget.dataSource) {
          case 'sales':
            mockData.sales = this.generateSalesMockData();
            break;
          case 'metrics':
            mockData.metrics = this.generateMetricsMockData();
            break;
          default:
            mockData[widget.dataSource] = [];
        }
      }
    });

    return mockData;
  }

  private generateSalesMockData(): any[] {
    const data = [];
    const now = new Date();
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      
      data.push({
        date: date.toISOString().split('T')[0],
        amount: Math.floor(Math.random() * 10000) + 5000,
        orders: Math.floor(Math.random() * 50) + 10
      });
    }
    
    return data;
  }

  private generateMetricsMockData(): any[] {
    const data = [];
    const now = new Date();
    
    for (let i = 119; i >= 0; i--) {
      const time = new Date(now);
      time.setMinutes(time.getMinutes() - i);
      
      data.push({
        timestamp: time.toISOString(),
        cpu: Math.floor(Math.random() * 40) + 30,
        memory: Math.floor(Math.random() * 30) + 50
      });
    }
    
    return data;
  }

  private checkRateLimit(userId: string): boolean {
    const now = Date.now();
    const userRequests = this.rateLimiter.get(userId) || [];
    
    // Remove requests older than 1 minute
    const recentRequests = userRequests.filter(timestamp => now - timestamp < 60000);
    
    // Check if user has exceeded 60 requests per minute (Gemini's free tier limit)
    if (recentRequests.length >= 60) {
      return false;
    }
    
    recentRequests.push(now);
    this.rateLimiter.set(userId, recentRequests);
    
    return true;
  }

  private startQueueProcessor(): void {
    setInterval(async () => {
      if (this.isProcessing || this.requestQueue.length === 0) {
        return;
      }

      this.isProcessing = true;
      
      try {
        while (this.requestQueue.length > 0) {
          const request = this.requestQueue.shift();
          if (request) {
            await this.processRequest(request);
          }
        }
      } finally {
        this.isProcessing = false;
      }
    }, 100);
  }

  enqueueRequest(request: MCPRequest): void {
    this.requestQueue.push(request);
  }

  getConversationContext(userId: string): ConversationContext | undefined {
    return this.conversations.get(userId);
  }

  clearConversation(userId: string): void {
    this.conversations.delete(userId);
  }

  getStats(): {
    activeConversations: number;
    queueLength: number;
    rateLimitEntries: number;
  } {
    return {
      activeConversations: this.conversations.size,
      queueLength: this.requestQueue.length,
      rateLimitEntries: this.rateLimiter.size
    };
  }
}

export default MCPOrchestrator;