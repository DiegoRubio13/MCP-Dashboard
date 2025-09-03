import { initializeApp, FirebaseApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore, 
  collection, 
  query, 
  where, 
  orderBy, 
  limit,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  QueryConstraint,
  DocumentData,
  WhereFilterOp,
  OrderByDirection
} from 'firebase/firestore';

interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

interface QueryParams {
  collection: string;
  filters?: Array<{
    field: string;
    operator: WhereFilterOp;
    value: any;
  }>;
  orderBy?: {
    field: string;
    direction: OrderByDirection;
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

class FirebaseMCP {
  private app: FirebaseApp | null = null;
  private db: Firestore | null = null;
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: FirebaseConfig) {
    if (config) {
      this.initialize(config);
    }
  }

  initialize(config: FirebaseConfig): void {
    this.app = initializeApp(config);
    this.db = getFirestore(this.app);
    console.log('✅ Firebase MCP initialized');
  }

  async executeQuery(params: QueryParams): Promise<DocumentData[]> {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const constraints: QueryConstraint[] = [];

    if (params.filters) {
      params.filters.forEach(filter => {
        constraints.push(where(filter.field, filter.operator, filter.value));
      });
    }

    if (params.orderBy) {
      constraints.push(orderBy(params.orderBy.field, params.orderBy.direction));
    }

    if (params.limit) {
      constraints.push(limit(params.limit));
    }

    const q = query(collection(this.db, params.collection), ...constraints);
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  }

  async create(collectionName: string, data: any): Promise<string> {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const docRef = await addDoc(collection(this.db, collectionName), {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    return docRef.id;
  }

  async update(collectionName: string, docId: string, data: any): Promise<void> {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const docRef = doc(this.db, collectionName, docId);
    await updateDoc(docRef, {
      ...data,
      updatedAt: new Date().toISOString()
    });
  }

  async delete(collectionName: string, docId: string): Promise<void> {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const docRef = doc(this.db, collectionName, docId);
    await deleteDoc(docRef);
  }

  async aggregate(params: AggregationParams): Promise<any> {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const q = query(collection(this.db, params.collection));
    const querySnapshot = await getDocs(q);
    
    const data = querySnapshot.docs.map(doc => doc.data());
    const grouped: { [key: string]: any[] } = {};

    data.forEach(item => {
      const key = item[params.groupBy];
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(item);
    });

    const results: any = {};

    Object.keys(grouped).forEach(key => {
      results[key] = {};
      
      params.aggregations.forEach(agg => {
        const values = grouped[key].map(item => item[agg.field]).filter(v => v !== undefined);
        
        switch (agg.operation) {
          case 'sum':
            results[key][`${agg.field}_sum`] = values.reduce((a, b) => a + b, 0);
            break;
          case 'avg':
            results[key][`${agg.field}_avg`] = values.reduce((a, b) => a + b, 0) / values.length;
            break;
          case 'count':
            results[key][`${agg.field}_count`] = values.length;
            break;
          case 'min':
            results[key][`${agg.field}_min`] = Math.min(...values);
            break;
          case 'max':
            results[key][`${agg.field}_max`] = Math.max(...values);
            break;
        }
      });
    });

    return results;
  }

  subscribeToChanges(
    collectionName: string, 
    callback: (data: DocumentData[]) => void,
    filters?: QueryParams['filters']
  ): string {
    if (!this.db) {
      throw new Error('Firebase not initialized');
    }

    const constraints: QueryConstraint[] = [];
    
    if (filters) {
      filters.forEach(filter => {
        constraints.push(where(filter.field, filter.operator, filter.value));
      });
    }

    const q = query(collection(this.db, collectionName), ...constraints);
    const listenerId = `${collectionName}_${Date.now()}`;

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      callback(data);
    });

    this.listeners.set(listenerId, unsubscribe);
    return listenerId;
  }

  unsubscribe(listenerId: string): void {
    const unsubscribe = this.listeners.get(listenerId);
    if (unsubscribe) {
      unsubscribe();
      this.listeners.delete(listenerId);
    }
  }

  async batchOperation(operations: Array<{
    type: 'create' | 'update' | 'delete';
    collection: string;
    id?: string;
    data?: any;
  }>): Promise<void> {
    for (const op of operations) {
      switch (op.type) {
        case 'create':
          await this.create(op.collection, op.data);
          break;
        case 'update':
          if (op.id) {
            await this.update(op.collection, op.id, op.data);
          }
          break;
        case 'delete':
          if (op.id) {
            await this.delete(op.collection, op.id);
          }
          break;
      }
    }
  }
}

export default FirebaseMCP;
export type { FirebaseConfig, QueryParams, AggregationParams };