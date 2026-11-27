import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { companyDomainService, NormalizedCompanyDomains } from '../services/companyDomainService';
import { configService } from '../services/configService';
import { useAuth } from './AuthContext';

interface CompanyDomainContextType {
  activeDomains: string[];
  maxDomains: number;
  freeDomainsLimit: number;
  price: number;
  razorpayKey: string;
  isLoading: boolean;
  hasLoaded: boolean;
  error: string | null;
  refreshDomains: () => Promise<NormalizedCompanyDomains | null>;
  isDomainActive: (domainId: string) => boolean;
  canAddMore: boolean;
  remainingSlots: number;
  isNextDomainFree: boolean;
  freeSlotsRemaining: number;
}

const CompanyDomainContext = createContext<CompanyDomainContextType | undefined>(undefined);

export const CompanyDomainProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role } = useAuth();
  const [activeDomains, setActiveDomains] = useState<string[]>([]);
  const [maxDomains, setMaxDomains] = useState<number>(configService.getCompanyMaxDomains());
  const [freeDomainsLimit, setFreeDomainsLimit] = useState<number>(0);
  const [price, setPrice] = useState<number>(configService.getPrices().company_domain_price || 1);
  const [razorpayKey, setRazorpayKey] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadDomains = useCallback(async (): Promise<NormalizedCompanyDomains | null> => {
    if (role !== 'company') {
      setIsLoading(false);
      return null;
    }

    try {
      setError(null);
      const data = await companyDomainService.getCompanyDomains();
      setActiveDomains(data.activeDomains);
      setMaxDomains(Math.max(data.maxDomains || 0, configService.getCompanyMaxDomains()));
      setFreeDomainsLimit(0); // Strictly no free domains for companies
      setPrice(data.price || configService.getPrices().company_domain_price || 1);
      setRazorpayKey(data.razorpayKey);
      setHasLoaded(true);
      return data;
    } catch (err: any) {
      console.warn('Failed to load company domains:', err);
      setError(err.message || 'Unable to load company hiring domains.');
      setHasLoaded(true);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadDomains();
  }, [loadDomains, user?.id]);

  const refreshDomains = async () => {
    return await loadDomains();
  };

  const isDomainActive = useCallback(
    (domainId: string) => {
      const target = domainId.toLowerCase();
      return activeDomains.some((d) => d.toLowerCase() === target);
    },
    [activeDomains]
  );

  const canAddMore = activeDomains.length < maxDomains;
  const remainingSlots = Math.max(0, maxDomains - activeDomains.length);

  return (
    <CompanyDomainContext.Provider
      value={{
        activeDomains,
        maxDomains,
        freeDomainsLimit,
        price,
        razorpayKey,
        isLoading,
        hasLoaded,
        error,
        refreshDomains,
        isDomainActive,
        canAddMore,
        remainingSlots,
        isNextDomainFree: false,
        freeSlotsRemaining: 0,
      }}
    >
      {children}
    </CompanyDomainContext.Provider>
  );
};

export const useCompanyDomains = (): CompanyDomainContextType => {
  const context = useContext(CompanyDomainContext);
  if (!context) {
    throw new Error('useCompanyDomains must be used within a CompanyDomainProvider');
  }
  return context;
};
