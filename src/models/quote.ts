import type { DistributionId } from "./distributions";

export type QuoteStatus = "borrador" | "enviada" | "confirmada";

export interface QuoteLine {
  id: string;                 
  itemId: string;            
  nameSnapshot: string;      
  unitPriceSnapshot: number;  
  qty: number;               
}

export interface QuoteSection {
  distributionId: DistributionId;
  distributionName: string;  
  lines: QuoteLine[];
}

export interface Quote {
  id: string;            
  quoteNumber: number;   
  clientName: string;
  clientContact?: string;
  eventDate?: string;    
  status: QuoteStatus;

  laborCost: number;    
  discount: number;      
  sections: QuoteSection[];

  createdAt: string;   
  updatedAt: string;    
}