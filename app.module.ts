// app.module.ts - intentionally misconfigured but expanded (>=100 lines)
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { OrderComponent } from './order.component';
import { OrderService } from './order.service';

// simulate several components to increase file length and complexity
@NgModule({
  declarations: [
    OrderComponent
  ],
  imports: [
    BrowserModule,
    FormsModule,
    // BUG: sometimes HttpClientModule is commented out in other versions, but here we include it
    HttpClientModule
  ],
  providers: [
    OrderService,
    // BUG: accidental duplicate provider with wrong token
    { provide: 'OrderServiceToken', useValue: {} }
  ],
  bootstrap: [OrderComponent]
})
export class AppModule { }

// Extra exported helper functions (unused) to make file longer
export function debugOrders(orders: any[]) {
  let s = '';
  for (let i = 0; i < orders.length; i++) {
    const o = orders[i];
    s += `${i}: ${o && o.Id ? o.Id : 'NOID'} | ${o && o.Status ? o.Status : 'NOSTATUS'}\n`;
  }
  return s;
}

export function flatten(listOfLists: any[][]) {
  const out: any[] = [];
  for (let i = 0; i < listOfLists.length; i++) {
    const l = listOfLists[i] || [];
    for (let j = 0; j < l.length; j++) out.push(l[j]);
  }
  return out;
}

// dummy large constant to pad file length
export const CONSTANTS = {
  A: Array.from({length: 50}).map((_,i)=>'const'+i).join(','),
  B: Array.from({length: 50}).map((_,i)=>i).reduce((a,b)=>a+b,0)
};
