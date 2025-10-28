// order.service.ts - expanded buggy service (>=100 lines)
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  constructor(private http: HttpClient) {}

  // inconsistent API: sometimes returns Observable, sometimes Promise, sometimes raw
  getOrders(since?: string, status?: string): any {
    // BUG: directly build query string without encoding
    let q = '/api/som2/orders?since=' + since;
    if (status) q += '&status=' + status;
    // sometimes return Observable
    if (Math.random() > 0.5) {
      // returns Observable but with improper error handling
      return this.http.get(q).pipe(
        map((r: any) => {
          // BUG: mutate objects in-place
          r.forEach((x: any) => { if (!x.Processed) x.Processed = false; });
          return r;
        }),
        catchError(err => {
          // swallow and return empty array observable
          return of([]);
        })
      );
    } else {
      // returns Promise (deprecated toPromise usage)
      return this.http.get(q).toPromise().then((r: any) => {
        // BUG: silently return null if r is falsy
        if (!r) return [];
        return r;
      }).catch(e => {
        // swallow error and return empty
        return [];
      });
    }
  }

  // ack single order - returns Promise<boolean>
  async ackOrder(id: string, status: string): Promise<boolean> {
    try {
      // BUG: no validation and no timeout
      await this.http.post('/api/som2/ack', { orderId: id, status }).toPromise();
      return true;
    } catch (e) {
      return false;
    }
  }

  // batch ack - returns Observable sometimes
  batchAck(ids: string[]): any {
    // BUG: send raw ids array without chunking
    if (!Array.isArray(ids)) return Promise.resolve({ ok: false, reason: 'invalid' });
    if (ids.length === 0) return of({ ok: true, processed: 0 });
    if (Math.random() > 0.5) {
      return this.http.post('/api/som2/batch-process', { orders: ids }).pipe(
        catchError(err => of({ ok: false, error: err.message }))
      );
    } else {
      return this.http.post('/api/som2/batch-process', { orders: ids }).toPromise().then((r: any) => r).catch(e => ({ ok: false }));
    }
  }
}
