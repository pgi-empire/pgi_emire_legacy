import { useState, useRef, useCallback } from 'react';
import { NativeModules } from 'react-native';
import { api, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { showAlert } from '../context/AlertContext';

// Safe Razorpay native loader for Expo EAS builds
let RazorpayCheckout: any = null;
try {
  const RazorpayModule = require('react-native-razorpay');
  RazorpayCheckout = RazorpayModule.default || RazorpayModule;
} catch (e) {
  RazorpayCheckout = null;
}

export type PaymentPurpose = 'student_assessment' | 'company_domain' | 'retest';

export interface PaymentItem {
  domain: string;
  domainName?: string;
  description?: string;
  amount?: number;
  type?: string;
}

export interface PaymentCallbacks {
  onSuccess?: () => void | Promise<void>;
  onCancel?: () => void;
  onError?: (err: any) => void;
  onVerifyNetworkError?: () => void | Promise<void>;
}

export interface CreateOrderResponse {
  order_id?: string;
  id?: string;
  key?: string;
  key_id?: string;
  amount: number;
  currency?: string;
  domain?: string;
  type?: string;
}

export interface UsePaymentResult {
  isProcessing: boolean;
  startPayment: (
    purpose: PaymentPurpose,
    item: PaymentItem,
    callbacks?: PaymentCallbacks
  ) => Promise<boolean>;
}

/**
 * Checks whether the domain is already unlocked on the server via access endpoints.
 * Used when a network failure occurs during payment verification.
 */
async function checkAccessStatus(purpose: PaymentPurpose, domain: string): Promise<boolean> {
  const normalizedDomain = domain.toLowerCase();
  try {
    if (purpose === 'company_domain') {
      const res = await api.get<any>('/api/company/domains');
      const activeList = res?.active_domains || res?.domains || [];
      return activeList.some((d: any) => {
        const id = typeof d === 'string' ? d : d?.id;
        return String(id).toLowerCase() === normalizedDomain;
      });
    } else {
      // Student assessment access
      let res: any;
      try {
        res = await api.get<any>('/api/student/assessment-access');
      } catch {
        res = await api.get<any>('/api/student/assessment/access');
      }
      const domainStatus = res?.access_map?.[domain]?.status || res?.access_map?.[normalizedDomain]?.status;
      return domainStatus === 'unlocked' || domainStatus === 'free_used' || domainStatus === 'free_available';
    }
  } catch (checkErr) {
    console.warn('[usePayment] Access check error:', checkErr);
    return false;
  }
}

/**
 * Shared Payment Hook for Expo React Native.
 * Unifies order creation, native Razorpay Checkout presentation, server-side signature verification,
 * double-tap prevention, and network recovery flows.
 */
export const usePayment = (): UsePaymentResult => {
  const { user } = useAuth();
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const isProcessingRef = useRef<boolean>(false);

  const startPayment = useCallback(
    async (
      purpose: PaymentPurpose,
      item: PaymentItem,
      callbacks?: PaymentCallbacks
    ): Promise<boolean> => {
      // 1. Prevent double taps / concurrent payments
      if (isProcessingRef.current) {
        console.log('[usePayment] Payment already in progress, ignoring duplicate tap.');
        return false;
      }

      isProcessingRef.current = true;
      setIsProcessing(true);

      try {
        // 2. Validate native Razorpay availability (EAS build vs Expo Go)
        if (
          !RazorpayCheckout ||
          typeof RazorpayCheckout.open !== 'function' ||
          !NativeModules.RNRazorpayCheckout
        ) {
          showAlert({
            title: 'Native Payments Unavailable',
            message:
              'Razorpay native module is not linked in Expo Go. Please run this on a standalone APK/AAB or EAS development build.',
            type: 'info',
          });
          return false;
        }

        // 3. Step 1: Create Order via server API (keys are retrieved dynamically, never hardcoded)
        let orderRes: CreateOrderResponse;
        if (purpose === 'company_domain') {
          orderRes = await api.post<CreateOrderResponse>('/api/company/domains/create-order', {
            domain: item.domain,
          });
        } else {
          // student_assessment or retest
          orderRes = await api.post<CreateOrderResponse>('/api/student/assessment/create-order', {
            domain: item.domain,
            type: item.type || (purpose === 'retest' ? 'retest' : 'domain_unlock'),
          });
        }

        const orderId = orderRes.order_id || orderRes.id;
        const razorpayKey = orderRes.key || orderRes.key_id;

        if (!orderId || !razorpayKey) {
          throw new Error('Server did not return a valid payment order or gateway key.');
        }

        // 4. Step 2: Open native Razorpay Checkout
        const checkoutOptions = {
          description:
            item.description ||
            (purpose === 'company_domain'
              ? `Hiring Domain - ${item.domainName || item.domain}`
              : `Assessment Unlock - ${item.domainName || item.domain}`),
          image: 'https://jobportal.plantgreeninertia.com/assets/pgi%20logo.png',
          currency: orderRes.currency || 'INR',
          key: razorpayKey,
          amount: orderRes.amount,
          name: 'Plant Green Inertia',
          order_id: orderId,
          prefill: {
            email: user?.email || '',
            contact: user?.mobile_number || '',
            name: user?.company_name || user?.full_name || '',
          },
          theme: {
            color: purpose === 'company_domain' ? '#006c49' : '#14532d',
          },
        };

        let paymentResult: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        };

        try {
          paymentResult = await RazorpayCheckout.open(checkoutOptions);
        } catch (razorpayError: any) {
          // 5. Handle user cancellation vs payment failure
          const errorCode = razorpayError?.code;
          const desc = String(razorpayError?.description || '').toLowerCase();

          // Code 0 or Code 2 represents user dismissal or back-button press
          const isCancelled =
            errorCode === 0 ||
            errorCode === 2 ||
            desc.includes('cancelled') ||
            desc.includes('dismissed') ||
            desc.includes('back');

          if (isCancelled) {
            console.log('[usePayment] User dismissed Razorpay checkout (code:', errorCode, ')');
            callbacks?.onCancel?.();
            return false;
          }

          // Payment failure (declined, insufficient balance, etc.)
          console.warn('[usePayment] Razorpay transaction failed:', razorpayError);
          const errDetail =
            razorpayError?.error?.description ||
            razorpayError?.description ||
            razorpayError?.message ||
            'Your payment was not completed. Please try again.';
          showAlert({
            title: 'Payment Incomplete',
            message: errDetail,
            type: 'info',
          });
          callbacks?.onError?.(razorpayError);
          return false;
        }

        // 6. Step 3: Verify Payment Server-Side
        // UI is unlocked ONLY after the server cryptographically verifies the HMAC signature
        try {
          if (purpose === 'company_domain') {
            await api.post('/api/company/domains/verify-payment', {
              razorpay_order_id: paymentResult.razorpay_order_id || orderId,
              razorpay_payment_id: paymentResult.razorpay_payment_id,
              razorpay_signature: paymentResult.razorpay_signature,
              domain: item.domain,
            });
          } else {
            await api.post('/api/student/assessment/verify-payment', {
              razorpay_order_id: paymentResult.razorpay_order_id || orderId,
              razorpay_payment_id: paymentResult.razorpay_payment_id,
              razorpay_signature: paymentResult.razorpay_signature,
              domain: item.domain,
              type: item.type || 'domain_unlock',
            });
          }

          // Verification confirmed by server: Unlock UI
          if (callbacks?.onSuccess) {
            await callbacks.onSuccess();
          }

          showAlert({
            title: purpose === 'company_domain' ? 'Domain Activated' : 'Domain Unlocked',
            message:
              purpose === 'company_domain'
                ? `${item.domainName || item.domain} is now active for your company account.`
                : `${item.domainName || item.domain} is now unlocked. You can take the assessment on your laptop.`,
            type: 'success',
          });

          return true;
        } catch (verifyError: any) {
          console.warn('[usePayment] Verification endpoint error:', verifyError);

          // Check if error is network-related (timeout, connection lost, status 0)
          const isNetworkError =
            (verifyError instanceof ApiError && verifyError.status === 0) ||
            verifyError?.message?.toLowerCase().includes('network') ||
            verifyError?.message?.toLowerCase().includes('timeout') ||
            verifyError?.name === 'AbortError';

          if (isNetworkError) {
            // Network failure during verify: the payment was charged, and webhook may have unlocked it
            showAlert({
              title: 'Payment received? Refresh status',
              message:
                'We could not reach the server to confirm verification immediately due to a network interruption. If your account was charged, our server webhook may have already processed and unlocked your domain.',
              type: 'info',
              buttons: [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Refresh Status',
                  style: 'default',
                  onPress: async () => {
                    const isUnlocked = await checkAccessStatus(purpose, item.domain);
                    if (isUnlocked) {
                      if (callbacks?.onSuccess) {
                        await callbacks.onSuccess();
                      }
                      showAlert({
                        title: 'Access Confirmed',
                        message: `Payment confirmed. ${item.domainName || item.domain} is now unlocked.`,
                        type: 'success',
                      });
                    } else {
                      if (callbacks?.onVerifyNetworkError) {
                        await callbacks.onVerifyNetworkError();
                      }
                      showAlert({
                        title: 'Status Pending',
                        message:
                          'Your transaction is still being processed by the server. Please pull down to refresh in a few moments.',
                        type: 'info',
                      });
                    }
                  },
                },
              ],
            });
            return false;
          }

          // Definite verification rejection (e.g., bad signature or 400)
          showAlert({
            title: 'Verification Failed',
            message:
              verifyError.message ||
              'Payment verification failed on the server. Please contact support if your account was charged.',
            type: 'error',
          });
          callbacks?.onError?.(verifyError);
          return false;
        }
      } catch (err: any) {
        console.warn('[usePayment] Order initialization error:', err);
        showAlert({
          title: 'Payment Error',
          message: err.message || 'Could not initiate payment order. Please check your connection and try again.',
          type: 'error',
        });
        callbacks?.onError?.(err);
        return false;
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [user]
  );

  return {
    isProcessing,
    startPayment,
  };
};
