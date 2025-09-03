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
  type: 'chart' | 'metric' | 'table' | 'map' | 'text';
  title: string;
  dataSource: string;
  config: ChartConfig | MetricConfig | TableConfig | MapConfig | TextConfig;
  position?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface ChartConfig {
  chartType: 'line' | 'bar' | 'pie' | 'doughnut' | 'radar' | 'scatter' | 'area' | 'heatmap';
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
  sparkline?: number[];
}

export interface TableConfig {
  columns: Array<{
    field: string;
    header: string;
    type: 'text' | 'number' | 'date' | 'boolean' | 'link';
    sortable?: boolean;
    filterable?: boolean;
    width?: number;
  }>;
  pagination?: boolean;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export interface MapConfig {
  center: [number, number];
  zoom: number;
  markers?: Array<{
    position: [number, number];
    label: string;
    popup?: string;
  }>;
  heatmap?: boolean;
}

export interface TextConfig {
  content: string;
  markdown?: boolean;
  fontSize?: number;
  color?: string;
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

class DashboardGeneratorMCP {
  private dashboards: Map<string, DashboardSpec> = new Map();
  private templates: Map<string, DashboardSpec> = new Map();

  constructor() {
    this.initializeTemplates();
  }

  private initializeTemplates(): void {
    this.templates.set('system-monitoring', {
      title: 'System Monitoring',
      description: 'Track system performance and health',
      layout: 'grid',
      widgets: [
        {
          id: 'cpu-usage',
          type: 'chart',
          title: 'CPU Usage',
          dataSource: 'metrics',
          config: {
            chartType: 'area',
            xAxis: { field: 'timestamp', label: 'Time', type: 'time' },
            yAxis: { field: 'cpu', label: 'CPU %', type: 'linear', max: 100 },
            series: [{ name: 'CPU', dataField: 'cpu' }],
            colors: ['#3b82f6']
          } as ChartConfig
        },
        {
          id: 'memory-usage',
          type: 'chart',
          title: 'Memory Usage',
          dataSource: 'metrics',
          config: {
            chartType: 'area',
            xAxis: { field: 'timestamp', label: 'Time', type: 'time' },
            yAxis: { field: 'memory', label: 'Memory %', type: 'linear', max: 100 },
            series: [{ name: 'Memory', dataField: 'memory' }],
            colors: ['#10b981']
          } as ChartConfig
        }
      ]
    });
  }

  generateDashboard(spec: DashboardSpec, data: any): ProcessedDashboard {
    const processedWidgets = spec.widgets.map(widget => {
      return this.processWidget(widget, data[widget.dataSource] || []);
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

  private processMetricWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    const config = widget.config as MetricConfig;
    
    let value = config.value;
    if (data.length > 0 && typeof config.value === 'string') {
      value = data[data.length - 1][config.value] || 0;
    }

    const sparklineData = config.sparkline 
      ? data.slice(-20).map(item => item[config.value as string] || 0)
      : [];

    return {
      ...widget,
      data: {
        value,
        formatted: this.formatValue(value, config.format, config.prefix, config.suffix),
        trend: config.trend,
        sparkline: sparklineData
      }
    };
  }

  private processTableWidget(widget: WidgetSpec, data: any[]): ProcessedWidget {
    const config = widget.config as TableConfig;
    
    let processedData = [...data];

    if (config.sortBy) {
      processedData.sort((a, b) => {
        const aVal = a[config.sortBy!];
        const bVal = b[config.sortBy!];
        const direction = config.sortDirection === 'desc' ? -1 : 1;
        return aVal > bVal ? direction : -direction;
      });
    }

    if (config.pagination && config.pageSize) {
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
        },
        scales: config.xAxis || config.yAxis ? {
          x: config.xAxis ? {
            type: config.xAxis.type as any,
            title: {
              display: true,
              text: config.xAxis.label
            }
          } : undefined,
          y: config.yAxis ? {
            type: config.yAxis.type as any,
            title: {
              display: true,
              text: config.yAxis.label
            },
            min: config.yAxis.min,
            max: config.yAxis.max
          } : undefined
        } : undefined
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

  getTemplate(name: string): DashboardSpec | undefined {
    return this.templates.get(name);
  }

  listTemplates(): string[] {
    return Array.from(this.templates.keys());
  }

  exportDashboard(id: string, format: 'json' | 'pdf' | 'png' | 'csv'): any {
    const dashboard = this.dashboards.get(id);
    if (!dashboard) {
      throw new Error(`Dashboard ${id} not found`);
    }

    switch (format) {
      case 'json':
        return JSON.stringify(dashboard, null, 2);
      case 'pdf':
      case 'png':
        return { message: `Export to ${format} would be handled by frontend rendering engine` };
      case 'csv':
        return this.exportToCSV(dashboard);
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  private exportToCSV(dashboard: DashboardSpec): string {
    const csvData: string[] = [];
    csvData.push(`Dashboard: ${dashboard.title}`);
    csvData.push(`Generated: ${new Date().toISOString()}`);
    csvData.push('');

    dashboard.widgets.forEach(widget => {
      if (widget.type === 'table') {
        const config = widget.config as TableConfig;
        csvData.push(`Widget: ${widget.title}`);
        csvData.push(config.columns.map(col => col.header).join(','));
      }
    });

    return csvData.join('\n');
  }

  validateDashboardSpec(spec: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!spec.title) {
      errors.push('Dashboard title is required');
    }

    if (!spec.layout || !['grid', 'flex', 'masonry'].includes(spec.layout)) {
      errors.push('Invalid layout type');
    }

    if (!spec.widgets || !Array.isArray(spec.widgets) || spec.widgets.length === 0) {
      errors.push('At least one widget is required');
    }

    spec.widgets?.forEach((widget: any, index: number) => {
      if (!widget.id) {
        errors.push(`Widget ${index} missing id`);
      }
      if (!widget.type) {
        errors.push(`Widget ${index} missing type`);
      }
      if (!widget.dataSource) {
        errors.push(`Widget ${index} missing dataSource`);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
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

export default DashboardGeneratorMCP;