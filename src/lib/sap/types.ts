// ─── SAP B1 Service Layer types ──────────────────────────────────────────────

export interface SapCredentials {
  host: string
  companyDB: string
  username: string
  password: string
}

// ─── SAP API response types ─────────────────────────────────────────────────

export interface SapLoginResponse {
  SessionId: string
}

export interface SapODataResponse<T> {
  value: T[]
  'odata.nextLink'?: string
}

export interface SapItemPrice {
  PriceList: number
  Price: number
  Currency: string
}

export interface SapItemWarehouse {
  WarehouseCode: string
  InStock: number
  Committed: number
  Ordered: number
}

export interface SapItem {
  ItemCode: string
  ItemName: string
  BarCode: string | null
  ItemPrices: SapItemPrice[]
  ItemWarehouseInfoCollection: SapItemWarehouse[]
  // Cost fields — availability depends on B1 version and item valuation method
  AvgStdPrice?: number // Moving-average cost across warehouses
  ItemCost?: number    // Standard cost (if valuation method = Standard)
  LastPurchasePrice?: number // Last known purchase price
}

export interface SapInvoiceLine {
  ItemCode: string
  Quantity: number
  Price: number
  LineTotal: number
}

export interface SapInvoice {
  DocEntry: number
  DocDate: string
  DocumentLines: SapInvoiceLine[]
}

// ─── Mapped types for PriceLoop ─────────────────────────────────────────────

export interface SapMappedProduct {
  sap_item_code: string
  name: string
  ean: string | null
  our_price: number
  cost_price: number | null
  stock_quantity: number
}

export interface SapMappedSale {
  sku: string
  date: string
  qty_sold: number
  source: 'sap'
}

// ─── Purchase / Credit / Special Price types ──────────────────────────────

export interface SapPurchaseInvoice {
  DocEntry: number
  DocDate: string
  CardName: string // Supplier name
  DocumentLines: Array<{
    ItemCode: string
    Quantity: number
    Price: number
    LineTotal: number
  }>
}

export interface SapCreditNote {
  DocEntry: number
  DocDate: string
  DocumentLines: Array<{
    ItemCode: string
    Quantity: number
    LineTotal: number
  }>
}

export interface SapSpecialPrice {
  ItemCode: string
  CardCode: string
  CardName: string
  SpecialPriceDataAreas: Array<{
    PriceListNo: number
    SpecialPrice: number
    AutoUpdate: string
  }>
  SpecialPriceQuantityAreas: Array<{
    Quantity: number
    SPPrice: number
  }>
}

// ─── Sync result ────────────────────────────────────────────────────────────

export interface SapSyncResult {
  products: { synced: number; skipped: number }
  sales: { synced: number; skipped: number }
  purchases: { synced: number; skipped: number }
  creditNotes: { synced: number; skipped: number }
  specialPrices: { synced: number; skipped: number }
}

// ─── Errors ─────────────────────────────────────────────────────────────────

export class SapAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SapAuthError'
  }
}

export class SapApiError extends Error {
  public statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'SapApiError'
    this.statusCode = statusCode
  }
}
