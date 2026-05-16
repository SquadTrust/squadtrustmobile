import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Share,
  StatusBar,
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
  return (kobo / 100).toLocaleString('en-NG', {minimumFractionDigits: 0, maximumFractionDigits: 0});
}

export default function AcceptPaymentScreen(): React.JSX.Element {
  const [screen, setScreen] = useState<PaymentState>('IDLE');
  const [amountNaira, setAmountNaira] = useState(0);
  const [txRef, setTxRef] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [paidAmountKobo, setPaidAmountKobo] = useState(0);

  const addSale = useMerchantStore(s => s.addSaleKobo);
  const merchant = useMerchantStore(s => s.merchant);
  const merchantPhone = merchant?.phone ?? '';
  const receiptTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (screen === 'RECEIPT') {
      receiptTimer.current = setTimeout(() => handleDone(), 8000);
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
      setTimeout(() => setScreen('RECEIPT'), 1500);
    }
  }, [addSale]);

  function handleCharge() {
    if (amountNaira <= 0) {return;}
    startSoftPosPayment(Math.round(amountNaira * 100), handleProgress, merchantPhone);
  }

  function handleDone() {
    setScreen('IDLE');
    setAmountNaira(0);
    setCheckoutUrl('');
    setTxRef('');
    setPaidAmountKobo(0);
    setErrorMsg('');
  }

  // ── IDLE ────────────────────────────────────────────────────────────────────
  if (screen === 'IDLE') {
    return (
      <View style={styles.idleContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.idleContent}>
          <View style={styles.idleIconWrap}>
            <View style={styles.idleIconRing2} />
            <View style={styles.idleIconRing1} />
            <View style={styles.idleIconCenter}>
              <Text style={styles.idleIconText}>NFC</Text>
            </View>
          </View>
          <Text style={styles.idleTitle}>Ready to Accept</Text>
          <Text style={styles.idleSub}>Tap to start a new payment</Text>
          <TouchableOpacity
            style={styles.idleBtn}
            onPress={() => setScreen('AMOUNT_ENTRY')}
            activeOpacity={0.85}>
            <Text style={styles.idleBtnText}>Start Payment</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── AMOUNT_ENTRY ─────────────────────────────────────────────────────────────
  if (screen === 'AMOUNT_ENTRY') {
    return (
      <View style={styles.amountContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <Text style={styles.amountHeader}>Enter Amount</Text>
        <AmountKeypad amountNaira={amountNaira} onChange={setAmountNaira} />
        <View style={styles.amountBtnRow}>
          <TouchableOpacity style={styles.cancelBtn} onPress={handleDone} activeOpacity={0.7}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chargeBtn, amountNaira <= 0 && styles.chargeBtnOff]}
            onPress={handleCharge}
            disabled={amountNaira <= 0}
            activeOpacity={0.85}>
            <Text style={styles.chargeBtnText}>
              {amountNaira > 0
                ? `Charge ₦${amountNaira.toLocaleString('en-NG')}`
                : 'Charge'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── TAP_PROMPT ───────────────────────────────────────────────────────────────
  if (screen === 'TAP_PROMPT') {
    return (
      <View style={styles.tapContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#07070A" />
        <ScrollView
          contentContainerStyle={styles.tapScroll}
          showsVerticalScrollIndicator={false}>

          {/* Amount */}
          <View style={styles.tapAmountSection}>
            <Text style={styles.tapLabel}>Requesting</Text>
            <Text style={styles.tapAmount}>
              ₦{amountNaira.toLocaleString('en-NG')}
            </Text>
            <Text style={styles.tapMerchant}>{merchant?.name ?? ''}</Text>
          </View>

          {/* NFC Animation */}
          <View style={styles.tapAnimWrap}>
            <TapAnimation />
            <Text style={styles.tapInstruction}>
              Hold near customer's phone to receive
            </Text>
          </View>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>or scan to pay</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* QR Code */}
          <View style={styles.qrCard}>
            {checkoutUrl ? (
              <>
                <QRCode
                  value={checkoutUrl}
                  size={176}
                  backgroundColor="#fff"
                  color="#07070A"
                />
                <Text style={styles.qrHint}>Customer scans with camera</Text>
              </>
            ) : (
              <ActivityIndicator color="#0B6E4F" size="large" />
            )}
          </View>

          {/* Cancel */}
          <TouchableOpacity style={styles.tapCancelBtn} onPress={handleDone} activeOpacity={0.7}>
            <Text style={styles.tapCancelText}>Cancel Payment</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── PROCESSING ───────────────────────────────────────────────────────────────
  if (screen === 'PROCESSING' || screen === 'READING_CARD') {
    return (
      <View style={[styles.tapContainer, styles.centered]}>
        <StatusBar barStyle="light-content" backgroundColor="#07070A" />
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.processingText}>Processing…</Text>
        <Text style={styles.processingRef}>{txRef.slice(-10)}</Text>
      </View>
    );
  }

  // ── SUCCESS ───────────────────────────────────────────────────────────────────
  if (screen === 'SUCCESS') {
    return (
      <View style={[styles.successContainer, styles.centered]}>
        <StatusBar barStyle="light-content" backgroundColor="#0B6E4F" />
        <View style={styles.successCircle}>
          <Text style={styles.successCheck}>✓</Text>
        </View>
        <Text style={styles.successLabel}>Payment Received</Text>
        <Text style={styles.successAmount}>₦{koboToNaira(paidAmountKobo)}</Text>
      </View>
    );
  }

  // ── RECEIPT ───────────────────────────────────────────────────────────────────
  if (screen === 'RECEIPT') {
    return (
      <View style={styles.receiptContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.receiptCard}>
          <View style={styles.receiptTop}>
            <Text style={styles.receiptBrand}>SquadTrust</Text>
            <Text style={styles.receiptAmountBig}>₦{koboToNaira(paidAmountKobo)}</Text>
            <Text style={styles.receiptStatus}>Payment confirmed</Text>
          </View>
          <View style={styles.receiptDivider} />
          <View style={styles.receiptMeta}>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Merchant</Text>
              <Text style={styles.receiptVal}>{merchant?.name ?? '—'}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Reference</Text>
              <Text style={styles.receiptVal} numberOfLines={1}>{txRef.slice(-12)}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Time</Text>
              <Text style={styles.receiptVal}>{new Date().toLocaleTimeString('en-NG')}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.shareBtn}
          activeOpacity={0.8}
          onPress={() =>
            Share.share({
              title: 'Payment Receipt',
              message:
                `SquadTrust Payment Receipt\n\n` +
                `Merchant: ${merchant?.name ?? ''}\n` +
                `Amount: ₦${koboToNaira(paidAmountKobo)}\n` +
                `Reference: ${txRef}\n` +
                `Time: ${new Date().toLocaleString('en-NG')}\n\n` +
                `Powered by SquadTrust`,
            })
          }>
          <Text style={styles.shareBtnText}>Send Receipt to Customer</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.doneBtn} onPress={handleDone} activeOpacity={0.85}>
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>

        <Text style={styles.autoReturnText}>Auto-closing in 8 seconds</Text>
      </View>
    );
  }

  // ── FAILED ────────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.idleContainer, styles.centered]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <View style={styles.failCircle}>
        <Text style={styles.failX}>✕</Text>
      </View>
      <Text style={styles.failTitle}>Payment Failed</Text>
      <Text style={styles.failReason}>{errorMsg || 'Something went wrong. Please try again.'}</Text>
      <TouchableOpacity
        style={styles.retryBtn}
        onPress={() => { setScreen('AMOUNT_ENTRY'); setErrorMsg(''); }}
        activeOpacity={0.85}>
        <Text style={styles.retryBtnText}>Try Again</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.cancelBtn} onPress={handleDone} activeOpacity={0.7}>
        <Text style={styles.cancelBtnText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── Shared ───────────────────────────────────────────────────────────────────
const centered = {alignItems: 'center' as const, justifyContent: 'center' as const};

const styles = StyleSheet.create({
  centered: {...centered},

  // RECEIPT
  receiptContainer: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  // IDLE
  idleContainer: {flex: 1, backgroundColor: '#fff'},
  idleContent: {flex: 1, ...centered, paddingHorizontal: 32},
  idleIconWrap: {width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 32},
  idleIconRing2: {
    position: 'absolute',
    width: 136, height: 136, borderRadius: 68,
    borderWidth: 1.5, borderColor: 'rgba(11,110,79,0.15)',
  },
  idleIconRing1: {
    position: 'absolute',
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 1.5, borderColor: 'rgba(11,110,79,0.3)',
  },
  idleIconCenter: {
    width: 68, height: 68, borderRadius: 34,
    backgroundColor: '#0B6E4F', ...centered,
  },
  idleIconText: {color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1},
  idleTitle: {fontSize: 26, fontWeight: '700', color: '#1A1A1A', marginBottom: 8},
  idleSub: {fontSize: 15, color: '#999', marginBottom: 40},
  idleBtn: {
    backgroundColor: '#0B6E4F', borderRadius: 16,
    paddingVertical: 18, paddingHorizontal: 56,
  },
  idleBtnText: {color: '#fff', fontSize: 17, fontWeight: '700'},

  // AMOUNT_ENTRY
  amountContainer: {flex: 1, backgroundColor: '#fff', paddingTop: 52},
  amountHeader: {
    fontSize: 15, fontWeight: '600', color: '#999',
    textAlign: 'center', letterSpacing: 0.5,
    textTransform: 'uppercase', marginBottom: 4,
  },
  amountBtnRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 36,
    paddingTop: 12,
    gap: 12,
  },
  cancelBtn: {
    flex: 1, paddingVertical: 17, borderRadius: 16,
    borderWidth: 1.5, borderColor: '#E0E0E0',
    alignItems: 'center', justifyContent: 'center',
  },
  cancelBtnText: {fontSize: 16, fontWeight: '600', color: '#666', textAlign: 'center'},
  chargeBtn: {
    flex: 2, backgroundColor: '#0B6E4F', paddingVertical: 17,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center',
  },
  chargeBtnOff: {backgroundColor: '#C8C8C8'},
  chargeBtnText: {fontSize: 16, fontWeight: '700', color: '#fff', textAlign: 'center'},

  // TAP_PROMPT
  tapContainer: {flex: 1, backgroundColor: '#07070A'},
  tapScroll: {
    flexGrow: 1, alignItems: 'center',
    paddingTop: 52, paddingBottom: 36, paddingHorizontal: 24,
  },
  tapAmountSection: {alignItems: 'center', marginBottom: 28},
  tapLabel: {fontSize: 13, color: 'rgba(255,255,255,0.45)', fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6},
  tapAmount: {fontSize: 48, fontWeight: '800', color: '#fff', letterSpacing: -1.5},
  tapMerchant: {fontSize: 14, color: 'rgba(255,255,255,0.4)', marginTop: 4},
  tapAnimWrap: {alignItems: 'center', marginBottom: 20},
  tapInstruction: {fontSize: 14, color: 'rgba(255,255,255,0.45)', textAlign: 'center', marginTop: 16},
  dividerRow: {
    flexDirection: 'row', alignItems: 'center',
    width: '100%', marginVertical: 20, gap: 10,
  },
  dividerLine: {flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)'},
  dividerLabel: {fontSize: 12, color: 'rgba(255,255,255,0.3)', fontWeight: '500'},
  qrCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24,
    alignItems: 'center', width: '100%',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: {width: 0, height: 8},
    elevation: 8, marginBottom: 24,
  },
  qrHint: {fontSize: 12, color: '#999', marginTop: 12},
  tapCancelBtn: {paddingVertical: 12, paddingHorizontal: 32},
  tapCancelText: {fontSize: 14, color: 'rgba(255,255,255,0.35)', fontWeight: '500'},

  // PROCESSING
  processingText: {fontSize: 20, fontWeight: '600', color: '#fff', marginTop: 20},
  processingRef: {fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 8},

  // SUCCESS
  successContainer: {flex: 1, backgroundColor: '#0B6E4F'},
  successCircle: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.2)', ...centered, marginBottom: 20,
  },
  successCheck: {color: '#fff', fontSize: 48, fontWeight: '200'},
  successLabel: {fontSize: 18, fontWeight: '600', color: 'rgba(255,255,255,0.75)', marginBottom: 8},
  successAmount: {fontSize: 44, fontWeight: '800', color: '#fff', letterSpacing: -1},

  // RECEIPT
  receiptCard: {
    width: '100%', backgroundColor: '#fff',
    borderRadius: 20, overflow: 'hidden',
    marginBottom: 20,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 12, elevation: 3,
  },
  receiptTop: {alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24},
  receiptBrand: {fontSize: 12, fontWeight: '700', color: '#0B6E4F', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 12},
  receiptAmountBig: {fontSize: 44, fontWeight: '800', color: '#1A1A1A', letterSpacing: -1, marginBottom: 6},
  receiptStatus: {fontSize: 13, color: '#0B6E4F', fontWeight: '600'},
  receiptDivider: {
    height: 1, backgroundColor: '#F0F0F0', marginHorizontal: 0,
    borderStyle: 'dashed',
  },
  receiptMeta: {paddingHorizontal: 24, paddingVertical: 16, gap: 10},
  receiptRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  receiptKey: {fontSize: 13, color: '#999'},
  receiptVal: {fontSize: 13, fontWeight: '600', color: '#1A1A1A', maxWidth: '60%'},
  shareBtn: {
    width: '100%', borderWidth: 1.5, borderColor: '#0B6E4F',
    borderRadius: 16, paddingVertical: 16,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  shareBtnText: {color: '#0B6E4F', fontSize: 15, fontWeight: '600', textAlign: 'center'},
  doneBtn: {
    width: '100%', backgroundColor: '#0B6E4F',
    borderRadius: 16, paddingVertical: 16,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  doneBtnText: {color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center'},
  autoReturnText: {fontSize: 12, color: '#BBB'},

  // FAILED
  failCircle: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: '#FFF0F0', ...centered, marginBottom: 20,
  },
  failX: {fontSize: 42, color: '#E53E3E'},
  failTitle: {fontSize: 22, fontWeight: '700', color: '#1A1A1A', marginBottom: 8},
  failReason: {
    fontSize: 14, color: '#666', textAlign: 'center',
    marginBottom: 36, paddingHorizontal: 32, lineHeight: 21,
  },
  retryBtn: {
    width: '100%', backgroundColor: '#0B6E4F',
    borderRadius: 16, paddingVertical: 17,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  retryBtnText: {color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center'},
});
