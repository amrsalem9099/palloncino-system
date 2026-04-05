// ==============================================================
// Quotation Interfaces (QuotationStatus removed — schema uses isFinal boolean)
// ==============================================================

export interface QuotationLineData {
  id: string;
  quotationId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  itemNameSnapshot: string;
}

export interface QuotationData {
  id: string;
  orderId: string;
  isFinal: boolean;
  subtotal: number;
  discount: number;
  total: number;
  notes?: string;
  validUntil?: Date;
  lines: ReadonlyArray<QuotationLineData>;
  createdAt: Date;
  updatedAt: Date;
}
