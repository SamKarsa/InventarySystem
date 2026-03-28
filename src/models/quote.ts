export type QuoteStatus = "borrador" | "enviada" | "confirmada" | "finalizada";

export interface QuoteLine {
  id: string;
  itemId: string;
  nameSnapshot: string;
  unitPriceSnapshot: number;
  qty: number;
}

export interface QuoteSection {
  distributionId: string;    
  distributionName: string;
  lines: QuoteLine[];
}

export interface Quote {
  id: string;
  quoteNumber: number;
  clientName: string;
  clientContact?: string;
  eventDate?: string;
  eventType?: string;
  description?: string;
  status: QuoteStatus;

  laborCost: number;
  discount: number;
  sections: QuoteSection[];

  createdAt: string;
  updatedAt: string;
}