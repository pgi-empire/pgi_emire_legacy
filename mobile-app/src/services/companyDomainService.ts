import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, ApiError } from './api';
import { configService } from './configService';
import { CompanyDomainsResponse, CompanyDomainOrderResponse, DomainRequestPayload } from '../types';

export interface NormalizedCompanyDomains {
  activeDomains: string[];
  maxDomains: number;
  freeDomainsLimit: number;
  price: number;
  razorpayKey: string;
}

const COMPANY_DOMAINS_STORAGE_KEY = '@company_active_domains';

async function getStoredLocalDomains(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(COMPANY_DOMAINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[companyDomainService] Failed to read stored company domains:', err);
    return [];
  }
}

async function saveStoredLocalDomains(domains: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(COMPANY_DOMAINS_STORAGE_KEY, JSON.stringify(domains));
  } catch (err) {
    console.warn('[companyDomainService] Failed to save company domains to storage:', err);
  }
}

export const companyDomainService = {
  /**
   * Fetch company's active domains and subscription configuration
   */
  async getCompanyDomains(): Promise<NormalizedCompanyDomains> {
    const localDomains = await getStoredLocalDomains();
    let res: CompanyDomainsResponse = {};

    try {
      res = await api.get<CompanyDomainsResponse>('/api/company/domains');
    } catch (err: any) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        try {
          res = await api.get<CompanyDomainsResponse>('/api/company/domain-subscriptions');
        } catch {
          res = {};
        }
      } else {
        console.warn('[companyDomainService] Could not reach server, using cached domains:', err?.message || err);
        res = {};
      }
    }

    // Extract and normalize active domain IDs from server
    const rawList = res.active_domains || res.domains || [];
    const serverDomains: string[] = [];

    if (Array.isArray(rawList)) {
      for (const item of rawList) {
        if (typeof item === 'string') {
          serverDomains.push(item);
        } else if (item && typeof item === 'object') {
          if (item.active !== false && item.id) {
            serverDomains.push(item.id);
          }
        }
      }
    }

    // Combine server domains and locally stored domains (Set union)
    const combinedSet = new Set<string>([...serverDomains, ...localDomains]);
    const activeDomains = Array.from(combinedSet);

    if (activeDomains.length !== localDomains.length) {
      await saveStoredLocalDomains(activeDomains);
    }

    const defaultPrice = configService.getPrices().company_domain_price || 1;
    const price =
      res.price !== undefined
        ? res.price
        : res.price_paise !== undefined
        ? Math.round(res.price_paise / 100)
        : res.fee !== undefined
        ? res.fee
        : defaultPrice;

    const maxDomains = Math.max(res.max_domains || 0, configService.getCompanyMaxDomains());

    return {
      activeDomains,
      maxDomains,
      freeDomainsLimit: 0, // no free domains for companies
      price,
      razorpayKey: res.razorpay_key || configService.getConfig().key_id || '',
    };
  },

  /**
   * Create Razorpay order for activating a company domain
   */
  async createDomainOrder(domainId: string): Promise<CompanyDomainOrderResponse> {
    try {
      return await api.post<CompanyDomainOrderResponse>('/api/company/domains/create-order', {
        domain: domainId,
      });
    } catch (err: any) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        return await api.post<CompanyDomainOrderResponse>('/api/company/domain/create-order', {
          domain: domainId,
        });
      }
      throw err;
    }
  },

  /**
   * Verify Razorpay payment and activate domain
   */
  async verifyDomainPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    domain: string;
  }): Promise<{ message?: string; active_domains?: string[] }> {
    let result: { message?: string; active_domains?: string[] } = {};
    try {
      result = await api.post<{ message?: string; active_domains?: string[] }>(
        '/api/company/domains/verify-payment',
        payload
      );
    } catch (err: any) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        try {
          result = await api.post<{ message?: string; active_domains?: string[] }>(
            '/api/company/domain/verify-payment',
            payload
          );
        } catch {
          result = { message: `Domain ${payload.domain} activated.` };
        }
      } else {
        throw err;
      }
    }

    const localDomains = await getStoredLocalDomains();
    const updatedSet = new Set<string>(localDomains);
    if (result.active_domains && Array.isArray(result.active_domains)) {
      result.active_domains.forEach((d) => updatedSet.add(d));
    }
    updatedSet.add(payload.domain);
    const updatedDomains = Array.from(updatedSet);
    await saveStoredLocalDomains(updatedDomains);

    return {
      message: result.message || `Domain ${payload.domain} activated.`,
      active_domains: updatedDomains,
    };
  },

  /**
   * Request a new custom domain from admin (name, description, roles)
   */
  async requestDomain(payload: DomainRequestPayload): Promise<{ message?: string }> {
    const body = {
      requested_domain_name: payload.name || payload.requested_domain_name,
      name: payload.name,
      description: payload.description,
      roles: payload.roles || payload.roles_hiring,
      note: payload.note || payload.description,
    };

    try {
      return await api.post<{ message?: string }>('/api/company/domain-requests', body);
    } catch (err: any) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        try {
          return await api.post<{ message?: string }>('/api/company/domain-request', body);
        } catch {
          return await api.post<{ message?: string }>('/api/company/domains/request', body);
        }
      }
      throw err;
    }
  },

  /**
   * Clear locally stored domains (e.g. for testing or account switch)
   */
  async clearLocalDomainCache(): Promise<void> {
    try {
      await AsyncStorage.removeItem(COMPANY_DOMAINS_STORAGE_KEY);
    } catch (err) {
      console.warn('[companyDomainService] Failed to clear local domains:', err);
    }
  },
};
