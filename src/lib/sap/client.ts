import {
  type SapCredentials,
  type SapLoginResponse,
  type SapODataResponse,
  type SapItem,
  type SapInvoice,
  type SapPurchaseInvoice,
  type SapCreditNote,
  type SapSpecialPrice,
  SapAuthError,
  SapApiError,
} from './types'

// ─── SAP Business One Service Layer Client ──────────────────────────────────

export class SapB1Client {
  private host: string
  private companyDB: string
  private username: string
  private password: string
  private sessionId: string | null = null

  constructor(credentials: SapCredentials) {
    this.host = credentials.host.replace(/\/$/, '')
    this.companyDB = credentials.companyDB
    this.username = credentials.username
    this.password = credentials.password
  }

  // ─── Authentication ─────────────────────────────────────────────────────

  async login(): Promise<string> {
    const url = `${this.host}/b1s/v1/Login`

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          CompanyDB: this.companyDB,
          UserName: this.username,
          Password: this.password,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (!res.ok) {
        const errorBody = await res.text().catch(() => '')
        throw new SapAuthError(
          `SAP login failed (${res.status}): ${errorBody || res.statusText}`
        )
      }

      const data: SapLoginResponse = await res.json()
      this.sessionId = data.SessionId

      return data.SessionId
    } catch (err) {
      clearTimeout(timeout)
      if (err instanceof SapAuthError) throw err
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new SapAuthError('SAP server connection timed out')
      }
      throw new SapAuthError(`Cannot reach SAP server: ${(err as Error).message}`)
    }
  }

  async logout(): Promise<void> {
    if (!this.sessionId) return

    try {
      await fetch(`${this.host}/b1s/v1/Logout`, {
        method: 'POST',
        headers: { Cookie: `B1SESSION=${this.sessionId}` },
      })
    } catch {
      // Ignore logout errors
    } finally {
      this.sessionId = null
    }
  }

  // ─── Generic request with auto-retry on session expiry ────────────────

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    retried = false,
  ): Promise<T> {
    if (!this.sessionId) {
      await this.login()
    }

    const url = `${this.host}${path}`

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: `B1SESSION=${this.sessionId}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    // Session expired — re-login once and retry
    if (res.status === 401 && !retried) {
      await this.login()
      return this.request<T>(method, path, body, true)
    }

    if (!res.ok) {
      let errorMessage = res.statusText
      try {
        const errJson = await res.json()
        errorMessage = errJson?.error?.message?.value ?? errorMessage
      } catch {
        // Use statusText
      }
      throw new SapApiError(errorMessage, res.status)
    }

    return res.json() as Promise<T>
  }

  // ─── Paginated fetch helper ───────────────────────────────────────────

  private async fetchAll<T>(
    path: string,
    maxPages = 100,
  ): Promise<T[]> {
    const results: T[] = []
    let currentPath = path
    let page = 0

    while (currentPath && page < maxPages) {
      const data = await this.request<SapODataResponse<T>>('GET', currentPath)
      results.push(...data.value)

      if (data['odata.nextLink']) {
        // SAP returns relative next links
        currentPath = data['odata.nextLink'].startsWith('/')
          ? data['odata.nextLink']
          : `/b1s/v1/${data['odata.nextLink']}`
      } else {
        break
      }

      page++
    }

    return results
  }

  // ─── Data fetching methods ────────────────────────────────────────────

  async getItems(): Promise<SapItem[]> {
    // Include cost fields so the margin-aware reco engine can compute real
    // margin on every SAP-synced product. Different B1 versions expose
    // different cost fields depending on valuation method — we request all
    // three and the sync picks the first non-null one.
    const select = '$select=ItemCode,ItemName,BarCode,ItemPrices,ItemWarehouseInfoCollection,AvgStdPrice,ItemCost,LastPurchasePrice'
    const filter = "$filter=ItemType eq 'itItems' and Valid eq 'tYES'"
    return this.fetchAll<SapItem>(`/b1s/v1/Items?${select}&${filter}`)
  }

  async getInvoices(dateFrom: string): Promise<SapInvoice[]> {
    const select = '$select=DocEntry,DocDate,DocumentLines'
    const filter = `$filter=DocDate ge '${dateFrom}'`
    return this.fetchAll<SapInvoice>(`/b1s/v1/Invoices?${select}&${filter}`)
  }

  async getPurchaseInvoices(dateFrom: string): Promise<SapPurchaseInvoice[]> {
    const select = '$select=DocEntry,DocDate,CardName,DocumentLines'
    const filter = `$filter=DocDate ge '${dateFrom}'`
    return this.fetchAll<SapPurchaseInvoice>(`/b1s/v1/PurchaseInvoices?${select}&${filter}`)
  }

  async getCreditNotes(dateFrom: string): Promise<SapCreditNote[]> {
    const select = '$select=DocEntry,DocDate,DocumentLines'
    const filter = `$filter=DocDate ge '${dateFrom}'`
    return this.fetchAll<SapCreditNote>(`/b1s/v1/CreditNotes?${select}&${filter}`)
  }

  async getSpecialPrices(): Promise<SapSpecialPrice[]> {
    return this.fetchAll<SapSpecialPrice>(`/b1s/v1/SpecialPrices?$select=ItemCode,CardCode,CardName,SpecialPriceDataAreas,SpecialPriceQuantityAreas`)
  }

  // ─── Write-back: update an Item's sale price on the given price list ──
  //
  // SAP B1 stores prices per price list. We update the first price list
  // (typically "Sale Price", PriceList=1). Returns 204 No Content on success.
  //
  // IMPORTANT: This is an irreversible write on the customer's ERP. Callers
  // should always persist the old price locally BEFORE invoking this in case
  // we need to rollback on failure of a downstream step.
  async updateItemPrice(
    itemCode: string,
    newPrice: number,
    priceList = 1,
  ): Promise<void> {
    if (!itemCode) throw new SapApiError('updateItemPrice: itemCode is required', 400)
    if (!Number.isFinite(newPrice) || newPrice <= 0) {
      throw new SapApiError(`updateItemPrice: invalid price ${newPrice}`, 400)
    }

    // SAP B1 uses PATCH on /b1s/v1/Items('ItemCode') and only sends changed
    // fields. Here we patch ItemPrices with a single-entry array — SAP merges
    // it with the existing price list (it does not replace all price lists).
    await this.request<unknown>(
      'PATCH',
      `/b1s/v1/Items('${encodeURIComponent(itemCode)}')`,
      {
        ItemPrices: [
          { PriceList: priceList, Price: newPrice },
        ],
      },
    )
  }

  // ─── Test connection ──────────────────────────────────────────────────

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      await this.login()
      await this.logout()
      return { success: true }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      }
    }
  }

  // ─── Getters ──────────────────────────────────────────────────────────

  getSessionId(): string | null {
    return this.sessionId
  }

  setSessionId(id: string): void {
    this.sessionId = id
  }
}
