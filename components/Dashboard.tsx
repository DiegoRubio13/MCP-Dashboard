'use client';

import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Download, Share, Edit, Filter, RefreshCw } from 'lucide-react';

interface DashboardWidget {
  id: string;
  type: 'chart' | 'metric' | 'table';
  title: string;
  data: any;
  chartConfig?: any;
  config: any;
  position?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface DashboardProps {
  dashboard?: {
    id?: string;
    title: string;
    description?: string;
    widgets: DashboardWidget[];
    generatedAt?: string;
  };
  onEdit?: (dashboardId: string) => void;
  onExport?: (dashboardId: string, format: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ dashboard, onEdit, onExport }) => {
  const [isLoading, setIsLoading] = useState(false);

  const colors = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
    '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6b7280'
  ];

  const renderMetricWidget = (widget: DashboardWidget) => {
    const { value, formatted, trend, sparkline } = widget.data;

    return (
      <div className="bg-white rounded-lg border p-6">
        <h3 className="text-lg font-semibold mb-4">{widget.title}</h3>
        <div className="space-y-4">
          <div className="text-3xl font-bold text-gray-900">
            {formatted || value}
          </div>
          
          {trend && (
            <div className={`flex items-center gap-2 text-sm ${
              trend.isPositive ? 'text-green-600' : 'text-red-600'
            }`}>
              <span className={trend.direction === 'up' ? '↑' : '↓'}>
                {Math.abs(trend.value)}%
              </span>
              <span>vs last period</span>
            </div>
          )}

          {sparkline && sparkline.length > 0 && (
            <div className="h-16">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkline.map((value: any, index: number) => ({ value, index }))}>
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke={colors[0]} 
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderChartWidget = (widget: DashboardWidget) => {
    const { chartType } = widget.config;
    const data = Array.isArray(widget.data.labels) 
      ? widget.data.labels.map((label: string, index: number) => ({
          name: label,
          value: widget.data.datasets[0]?.data[index] || 0,
          ...widget.data.datasets.reduce((acc: any, dataset: any, dsIndex: number) => {
            acc[dataset.label || `series${dsIndex}`] = dataset.data[index];
            return acc;
          }, {})
        }))
      : widget.data;

    return (
      <div className="bg-white rounded-lg border p-6">
        <h3 className="text-lg font-semibold mb-4">{widget.title}</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            {(() => {
              switch (chartType) {
                case 'line':
                  return (
                    <LineChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {widget.data.datasets?.map((dataset: any, index: number) => (
                        <Line 
                          key={index}
                          type="monotone" 
                          dataKey={dataset.label} 
                          stroke={colors[index % colors.length]} 
                          strokeWidth={2}
                        />
                      ))}
                    </LineChart>
                  );
                
                case 'area':
                  return (
                    <AreaChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {widget.data.datasets?.map((dataset: any, index: number) => (
                        <Area 
                          key={index}
                          type="monotone" 
                          dataKey={dataset.label} 
                          stackId="1"
                          stroke={colors[index % colors.length]} 
                          fill={colors[index % colors.length]}
                          fillOpacity={0.6}
                        />
                      ))}
                    </AreaChart>
                  );
                
                case 'bar':
                  return (
                    <BarChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {widget.data.datasets?.map((dataset: any, index: number) => (
                        <Bar 
                          key={index}
                          dataKey={dataset.label} 
                          fill={colors[index % colors.length]} 
                        />
                      ))}
                    </BarChart>
                  );
                
                case 'pie':
                case 'doughnut':
                  return (
                    <PieChart>
                      <Pie
                        data={data}
                        cx="50%"
                        cy="50%"
                        outerRadius={chartType === 'doughnut' ? 100 : 120}
                        innerRadius={chartType === 'doughnut' ? 60 : 0}
                        fill="#8884d8"
                        dataKey="value"
                        label={({name, percent}) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                      >
                        {data.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  );
                
                default:
                  return (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      Unsupported chart type: {chartType}
                    </div>
                  );
              }
            })()}
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderTableWidget = (widget: DashboardWidget) => {
    const data = Array.isArray(widget.data) ? widget.data : [];
    const columns = (widget as any).columns || [];

    return (
      <div className="bg-white rounded-lg border">
        <div className="p-6 border-b">
          <h3 className="text-lg font-semibold">{widget.title}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                {columns.map((column: any) => (
                  <th key={column.field} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {data.slice(0, 10).map((row: any, index: number) => (
                <tr key={index} className="hover:bg-gray-50">
                  {columns.map((column: any) => (
                    <td key={column.field} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {row[column.field]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderWidget = (widget: DashboardWidget) => {
    switch (widget.type) {
      case 'metric':
        return renderMetricWidget(widget);
      case 'chart':
        return renderChartWidget(widget);
      case 'table':
        return renderTableWidget(widget);
      default:
        return (
          <div className="bg-white rounded-lg border p-6">
            <h3 className="text-lg font-semibold mb-4">{widget.title}</h3>
            <p className="text-gray-500">Unsupported widget type: {widget.type}</p>
          </div>
        );
    }
  };

  const handleExport = async (format: string) => {
    if (onExport && dashboard?.id) {
      setIsLoading(true);
      try {
        await onExport(dashboard.id, format);
      } finally {
        setIsLoading(false);
      }
    }
  };

  if (!dashboard) {
    return (
      <div className="flex items-center justify-center h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
        <div className="text-center">
          <BarChart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Dashboard Selected</h3>
          <p className="text-gray-500">
            Use the chat assistant to create a dashboard or select one from your saved dashboards.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <div className="bg-white rounded-lg border p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{dashboard.title}</h1>
            {dashboard.description && (
              <p className="text-gray-600 mt-1">{dashboard.description}</p>
            )}
            {dashboard.generatedAt && (
              <p className="text-xs text-gray-500 mt-2">
                Generated: {new Date(dashboard.generatedAt).toLocaleString()}
              </p>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleExport('pdf')}
              disabled={isLoading}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            
            <button
              onClick={() => dashboard.id && onEdit?.(dashboard.id)}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg transition-colors"
            >
              <Edit className="w-4 h-4" />
              Edit
            </button>
          </div>
        </div>
      </div>

      {/* Dashboard Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {dashboard.widgets.map((widget) => (
          <div key={widget.id} className="dashboard-widget">
            {renderWidget(widget)}
          </div>
        ))}
      </div>

      {dashboard.widgets.length === 0 && (
        <div className="text-center py-12">
          <BarChart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Widgets</h3>
          <p className="text-gray-500">
            This dashboard doesn't have any widgets yet. Use the chat assistant to add some!
          </p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;