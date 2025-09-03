import { adminDb } from '../../lib/firebase-admin';
import { DocumentData } from 'firebase-admin/firestore';

interface QueryParams {
  collection: string;
  filters?: Array<{
    field: string;
    operator: '==' | '!=' | '<' | '<=' | '>' | '>=' | 'array-contains' | 'in' | 'array-contains-any' | 'not-in';
    value: any;
  }>;
  orderBy?: {
    field: string;
    direction: 'asc' | 'desc';
  };
  limit?: number;
}

interface AggregationParams {
  collection: string;
  groupBy: string;
  aggregations: Array<{
    field: string;
    operation: 'sum' | 'avg' | 'count' | 'min' | 'max';
  }>;
}

class FirebaseAdminMCP {
  async executeQuery(params: QueryParams): Promise<DocumentData[]> {
    let query = adminDb.collection(params.collection);

    // Apply filters
    if (params.filters) {
      params.filters.forEach(filter => {
        query = query.where(filter.field, filter.operator as any, filter.value);
      });
    }

    // Apply ordering
    if (params.orderBy) {
      query = query.orderBy(params.orderBy.field, params.orderBy.direction);
    }

    // Apply limit
    if (params.limit) {
      query = query.limit(params.limit);
    }

    const snapshot = await query.get();
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  }

  async create(collectionName: string, data: any): Promise<string> {
    const docRef = await adminDb.collection(collectionName).add({
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    return docRef.id;
  }

  async update(collectionName: string, docId: string, data: any): Promise<void> {
    await adminDb.collection(collectionName).doc(docId).update({
      ...data,
      updatedAt: new Date().toISOString()
    });
  }

  async delete(collectionName: string, docId: string): Promise<void> {
    await adminDb.collection(collectionName).doc(docId).delete();
  }

  async get(collectionName: string, docId: string): Promise<DocumentData | null> {
    const doc = await adminDb.collection(collectionName).doc(docId).get();
    
    if (!doc.exists) {
      return null;
    }

    return {
      id: doc.id,
      ...doc.data()
    };
  }

  async aggregate(params: AggregationParams): Promise<any> {
    const snapshot = await adminDb.collection(params.collection).get();
    const data = snapshot.docs.map(doc => doc.data());
    const grouped: { [key: string]: any[] } = {};

    // Group data
    data.forEach(item => {
      const key = item[params.groupBy];
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(item);
    });

    const results: any = {};

    // Calculate aggregations
    Object.keys(grouped).forEach(key => {
      results[key] = {};
      
      params.aggregations.forEach(agg => {
        const values = grouped[key]
          .map(item => item[agg.field])
          .filter(v => v !== undefined && v !== null && !isNaN(v));
        
        switch (agg.operation) {
          case 'sum':
            results[key][`${agg.field}_sum`] = values.reduce((a, b) => Number(a) + Number(b), 0);
            break;
          case 'avg':
            results[key][`${agg.field}_avg`] = values.length > 0 
              ? values.reduce((a, b) => Number(a) + Number(b), 0) / values.length 
              : 0;
            break;
          case 'count':
            results[key][`${agg.field}_count`] = values.length;
            break;
          case 'min':
            results[key][`${agg.field}_min`] = values.length > 0 ? Math.min(...values.map(Number)) : 0;
            break;
          case 'max':
            results[key][`${agg.field}_max`] = values.length > 0 ? Math.max(...values.map(Number)) : 0;
            break;
        }
      });
    });

    return results;
  }

  async batchOperation(operations: Array<{
    type: 'create' | 'update' | 'delete';
    collection: string;
    id?: string;
    data?: any;
  }>): Promise<void> {
    const batch = adminDb.batch();

    operations.forEach(op => {
      switch (op.type) {
        case 'create':
          const createRef = adminDb.collection(op.collection).doc();
          batch.set(createRef, {
            ...op.data,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          break;
        case 'update':
          if (op.id) {
            const updateRef = adminDb.collection(op.collection).doc(op.id);
            batch.update(updateRef, {
              ...op.data,
              updatedAt: new Date().toISOString()
            });
          }
          break;
        case 'delete':
          if (op.id) {
            const deleteRef = adminDb.collection(op.collection).doc(op.id);
            batch.delete(deleteRef);
          }
          break;
      }
    });

    await batch.commit();
  }

  // Seed sample data for demo
  async seedSampleData(): Promise<void> {
    console.log('🌱 Seeding sample data...');

    // Sample sales data
    const salesData = [];
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      
      salesData.push({
        date: date.toISOString().split('T')[0],
        amount: Math.floor(Math.random() * 10000) + 5000,
        orders: Math.floor(Math.random() * 50) + 10,
        customer: `Customer ${i + 1}`
      });
    }

    // Sample metrics data
    const metricsData = [];
    for (let i = 0; i < 100; i++) {
      const timestamp = new Date();
      timestamp.setMinutes(timestamp.getMinutes() - i * 5);
      
      metricsData.push({
        timestamp: timestamp.toISOString(),
        cpu: Math.floor(Math.random() * 40) + 30,
        memory: Math.floor(Math.random() * 30) + 50,
        disk: Math.floor(Math.random() * 20) + 60
      });
    }

    // Batch insert sales data
    await this.batchOperation(
      salesData.map(data => ({
        type: 'create' as const,
        collection: 'sales',
        data
      }))
    );

    // Batch insert metrics data
    await this.batchOperation(
      metricsData.map(data => ({
        type: 'create' as const,
        collection: 'metrics',
        data
      }))
    );

    console.log('✅ Sample data seeded successfully');
  }
}

export default FirebaseAdminMCP;
export type { QueryParams, AggregationParams };