import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import AmountKeypad from '../components/AmountKeypad';
import TapAnimation from '../components/TapAnimation';
import {
  PaymentState,
  ProgressEvent,
  startSoftPosPayment,
} from '../services/payment';
import {useMerchantStore} from '../state/merchant';

function koboToNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG');
}

export default function AcceptPaymentScreen(): React.JSX.Element {
  const [screen, setScreen] = useState<PaymentState>('IDLE');
  const [amountNaira, setAmountNaira] = useState(0);
  const [txRef, setTxRef] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [paidAmountKobo, setPaidAmountKobo] = useState(0);

  const addSale = useMerchantStore(s => s.addSaleKobo);
  const merchantPhone = useMerchantStore(s => s.merchant?.phone ?? '');
  const receiptTimer = useRef<ReturnType<typeof setTimeout>>();

  // Auto-return to IDLE 8 seconds after reaching RECEIPT
  useEffect(() => {
    if (screen === 'RECEIPT') {
      receiptTimer.current = setTimeout(() => setScreen('IDLE'), 8000);
    }
    return () => clearTimeout(receiptTimer.current);
  }, [screen]);

  const handleProgress = useCallback((e: ProgressEvent) => {
    setScreen(e.state);
    if (e.txRef) {setTxRef(e.txRef);}
    if (e.checkoutUrl) {setCheckoutUrl(e.checkoutUrl);}
    if (e.error) {setErrorMsg(e.error);}
    if (e.state === 'SUCCESS' && e.amountKobo) {
      setPaidAmountKobo(e.amountKobo);
      addSale(e.amountKobo);
      // Move to RECEIPT after brief SUCCESS display
      setTimeout(() => setScreen('RECEIPT'), 1500);
    }
  }, [addSale]);

  function handleCharge() {
    if (amountNaira <= 0) {return;}
    const amountKobo = Math.round(amountNaira * 100);
    startSoftPosPayment(amountKobo, handleProgress, merchantPhone);
  }

  function handleRetry() {
    setScreen('AMOUNT_ENTRY');
    setErrorMsg('');
    setCheckoutUrl('');
    setTxRef('');
  }

  function handleDone() {
    setScreen('IDLE');
    setAmountNaira(0);
    setCheckoutUrl('');
    setTxRef('');
    setPaidAmountKobo(0);
  }

  // ── IDLE ──────────────────────────────────────────────────────────────────
  if (screen === 'IDLE') {
    return (
      <View style={styles.container}>
        <Text style={styles.screenTitle}>Accept Payment</Text>
        <View style={styles.idleCenter}>
          <Text style={styles.idleIcon}>$</Text>
          <Text style={styles.idleText}>Ready to accept payments</Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => setScreen('AMOUNT_ENTRY')}>
            <Text style={styles.primaryBtnText}>Start Payment</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── AMOUNT_ENTRY ──────────────────────────────────────────────────────────
  if (screen === 'AMOUNT_ENTRY') {
    return (
      <View style={styles.container}>
        <Text style={styles.screenTitle}>Enter Amount</Text>
        <AmountKeypad amountNaira={amountNaira} onChange={setAmountNaira} />
        <View style={styles.bottomRow}>
          <TouchableOpacity style={styles.cancelBtn} onPress={handleDone}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chargeBtn, amountNaira <= 0 && styles.chargeBtnDisabled]}
            onPress={handleCharge}
            disabled={amountNaira <= 0}>
            <Text style={styles.chargeBtnText}>
              Charge {amountNaira > 0 ? `₦${amountNaira.toLocaleString('en-NG')}` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── TAP_PROMPT — show NFC animation + QR fallback ────────────────────────
  if (screen === 'TAP_PROMPT') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.screenTitle}>Waiting for Payment</Text>
        <TapAnimation
          amountNaira={Math.round(amountNaira * 100)}
          label="Hold near buyer's phone — or buyer scans QR below"
        />
        {checkoutUrl ? (
          <View style={styles.qrBox}>
            <Text style={styles.qrLabel}>Buyer scans this QR code:</Text>
            <QRCode value={checkoutUrl} size={180} />
          </View>
        ) : (
          <ActivityIndicator color="#0B6E4F" style={{marginTop: 24}} />
        )}
        <TouchableOpacity style={styles.cancelBtn} onPress={handleDone}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ── PROCESSING ────────────────────────────────────────────────────────────
  if (screen === 'PROCESSING' || screen === 'READING_CARD') {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#0B6E4F" />
        <Text style={styles.processingText}>Processing payment…</Text>
        <Text style={styles.processingRef}>Ref: {txRef.slice(-8)}</Text>
      </View>
    );
  }

  // ── SUCCESS ───────────────────────────────────────────────────────────────
  if (screen === 'SUCCESS') {
    return (
      <View style={[styles.container, styles.centered]}>
        <View style={styles.successCircle}>
          <Text style={styles.successCheck}>✓</Text>
        </View>
        <Text style={styles.successText}>Payment Received!</Text>
        <Text style={styles.successAmount}>₦{koboToNaira(paidAmountKobo)}</Text>
      </View>
    );
  }

  // ── RECEIPT ───────────────────────────────────────────────────────────────
  if (screen === 'RECEIPT') {
    return (
      <View style={[styles.container, styles.centered]}>
        <View style={styles.receiptCard}>
          <Text style={styles.receiptTitle}>Receipt</Text>
          <Text style={styles.receiptAmount}>₦{koboToNaira(paidAmountKobo)}</Text>
          <Text style={styles.receiptRef}>Ref: {txRef}</Text>
          <Text style={styles.receiptTime}>{new Date().toLocaleTimeString()}</Text>
        </View>
        <TouchableOpacity style={styles.ghostBtn} onPress={() => {}}>
          <Text style={styles.ghostBtnText}>Send Receipt to Buyer</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleDone}>
          <Text style={styles.primaryBtnText}>Done</Text>
        </TouchableOpacity>
        <Text style={styles.autoReturn}>Returning to home in 8 seconds…</Text>
      </View>
    );
  }

  // ── FAILED ────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, styles.centered]}>
      <View style={styles.failCircle}>
        <Text style={styles.failX}>✕</Text>
      </View>
      <Text style={styles.failText}>Payment Failed</Text>
      <Text style={styles.failReason}>{errorMsg || 'An error occurred'}</Text>
      <TouchableOpacity style={styles.primaryBtn} onPress={handleRetry}>
        <Text style={styles.primaryBtnText}>Try Again</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.cancelBtn} onPress={handleDone}>
        <Text style={styles.cancelBtnText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff', paddingTop: 52},
  scrollContent: {paddingBottom: 40},
  centered: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28},
  screenTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  idleCenter: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28},
  idleIcon: {fontSize: 64, marginBottom: 16, color: '#0B6E4F'},
  idleText: {fontSize: 16, color: '#999', marginBottom: 32},
  bottomRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 32,
    paddingTop: 8,
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DDD',
    alignItems: 'center',
    marginTop: 12,
  },
  cancelBtnText: {color: '#666', fontSize: 15, fontWeight: '600'},
  chargeBtn: {
    flex: 2,
    backgroundColor: '#0B6E4F',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  chargeBtnDisabled: {backgroundColor: '#CCC'},
  chargeBtnText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  qrBox: {alignItems: 'center', marginVertical: 24, paddingHorizontal: 20},
  qrLabel: {fontSize: 13, color: '#666', marginBottom: 12},
  processingText: {fontSize: 18, fontWeight: '600', color: '#1A1A1A', marginTop: 20},
  processingRef: {fontSize: 12, color: '#999', marginTop: 8},
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#0B6E4F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  successCheck: {color: '#fff', fontSize: 48, fontWeight: '300'},
  successText: {fontSize: 22, fontWeight: '700', color: '#0B6E4F', marginBottom: 8},
  successAmount: {fontSize: 36, fontWeight: '800', color: '#1A1A1A'},
  receiptCard: {
    width: '100%',
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    alignItems: 'center',
  },
  receiptTitle: {fontSize: 14, color: '#999', marginBottom: 8},
  receiptAmount: {fontSize: 40, fontWeight: '800', color: '#0B6E4F', marginBottom: 8},
  receiptRef: {fontSize: 11, color: '#BBB', marginBottom: 4},
  receiptTime: {fontSize: 12, color: '#999'},
  ghostBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#0B6E4F',
    alignItems: 'center',
    marginBottom: 12,
  },
  ghostBtnText: {color: '#0B6E4F', fontWeight: '600', fontSize: 15},
  primaryBtn: {
    width: '100%',
    backgroundColor: '#0B6E4F',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  autoReturn: {fontSize: 12, color: '#BBB', marginTop: 8},
  failCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#E53E3E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  failX: {color: '#fff', fontSize: 42, fontWeight: '300'},
  failText: {fontSize: 22, fontWeight: '700', color: '#E53E3E', marginBottom: 8},
  failReason: {fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 32, paddingHorizontal: 20},
});
