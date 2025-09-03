import { GoogleGenerativeAI } from '@google/generative-ai';

export class GeminiClient {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
  }

  async generateDashboardSpec(userMessage: string): Promise<{
    dashboardSpec?: any;
    message: string;
    actions?: Array<{ type: string; parameters: any }>;
  }> {
    const prompt = `
You are a dashboard creation assistant. Analyze the user's request and create a dashboard specification.

User request: "${userMessage}"

Based on the request, generate a JSON response with:
1. A dashboard specification if the user wants to create a dashboard
2. A human-readable message explaining what you'll create
3. Any actions needed (query data, create charts, etc.)

Available chart types: line, bar, pie, doughnut, area, radar, scatter, heatmap
Available widgets: chart, metric, table, map, text

Example response format:
{
  "message": "I'll create a sales dashboard with revenue trends and key metrics.",
  "dashboardSpec": {
    "title": "Sales Dashboard",
    "layout": "grid",
    "widgets": [
      {
        "id": "revenue-chart",
        "type": "chart",
        "title": "Revenue Trend",
        "dataSource": "sales",
        "config": {
          "chartType": "line",
          "xAxis": {"field": "date", "label": "Date", "type": "time"},
          "yAxis": {"field": "amount", "label": "Revenue", "type": "linear"},
          "series": [{"name": "Revenue", "dataField": "amount"}]
        }
      }
    ]
  },
  "actions": [
    {"type": "query_data", "parameters": {"collection": "sales"}}
  ]
}

Respond only with valid JSON.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response.text();
      
      // Try to parse JSON from the response
      let parsedResponse;
      try {
        // Clean the response - sometimes Gemini adds markdown formatting
        const cleanedResponse = response.replace(/```json\n?|\n?```/g, '').trim();
        parsedResponse = JSON.parse(cleanedResponse);
      } catch (parseError) {
        // If JSON parsing fails, create a simple response
        parsedResponse = {
          message: response,
          actions: this.extractActionsFromText(response)
        };
      }

      return parsedResponse;
    } catch (error) {
      console.error('Gemini API error:', error);
      return {
        message: "I apologize, but I'm having trouble processing your request. Please try again with a more specific dashboard description.",
      };
    }
  }

  async interpretDataQuery(userMessage: string, availableCollections: string[] = []): Promise<{
    queryParams?: any;
    message: string;
  }> {
    const prompt = `
You are a data query assistant. Convert the user's natural language request into Firebase query parameters.

Available collections: ${availableCollections.join(', ') || 'sales, users, orders, products, metrics'}

User request: "${userMessage}"

Generate query parameters in this format:
{
  "message": "I'll query sales data from the last 30 days",
  "queryParams": {
    "collection": "sales",
    "filters": [
      {"field": "date", "operator": ">=", "value": "2024-01-01"}
    ],
    "orderBy": {"field": "date", "direction": "desc"},
    "limit": 100
  }
}

Available operators: ==, !=, <, <=, >, >=, array-contains, in, array-contains-any, not-in
Available aggregations: sum, avg, count, min, max

Respond only with valid JSON.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response.text();
      
      try {
        const cleanedResponse = response.replace(/```json\n?|\n?```/g, '').trim();
        return JSON.parse(cleanedResponse);
      } catch (parseError) {
        return {
          message: "I understand you want to query data, but I need more specific information about what data you're looking for.",
        };
      }
    } catch (error) {
      console.error('Gemini API error:', error);
      return {
        message: "I'm having trouble processing your data query. Please try again.",
      };
    }
  }

  async suggestVisualizations(data: any[], userContext?: string): Promise<{
    suggestions: Array<{
      type: string;
      reason: string;
      config: any;
    }>;
    message: string;
  }> {
    const dataPreview = JSON.stringify(data.slice(0, 3), null, 2);
    const prompt = `
Analyze this data and suggest the best visualizations:

Data sample: ${dataPreview}
Data count: ${data.length} records
User context: ${userContext || 'General analysis'}

Suggest 2-3 appropriate chart types with reasons. Consider:
- Data types (numerical, categorical, temporal)
- Data relationships
- Best practices for the data size
- User's likely goals

Format:
{
  "message": "Based on your data, I recommend these visualizations:",
  "suggestions": [
    {
      "type": "line",
      "reason": "Perfect for showing trends over time",
      "config": {
        "chartType": "line",
        "xAxis": {"field": "date", "type": "time"},
        "yAxis": {"field": "value", "type": "linear"}
      }
    }
  ]
}

Respond only with valid JSON.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response.text();
      
      try {
        const cleanedResponse = response.replace(/```json\n?|\n?```/g, '').trim();
        return JSON.parse(cleanedResponse);
      } catch (parseError) {
        return {
          message: "I can suggest some visualizations for your data.",
          suggestions: [
            {
              type: "bar",
              reason: "Good for comparing categories",
              config: { chartType: "bar" }
            }
          ]
        };
      }
    } catch (error) {
      console.error('Gemini API error:', error);
      return {
        message: "I'm having trouble analyzing your data for visualization suggestions.",
        suggestions: []
      };
    }
  }

  private extractActionsFromText(text: string): Array<{ type: string; parameters: any }> {
    const actions = [];
    const lowerText = text.toLowerCase();

    if (lowerText.includes('dashboard') || lowerText.includes('chart')) {
      actions.push({
        type: 'create_dashboard',
        parameters: { template: 'basic' }
      });
    }

    if (lowerText.includes('query') || lowerText.includes('data') || lowerText.includes('fetch')) {
      actions.push({
        type: 'query_data',
        parameters: { collection: 'default' }
      });
    }

    return actions;
  }

  async generateInsights(data: any[], dashboardContext?: string): Promise<{
    insights: string[];
    recommendations: string[];
    message: string;
  }> {
    const dataStats = this.calculateBasicStats(data);
    const prompt = `
Analyze this data and provide insights:

Data statistics: ${JSON.stringify(dataStats)}
Context: ${dashboardContext || 'General data analysis'}

Provide:
1. Key insights from the data
2. Recommendations for improvements or actions
3. Notable patterns or anomalies

Format:
{
  "message": "Here are the key insights from your data:",
  "insights": [
    "Revenue shows consistent growth over the past month",
    "Peak sales occur on weekends"
  ],
  "recommendations": [
    "Consider increasing marketing spend on weekends",
    "Investigate the dip in mid-week sales"
  ]
}

Respond only with valid JSON.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response.text();
      
      try {
        const cleanedResponse = response.replace(/```json\n?|\n?```/g, '').trim();
        return JSON.parse(cleanedResponse);
      } catch (parseError) {
        return {
          message: "Here are some general insights about your data:",
          insights: ["Data contains " + data.length + " records"],
          recommendations: ["Consider adding more data points for better analysis"]
        };
      }
    } catch (error) {
      console.error('Gemini API error:', error);
      return {
        message: "I'm having trouble generating insights from your data.",
        insights: [],
        recommendations: []
      };
    }
  }

  private calculateBasicStats(data: any[]): any {
    if (!data || data.length === 0) {
      return { count: 0, fields: [] };
    }

    const firstRecord = data[0];
    const fields = Object.keys(firstRecord);
    const numericFields = fields.filter(field => 
      typeof firstRecord[field] === 'number'
    );

    const stats: any = {
      count: data.length,
      fields: fields,
      numericFields: numericFields
    };

    numericFields.forEach(field => {
      const values = data.map(record => record[field]).filter(v => typeof v === 'number');
      if (values.length > 0) {
        stats[field] = {
          min: Math.min(...values),
          max: Math.max(...values),
          avg: values.reduce((a, b) => a + b, 0) / values.length
        };
      }
    });

    return stats;
  }
}

export default GeminiClient;