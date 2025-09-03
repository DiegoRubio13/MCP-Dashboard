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

/**
 * Firebase MCP - READ ONLY VERSION
 * Solo permite hacer queries/consultas a Firebase
 * NO permite crear, actualizar o eliminar datos
 */
class FirebaseReadOnlyMCP {
  
  /**
   * Ejecuta una query de solo lectura en Firebase
   */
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

  /**
   * Obtiene un documento específico por ID (solo lectura)
   */
  async getById(collectionName: string, docId: string): Promise<DocumentData | null> {
    const doc = await adminDb.collection(collectionName).doc(docId).get();
    
    if (!doc.exists) {
      return null;
    }

    return {
      id: doc.id,
      ...doc.data()
    };
  }

  /**
   * Cuenta documentos en una colección
   */
  async count(collectionName: string, filters?: QueryParams['filters']): Promise<number> {
    let query = adminDb.collection(collectionName);

    if (filters) {
      filters.forEach(filter => {
        query = query.where(filter.field, filter.operator as any, filter.value);
      });
    }

    const snapshot = await query.get();
    return snapshot.size;
  }

  /**
   * Ejecuta agregaciones en los datos (solo lectura)
   */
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

  /**
   * Lista todas las colecciones disponibles (solo lectura)
   */
  async listCollections(): Promise<string[]> {
    const collections = await adminDb.listCollections();
    return collections.map(col => col.id);
  }

  /**
   * Obtiene estadísticas básicas de una colección
   */
  async getCollectionStats(collectionName: string): Promise<{
    totalDocuments: number;
    sampleDocument?: DocumentData;
    fields: string[];
  }> {
    const snapshot = await adminDb.collection(collectionName).limit(100).get();
    const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    const fields = new Set<string>();
    docs.forEach(doc => {
      Object.keys(doc).forEach(field => fields.add(field));
    });

    return {
      totalDocuments: snapshot.size,
      sampleDocument: docs[0] || undefined,
      fields: Array.from(fields)
    };
  }

  /**
   * Busca documentos que contengan un texto específico
   */
  async search(collectionName: string, searchTerm: string, fields: string[] = []): Promise<DocumentData[]> {
    const snapshot = await adminDb.collection(collectionName).limit(1000).get();
    const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    if (fields.length === 0) {
      // Search in all string fields
      return docs.filter(doc => 
        Object.values(doc).some(value => 
          typeof value === 'string' && 
          value.toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    } else {
      // Search in specific fields
      return docs.filter(doc => 
        fields.some(field => 
          doc[field] && 
          typeof doc[field] === 'string' && 
          doc[field].toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }
  }

  // ===== MÉTODOS DESHABILITADOS =====
  // Estos métodos lanzan errores para evitar modificaciones

  async create(): Promise<never> {
    throw new Error('WRITE OPERATION DISABLED: This MCP is READ-only. Cannot create documents.');
  }

  async update(): Promise<never> {
    throw new Error('WRITE OPERATION DISABLED: This MCP is read-only. Cannot update documents.');
  }

  async delete(): Promise<never> {
    throw new Error('WRITE OPERATION DISABLED: This MCP is read-only. Cannot delete documents.');
  }

  async batchOperation(): Promise<never> {
    throw new Error('WRITE OPERATION DISABLED: This MCP is read-only. Cannot perform batch operations.');
  }

  async seedSampleData(): Promise<never> {
    throw new Error('WRITE OPERATION DISABLED: This MCP is read-only. Cannot seed data.');
  }
}

export default FirebaseReadOnlyMCP;
export type { QueryParams, AggregationParams };