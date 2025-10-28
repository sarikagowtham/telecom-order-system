// order.component.ts - expanded buggy Angular component with >=100 lines
import { Component, OnInit, OnDestroy } from '@angular/core';
import { OrderService } from './order.service';
import { Subscription, Observable } from 'rxjs';

@Component({
  selector: 'app-order',
  template: `
  <div>
    <h1>Telecom Orders (SOM2)</h1>
    <div>
      <label>Since: <input [(ngModel)]="since" /></label>
      <label>Status: <input [(ngModel)]="status" /></label>
      <button (click)="load()">Load</button>
      <button (click)="batchAck()">Batch Ack</button>
    </div>
    <div *ngIf="loading">Loading... (this may hang)</div>
    <ul>
      <li *ngFor="let o of orders">
        {{o.Id}} - {{o.Status}} - <button (click)="ack(o.Id)">Ack</button>
      </li>
    </ul>
    <div>
      <pre>{{ debug }}</pre>
    </div>
  </div>
  `
})
export class OrderComponent implements OnInit, OnDestroy {
  orders: any[] = [];
  loading = false;
  since = '2025-01-01';
  status = '';
  sub: Subscription | undefined;
  debug = '';

  constructor(private service: OrderService) {}

  ngOnInit() {
    // BUG: calling load immediately may create multiple concurrent requests
    this.load();
  }

  async load() {
    this.loading = true;
    this.debug += '\nCalling service.getOrders (may return Promise or Observable)';
    try {
      // BUG: service.getOrders may return a Promise; we try to treat it as Observable or await depending on typeof
      const res = this.service.getOrders(this.since, this.status);
      // if it's a promise-like object
      if (res && typeof res.then === 'function') {
        const data = await res;
        this.orders = data;
      } else if (res && typeof res.subscribe === 'function') {
        // treat as Observable
        this.sub = res.subscribe((data: any) => {
          this.orders = data;
        }, (err: any) => {
          console.error('Observable error', err);
        });
      } else {
        // unexpected type: assign directly (bug)
        this.orders = res;
      }
    } catch (e) {
      console.error('Load failed', e);
      this.debug += '\nLoad failed: ' + (e && e.message ? e.message : e);
    } finally {
      this.loading = false;
    }
  }

  async ack(id: string) {
    // naive immediate UI update then network call (optimistic) without rollback
    const idx = this.orders.findIndex(o => o.Id === id);
    if (idx >= 0) {
      this.orders[idx].Status = 'ACK_PENDING';
    }
    const ok = await this.service.ackOrder(id, 'ACKED');
    if (!ok) {
      // BUG: no rollback or user notification beyond console
      console.warn('ack failed for', id);
    } else {
      if (idx >= 0) this.orders[idx].Status = 'ACKED';
    }
  }

  async batchAck() {
    // BUG: builds list of IDs from orders but may include undefineds and sends large payloads
    const ids = this.orders.map(o => o.Id);
    // send as-is, service may not handle large arrays
    const res = await this.service.batchAck(ids);
    this.debug += '\nbatchAck result: ' + JSON.stringify(res);
  }

  ngOnDestroy() {
    // BUG: not checking before unsubscribe
    try {
      this.sub.unsubscribe();
    } catch (e) {
      // ignore
    }
  }
}
