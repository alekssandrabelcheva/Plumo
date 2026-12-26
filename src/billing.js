import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENTITLEMENT, LINKS, PLANS, REVENUECAT_ANDROID_KEY, REVENUECAT_IOS_KEY } from './config';
import { useAuth } from './auth';

// Two modes:
// - 'live': App Store / Google Play purchases through RevenueCat. Needs the platform key
//   and a development or store build (purchases can't complete inside Expo Go).
// - 'preview': no key yet, or running on the web. "Buying" just flips a flag on this
//   device so you can try the paid features. Nobody is charged.
const KEY = Platform.OS === 'ios' ? REVENUECAT_IOS_KEY : Platform.OS === 'android' ? REVENUECAT_ANDROID_KEY : '';
export const BILLING_MODE = KEY ? 'live' : 'preview';

const BillingCtx = createContext(null);
const previewKey = (uid) => `plumo.previewPremium.${uid}`;

let Purchases = null;
let configured = false;
function rc() {
  if (!Purchases) Purchases = require('react-native-purchases').default;
  return Purchases;
}

function activePlan(info) {
  const ent = info && info.entitlements && info.entitlements.active && info.entitlements.active[ENTITLEMENT];
  if (!ent) return null;
  return /year|annual/i.test(ent.productIdentifier || '') ? 'yearly' : 'monthly';
}

export function BillingProvider({ children }) {
  const { user } = useAuth();
  const [plan, setPlan] = useState(null); // null | 'monthly' | 'yearly'
  const [packages, setPackages] = useState({}); // live store packages by plan id
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let listener;
    (async () => {
      setReady(false);
      if (!user) {
        setPlan(null);
        if (BILLING_MODE === 'live' && configured) await rc().logOut().catch(() => {});
        setReady(true);
        return;
      }
      if (BILLING_MODE === 'live') {
        try {
          const P = rc();
          if (!configured) {
            P.configure({ apiKey: KEY, appUserID: user.id });
            configured = true;
          } else await P.logIn(user.id);
          listener = (info) => alive && setPlan(activePlan(info));
          P.addCustomerInfoUpdateListener(listener);
          const info = await P.getCustomerInfo();
          const off = await P.getOfferings();
          const cur = off && off.current;
          if (alive) {
            setPlan(activePlan(info));
            setPackages({ monthly: cur && cur.monthly, yearly: cur && cur.annual });
          }
        } catch (e) {
          // Offline or not set up yet: treat as free and keep the fallback prices.
        }
      } else {
        try {
          const raw = await AsyncStorage.getItem(previewKey(user.id));
          if (alive) setPlan(raw ? JSON.parse(raw).plan : null);
        } catch (e) {}
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
      if (listener && Purchases) Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [user && user.id]);

  // Plan details to show, using live store prices when we have them.
  const plans = useMemo(() => {
    const out = {};
    for (const id of ['monthly', 'yearly']) {
      const pkg = packages[id];
      const p = pkg && pkg.product;
      out[id] = {
        ...PLANS[id],
        price: p ? p.priceString : PLANS[id].price,
        trial: id === 'yearly' ? (p ? (p.introPrice && p.introPrice.price === 0 ? '7-day free trial' : null) : PLANS.yearly.trial) : null,
        available: BILLING_MODE === 'preview' || !!pkg,
      };
    }
    return out;
  }, [packages]);

  // Returns true when the purchase went through; false if the person cancelled.
  const purchase = useCallback(
    async (id) => {
      if (BILLING_MODE === 'live') {
        const pkg = packages[id];
        if (!pkg) throw new Error('This plan isn’t available right now.');
        try {
          const { customerInfo } = await rc().purchasePackage(pkg);
          setPlan(activePlan(customerInfo));
          return !!activePlan(customerInfo);
        } catch (e) {
          if (e && e.userCancelled) return false;
          throw new Error('The purchase didn’t go through. You haven’t been charged.');
        }
      }
      await AsyncStorage.setItem(previewKey(user.id), JSON.stringify({ plan: id, since: Date.now() }));
      setPlan(id);
      return true;
    },
    [packages, user && user.id]
  );

  const restore = useCallback(async () => {
    if (BILLING_MODE === 'live') {
      const info = await rc().restorePurchases();
      setPlan(activePlan(info));
      return !!activePlan(info);
    }
    const raw = await AsyncStorage.getItem(previewKey(user.id));
    const p = raw ? JSON.parse(raw).plan : null;
    setPlan(p);
    return !!p;
  }, [user && user.id]);

  // Preview only: lets you go back to the free plan to test it.
  const endPreview = useCallback(async () => {
    if (BILLING_MODE !== 'preview' || !user) return;
    await AsyncStorage.removeItem(previewKey(user.id));
    setPlan(null);
  }, [user && user.id]);

  const manageUrl = Platform.OS === 'android' ? LINKS.manageAndroid : LINKS.manageIOS;

  const value = useMemo(
    () => ({ premium: !!plan, plan, plans, ready, mode: BILLING_MODE, purchase, restore, endPreview, manageUrl }),
    [plan, plans, ready, purchase, restore, endPreview, manageUrl]
  );
  return <BillingCtx.Provider value={value}>{children}</BillingCtx.Provider>;
}

export function useBilling() {
  return useContext(BillingCtx);
}
