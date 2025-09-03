import { ChartConfiguration } from 'chart.js';

export interface DashboardSpec {
  id?: string;
  title: string;
  description?: string;
  layout: 'grid' | 'flex' | 'masonry';
  widgets: WidgetSpec[];
  filters?: FilterSpec[];
  refreshInterval?: number;
}

export interface WidgetSpec {
  id: string;
  type: 'chart' | 'metric' | 'table';
  title: string;
  dataSource: string;
  config: ChartConfig | MetricConfig | TableConfig;
  position?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface ChartConfig {
  chartType: 'line' | 'bar' | 'pie' | 'doughnut' | 'area' | 'scatter';
  xAxis?: AxisConfig;
  yAxis?: AxisConfig;
  series: SeriesConfig[];
  legend?: boolean;
  colors?: string[];
  stacked?: boolean;
  smooth?: boolean;
}

export interface MetricConfig {
  value: string | number;
  format?: 'number' | 'currency' | 'percentage' | 'date';
  prefix?: string;
  suffix?: string;
  trend?: {
    value: number;
    direction: 'up' | 'down';
    isPositive: boolean;
  };
}

export interface TableConfig {
  columns: Array<{
    field: string;
    header: string;
    type: 'text' | 'number' | 'date' | 'boolean';
    sortable?: boolean;
    filterable?: boolean;
    width?: number;
  }>;
  pagination?: boolean;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export interface AxisConfig {
  field: string;
  label: string;
  type: 'category' | 'linear' | 'time' | 'logarithmic';
  min?: number;
  max?: number;
}

export interface SeriesConfig {
  name: string;
  dataField: string;
  aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
  color?: string;
}

export interface FilterSpec {
  field: string;
  label: string;
  type: 'select' | 'multiselect' | 'daterange' | 'search' | 'slider';
  options?: Array<{ value: any; label: string }>;
  defaultValue?: any;
}

/**
 * Dynamic Dashboard Generator MCP
 * Genera dashboards dinámicamente basado en los datos disponibles
 * NO usa templates predeterminados
 */
class DynamicDashboardMCP {
  private dashboards: Map<string, DashboardSpec> = new Map();

  /**
   * Analiza los datos y genera un dashboard automáticamente
   */
  generateFromData(data: any[], dataType: 'logs' | 'metrics' | 'sales', title?: string): DashboardSpec {
    if (!data || data.length === 0) {
      throw new Error('No data provided for dashboard generation');
    }

    const sample = data[0];
    const fields = Object.keys(sample);
    
    let dashboardSpec: DashboardSpec;

    switch (dataType) {
      case 'logs':
        dashboardSpec = this.generateLogsDashboard(data, fields, title);
        break;
      case 'metrics':
        dashboardSpec = this.generateMetricsDashboard(data, fields, title);
        break;
      case 'sales':
        dashboardSpec = this.generateSalesDashboard(data, fields, title);
        break;
      default:
        dashboardSpec = this.generateGenericDashboard(data, fields, title);
    }

    return dashboardSpec;
  }

  private generateLogsDashboard(data: any[], fields: string[], title?: string): DashboardSpec {
    const widgets: WidgetSpec[] = [];

    // CPU Usage Chart
    if (fields.includes('cpu_usage')) {
      widgets.push({
        id: 'cpu-usage-chart',
        type: 'chart',
        title: 'CPU Usage Over Time',
        dataSource: 'logs',
        config: {
          chartType: 'line',
          xAxis: { field: 'timestamp', label: 'Time', type: 'time' },
          yAxis: { field: 'cpu_usage', label: 'CPU %', type: 'linear', max: 100 },
          series: [{ name: 'CPU Usage', dataField: 'cpu_usage', color: '#3b82f6' }],
          smooth: true
        } as ChartConfig
      });
    }

    // RAM Usage Chart
    if (fields.includes('ram_usage')) {
      widgets.push({
        id: 'ram-usage-chart',
        type: 'chart',
        title: 'RAM Usage Over Time',
        dataSource: 'logs',
        config: {
          chartType: 'area',
          xAxis: { field: 'timestamp', label: 'Time', type: 'time' },
          yAxis: { field: 'ram_usage', label: 'RAM %', type: 'linear', max: 100 },
          series: [{ name: 'RAM Usage', dataField: 'ram_usage', color: '#10b981' }]
        } as ChartConfig
      });
    }

    // Latency Chart
    if (fields.includes('latency_ms')) {
      widgets.push({
        id: 'latency-chart',
        type: 'chart',
        title: 'Response Latency',
        dataSource: 'logs',
        config: {
          chartType: 'bar',
          xAxis: { field: 'timestamp', label: 'Time', type: 'time' },
          yAxis: { field: 'latency_ms', label: 'Latency (ms)', type: 'linear' },
          series: [{ name: 'Latency', dataField: 'latency_ms', color: '#f59e0b' }]
        } as ChartConfig
      });
    }

    // Anomalies Pie Chart
    if (fields.includes('anomaly')) {
      widgets.push({
        id: 'anomalies-pie',
        type: 'chart',
        title: 'Anomalies Detection',
        dataSource: 'logs',
        config: {
          chartType: 'pie',
          series: [{ name: 'Status', dataField: 'anomaly' }],
          colors: ['#10b981', '#ef4444']
        } as ChartConfig
      });
    }

    // Average CPU Metric
    if (fields.includes('cpu_usage')) {
      const avgCpu = data.reduce((sum, item) => sum + (item.cpu_usage || 0), 0) / data.length;
      widgets.push({
        id: 'avg-cpu-metric',
        type: 'metric',
        title: 'Average CPU Usage',
        dataSource: 'logs',
        config: {
          value: Math.round(avgCpu),
          format: 'number',
          suffix: '%'
        } as MetricConfig
      });
    }

    return {
      id: `logs-dashboard-${Date.now()}`,
      title: title || 'System Logs Dashboard',
      description: 'Generated from system logs data',
      layout: 'grid',
      widgets
    };
  }

  private generateMetricsDashboard(data: any[], fields: string[], title?: string): DashboardSpec {
    const widgets: WidgetSpec[] = [];

    // System metrics over time
    const timeField = fields.find(f => f.includes('timestamp') || f.includes('time')) || 'timestamp';
    
    ['cpu', 'memory', 'disk'].forEach((metric, index) => {
      if (fields.includes(metric)) {
        const colors = ['#3b82f6', '#10b981', '#f59e0b'];
        widgets.push({
          id: `${metric}-chart`,
          type: 'chart',
          title: `${metric.toUpperCase()} Usage`,
          dataSource: 'metrics',
          config: {
            chartType: index === 2 ? 'bar' : 'area',
            xAxis: { field: timeField, label: 'Time', type: 'time' },
            yAxis: { field: metric, label: `${metric} %`, type: 'linear', max: 100 },
            series: [{ name: metric.toUpperCase(), dataField: metric, color: colors[index] }]
          } as ChartConfig
        });
      }
    });

    return {
      id: `metrics-dashboard-${Date.now()}`,
      title: title || 'System Metrics Dashboard',
      description: 'Generated from system metrics data',
      layout: 'grid',
      widgets
    };
  }

  private generateSalesDashboard(data: any[], fields: string[], title?: string): DashboardSpec {
    const widgets: WidgetSpec[] = [];

    // Sales trend
    if (fields.includes('amount') && (fields.includes('date') || fields.includes('timestamp'))) {
      const dateField = fields.includes('date') ? 'date' : 'timestamp';
      widgets.push({
        id: 'sales-trend',
        type: 'chart',
        title: 'Sales Trend',
        dataSource: 'sales',
        config: {
          chartType: 'line',
          xAxis: { field: dateField, label: 'Date', type: 'time' },
          yAxis: { field: 'amount', label: 'Amount ($)', type: 'linear' },
          series: [{ name: 'Sales', dataField: 'amount', color: '#10b981' }],
          smooth: true
        } as ChartConfig
      });
    }

    // Total revenue metric
    if (fields.includes('amount')) {
      const totalRevenue = data.reduce((sum, item) => sum + (item.amount || 0), 0);
      widgets.push({
        id: 'total-revenue',
        type: 'metric',
        title: 'Total Revenue',
        dataSource: 'sales',
        config: {
          value: totalRevenue,
          format: 'currency',
          prefix: '$'
        } as MetricConfig
      });
    }

    return {
      id: `sales-dashboard-${Date.now()}`,
      title: title || 'Sales Dashboard',
      description: 'Generated from sales data',
      layout: 'grid',
      widgets
    };
  }

  private generateGenericDashboard(data: any[], fields: string[], title?: string): DashboardSpec {
    const widgets: WidgetSpec[] = [];

    // Find numeric fields for charts
    const numericFields = fields.filter(field => 
      typeof data[0][field] === 'number'
    );

    // Find time/date fields
    const timeFields = fields.filter(field => 
      field.includes('time') || field.includes('date') || 
      field.includes('timestamp') || field.includes('created')
    );

    // Create charts for numeric fields
    numericFields.slice(0, 4).forEach((field, index) => {
      const chartTypes = ['line', 'bar', 'area', 'scatter'] as const;
      const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];
      
      widgets.push({
        id: `${field}-chart`,
        type: 'chart',
        title: field.replace(/_/g, ' ').toUpperCase(),
        dataSource: 'data',
        config: {
          chartType: chartTypes[index % 4],
          xAxis: timeFields[0] ? 
            { field: timeFields[0], label: 'Time', type: 'time' } :
            { field: 'id', label: 'Index', type: 'category' },
          yAxis: { field: field, label: field, type: 'linear' },
          series: [{ name: field, dataField: field, color: colors[index] }]
        } as ChartConfig
      });
    });

    // Add table for detailed view
    widgets.push({
      id: 'data-table',
      type: 'table',
      title: 'Data Table',
      dataSource: 'data',
      config: {
        columns: fields.slice(0, 5).map(field => ({
          field,
          header: field.replace(/_/g, ' ').toUpperCase(),
          type: typeof data[0][field] === 'number' ? 'number' : 'text',
          sortable: true
        })),
        pagination: true,
        pageSize: 10
      } as TableConfig
    });

    return {
      id: `generic-dashboard-${Date.now()}`,
      title: title || 'Data Dashboard',
      description: 'Generated dynamically from available data',
      layout: 'grid',
      widgets
    };
  }

  /**
   * Procesa el dashboard generado con datos reales
   */
  processGeneratedDashboard(spec: DashboardSpec, data: any): ProcessedDashboard {
    const processedWidgets = spec.widgets.map(widget => {
      return this.processWidget(widget, data);
    });

    return {
      ...spec,
      widgets: processedWidgets,
      generatedAt: new Date().toISOString()
    };
  }

  private processWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    switch (widget.type) {
      case 'chart':
        return this.processChartWidget(widget, data);
      case 'metric':
        return this.processMetricWidget(widget, data);
      case 'table':
        return this.processTableWidget(widget, data);
      default:
        return { ...widget, data: [] };
    }
  }

  private processChartWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    const config = widget.config as ChartConfig;
    
    if (config.chartType === 'pie') {
      // Handle pie chart data differently
      const field = config.series[0].dataField;
      const groupedData: { [key: string]: number } = {};
      
      data.forEach(item => {
        const value = item[field];
        const key = value === true ? 'Normal' : value === false ? 'Anomaly' : String(value);
        groupedData[key] = (groupedData[key] || 0) + 1;
      });

      const chartData = Object.keys(groupedData).map(key => ({
        name: key,
        value: groupedData[key]
      }));

      return {
        ...widget,
        data: chartData,
        chartConfig: this.generateChartJsConfig(config, { datasets: [{ data: chartData }] })
      };
    } else {
      // Handle line, bar, area charts
      const chartData = {
        labels: data.map(item => item[config.xAxis?.field || 'x']),
        datasets: config.series.map(series => ({
          label: series.name,
          data: data.map(item => item[series.dataField]),
          borderColor: series.color,
          backgroundColor: series.color + '20',
          fill: config.chartType === 'area'
        }))
      };

      return {
        ...widget,
        data: chartData,
        chartConfig: this.generateChartJsConfig(config, chartData)
      };
    }
  }

  private processMetricWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    const config = widget.config as MetricConfig;
    
    let value = config.value;
    if (typeof config.value === 'string') {
      value = data[data.length - 1]?.[config.value as string] || 0;
    }

    return {
      ...widget,
      data: {
        value,
        formatted: this.formatValue(value, config.format, config.prefix, config.suffix)
      }
    };
  }

  private processTableWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    const config = widget.config as TableConfig;
    
    let processedData = [...data];
    
    if (config.pageSize) {
      processedData = processedData.slice(0, config.pageSize);
    }

    return {
      ...widget,
      data: processedData,
      columns: config.columns
    };
  }

  private generateChartJsConfig(config: ChartConfig, data: any): ChartConfiguration {
    return {
      type: config.chartType as any,
      data: data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: config.legend !== false
          }
        }
      }
    };
  }

  private formatValue(value: any, format?: string, prefix?: string, suffix?: string): string {
    let formatted = value.toString();

    switch (format) {
      case 'currency':
        formatted = new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD'
        }).format(value);
        break;
      case 'percentage':
        formatted = `${(value * 100).toFixed(2)}%`;
        break;
      case 'number':
        formatted = new Intl.NumberFormat().format(value);
        break;
      case 'date':
        formatted = new Date(value).toLocaleDateString();
        break;
    }

    return `${prefix || ''}${formatted}${suffix || ''}`;
  }

  saveDashboard(dashboard: DashboardSpec): string {
    const id = dashboard.id || `dashboard_${Date.now()}`;
    dashboard.id = id;
    this.dashboards.set(id, dashboard);
    return id;
  }

  getDashboard(id: string): DashboardSpec | undefined {
    return this.dashboards.get(id);
  }

  listDashboards(): string[] {
    return Array.from(this.dashboards.keys());
  }
}

interface ProcessedWidget extends WidgetSpec {
  data: any;
  chartConfig?: ChartConfiguration;
  columns?: any[];
}

interface ProcessedDashboard extends DashboardSpec {
  widgets: ProcessedWidget[];
  generatedAt: string;
}

export default DynamicDashboardMCP;