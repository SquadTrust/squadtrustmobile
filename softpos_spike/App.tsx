/**
 * SquadTrust Soft POS Spike — Fallback path
 *
 * Validates two things:
 *   1. react-native-nfc-manager can write an NDEF URI to a buyer's NFC phone
 *   2. react-native-qrcode-svg renders a QR code as automatic backup
 *
 * No backend required — payment URL is mocked here.
 * In the Day 1 scaffold this becomes a real POST /softpos/initiate call.
 */

import React, {useEffect, useRef, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import NfcManager, {Ndef, NfcTech} from 'react-native-nfc-manager';
import QRCode from 'react-native-qrcode-svg';

function randomHex(): string {
  return Array.from({length: 32}, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
}

// ── Constants (TODO: move to .env before Day 1 scaffold) ──────────────────────
const SQUAD_MERCHANT_ID = 'SBWCKYR7RP';
// In production this comes from POST /softpos/initiate on the backend.
// For the spike we construct a mock URL that proves the NFC write path works.
const MOCK_CHECKOUT_BASE = 'https://sandbox-api-d.squadco.com/pay';

const AMOUNT_NAIRA = 100;
const AMOUNT_KOBO = AMOUNT_NAIRA * 100; // 10000 — never pass floats to Squad

// ── App ───────────────────────────────────────────────────────────────────────
export default function App(): React.JSX.Element {
  const [logs, setLogs] = useState<string[]>([]);
  const [paymentUrl, setPaymentUrl] = useState('');
  const [nfcSupported, setNfcSupported] = useState<boolean | null>(null);
  const [isWriting, setIsWriting] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  function addLog(msg: string) {
    const ts = new Date().toISOString().slice(11, 23);
    const line = `[${ts}] ${msg}`;
    console.log(line); // visible in: adb logcat -s ReactNativeJS
    setLogs(prev => [line, ...prev]);
  }

  useEffect(() => {
    NfcManager.start()
      .then(() => {
        addLog('NFC_INIT: NfcManager started');
        return NfcManager.isSupported();
      })
      .then(supported => {
        setNfcSupported(supported);
        addLog(`NFC_SUPPORT: isSupported=${supported}`);
        if (!supported) {
          addLog('NFC_WARN: NFC not available — QR code will be the only payment path');
        }
      })
      .catch(err => {
        setNfcSupported(false);
        addLog(`NFC_ERROR: start failed — ${err.message}`);
      });

    return () => {
      NfcManager.cancelTechnologyRequest().catch(() => {});
    };
  }, []);

  async function handleAcceptPayment() {
    const txRef = `spike_${randomHex()}`;
    addLog(`TAP: starting payment  ref=${txRef}  amount=${AMOUNT_KOBO} kobo`);

    const url = `${MOCK_CHECKOUT_BASE}?ref=${txRef}&amount=${AMOUNT_KOBO}&merchant=${SQUAD_MERCHANT_ID}`;
    setPaymentUrl(url);
    addLog(`URL_READY: ${url}`);

    if (!nfcSupported) {
      addLog('NFC_SKIP: device has no NFC — QR code shown as sole fallback');
      return;
    }

    setIsWriting(true);
    addLog('NFC_READY: hold phone near buyer device to push payment link...');

    try {
      await NfcManager.requestTechnology(NfcTech.Ndef);
      addLog('CARD_DETECTED: NFC target acquired');

      const bytes = Ndef.encodeMessage([Ndef.uriRecord(url)]);
      await NfcManager.ndefHandler.writeNdefMessage(bytes);

      addLog('PROCESSING: NFC write complete');
      addLog(`SUCCESS: payment URL pushed via NFC  ref=${txRef}`);
      addLog('DONE: buyer device should open the payment link automatically');
    } catch (err: any) {
      if (err.message?.includes('cancelled')) {
        addLog('CANCELED: NFC request cancelled by user');
      } else {
        addLog(`FAILED: NFC write error — ${err.message}`);
      }
      addLog('DONE: NFC failed — QR code still displayed as fallback');
    } finally {
      NfcManager.cancelTechnologyRequest();
      setIsWriting(false);
    }
  }

  function nfcStatusLabel(): string {
    if (nfcSupported === null) {return 'NFC: checking...';}
    return nfcSupported ? 'NFC: supported ✓' : 'NFC: not supported — QR only';
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>SquadTrust Soft POS Spike</Text>
      <Text style={styles.nfcStatus}>{nfcStatusLabel()}</Text>

      <TouchableOpacity
        style={[styles.button, isWriting && styles.buttonBusy]}
        onPress={handleAcceptPayment}
        disabled={isWriting}
        activeOpacity={0.8}>
        <Text style={styles.buttonText}>
          {isWriting ? 'Waiting for buyer tap…' : 'Accept ₦100 Test Payment'}
        </Text>
      </TouchableOpacity>

      {paymentUrl ? (
        <View style={styles.qrBox}>
          <Text style={styles.qrLabel}>Buyer scans if NFC unavailable:</Text>
          <QRCode value={paymentUrl} size={160} />
          <Text style={styles.qrRef} numberOfLines={1} ellipsizeMode="middle">
            {paymentUrl}
          </Text>
        </View>
      ) : null}

      <Text style={styles.logHeader}>Event log (newest first):</Text>
      <ScrollView
        ref={scrollRef}
        style={styles.logScroll}
        contentContainerStyle={styles.logContent}>
        {logs.map((line, i) => (
          <Text key={i} style={styles.logLine}>
            {line}
          </Text>
        ))}
        {logs.length === 0 && (
          <Text style={styles.logEmpty}>No events yet — tap the button above</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 52,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0B6E4F',
    marginBottom: 4,
  },
  nfcStatus: {
    fontSize: 13,
    color: '#666',
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#0B6E4F',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 24,
    elevation: 3,
  },
  buttonBusy: {
    backgroundColor: '#E8A317',
  },
  buttonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  qrBox: {
    alignItems: 'center',
    marginBottom: 20,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
  },
  qrLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 10,
  },
  qrRef: {
    fontSize: 9,
    color: '#999',
    marginTop: 8,
    maxWidth: 260,
  },
  logHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444',
    marginBottom: 6,
  },
  logScroll: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    borderRadius: 10,
  },
  logContent: {
    padding: 10,
  },
  logLine: {
    color: '#00ff88',
    fontFamily: 'monospace',
    fontSize: 11,
    marginBottom: 3,
  },
  logEmpty: {
    color: '#555',
    fontFamily: 'monospace',
    fontSize: 11,
    fontStyle: 'italic',
  },
});
