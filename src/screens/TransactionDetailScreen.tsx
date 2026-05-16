import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {DEMO_MODE} from '../config';
import {ChatMessage, EscrowTransaction, chatApi, escrowApi} from '../services/api';
import {useMerchantStore} from '../state/merchant';
import {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TransactionDetail'>;

const MOCK_DETAIL = {
  transaction_ref: 'escrow_aisha_001',
  amount_kobo: 2500000,
  status: 'funded' as const,
  product_description: 'Fashion item #1',
  delivery_method: 'dispatch',
  virtual_account_number: null,
  created_at: new Date(Date.now() - 3600000).toISOString(),
  released_at: null,
  ai_verdict: 'Awaiting delivery confirmation',
  ai_confidence: 0.87,
  logistics_status: 'Out for delivery',
};

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: '1',
    sender: 'buyer',
    message: 'Hello, when will my order arrive?',
    is_voice: false,
    sentiment_score: 0.1,
    created_at: new Date(Date.now() - 3000000).toISOString(),
  },
  {
    id: '2',
    sender: 'merchant',
    message: 'Hi! Your order is out for delivery. Should reach you by 5pm.',
    is_voice: false,
    sentiment_score: null,
    created_at: new Date(Date.now() - 2700000).toISOString(),
  },
];

const STATUS_COLOR: Record<string, string> = {
  pending: '#E8A317',
  funded: '#3182CE',
  ai_verifying: '#805AD5',
  released: '#0B6E4F',
  refunded: '#E53E3E',
  disputed: '#E53E3E',
  expired: '#999',
  needs_review: '#DD6B20',
};

export default function TransactionDetailScreen({route}: Props): React.JSX.Element {
  const {transactionId} = route.params;
  const merchant = useMerchantStore(s => s.merchant);

  const [detail, setDetail] = useState<any>(DEMO_MODE ? MOCK_DETAIL : null);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(DEMO_MODE ? MOCK_MESSAGES : []);
  const [chatText, setChatText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const fetchDetail = useCallback(async () => {
    if (DEMO_MODE) {return;}
    try {
      const data = await escrowApi.detail(transactionId);
      setDetail(data);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load transaction');
    }
  }, [transactionId]);

  const fetchMessages = useCallback(async () => {
    if (DEMO_MODE) {return;}
    try {
      const resp = await chatApi.history(transactionId);
      setMessages(resp.messages);
    } catch {
      // silently fail on poll
    }
  }, [transactionId]);

  useEffect(() => {
    fetchDetail().finally(() => setLoading(false));
  }, [fetchDetail]);

  // Poll messages every 3 seconds
  useEffect(() => {
    fetchMessages();
    const timer = setInterval(fetchMessages, 3000);
    return () => clearInterval(timer);
  }, [fetchMessages]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({animated: true}), 100);
  }, [messages.length]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchDetail(), fetchMessages()]);
    setRefreshing(false);
  }, [fetchDetail, fetchMessages]);

  async function handleSend() {
    const trimmed = chatText.trim();
    if (!trimmed || !merchant) {return;}
    setSending(true);
    setChatError(null);
    try {
      const msg = await chatApi.send(transactionId, merchant.id, trimmed);
      setMessages(prev => [...prev, msg]);
      setChatText('');
    } catch (err: any) {
      setChatError(err.message ?? 'Failed to send message');
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#0B6E4F" />
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>{error ?? 'Transaction not found'}</Text>
      </View>
    );
  }

  const statusColor = STATUS_COLOR[detail.status] ?? '#999';
  const amountNaira = (detail.amount_kobo ?? detail.amount_naira * 100) / 100;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}>
      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#0B6E4F"
            colors={['#0B6E4F']}
          />
        }>

        {/* Amount header */}
        <View style={[styles.amountCard, {borderTopColor: statusColor}]}>
          <Text style={styles.amountLabel}>Escrow Amount</Text>
          <Text style={styles.amount}>₦{amountNaira.toLocaleString('en-NG')}</Text>
          <Text style={[styles.statusBadge, {color: statusColor}]}>
            {detail.status.toUpperCase()}
          </Text>
        </View>

        {/* Transaction info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Transaction Info</Text>
          <Row label="Reference" value={detail.transaction_ref ?? transactionId} />
          <Row label="Product" value={detail.product_description ?? '—'} />
          <Row
            label="Created"
            value={detail.created_at ? new Date(detail.created_at).toLocaleString() : '—'}
          />
          <Row label="Delivery" value={detail.delivery_method ?? '—'} />
          {detail.logistics_status ? (
            <Row label="Logistics" value={detail.logistics_status} />
          ) : null}
        </View>

        {/* AI verdict */}
        {detail.ai_verdict && (
          <View style={styles.aiCard}>
            <Text style={styles.aiTitle}>AI Delivery Verifier</Text>
            <Text style={styles.aiVerdict}>{detail.ai_verdict}</Text>
            {detail.ai_confidence != null && (
              <View style={styles.confidenceRow}>
                <Text style={styles.confidenceLabel}>Confidence</Text>
                <Text
                  style={[
                    styles.confidenceValue,
                    {color: detail.ai_confidence > 0.75 ? '#0B6E4F' : '#E53E3E'},
                  ]}>
                  {Math.round(detail.ai_confidence * 100)}%
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Live chat */}
        <View style={styles.chatCard}>
          <Text style={styles.sectionTitle}>
            Chat with Buyer
            {messages.length > 0 ? `  ·  ${messages.length}` : ''}
          </Text>

          {messages.length === 0 ? (
            <Text style={styles.emptyChat}>
              No messages yet. Start a conversation to build trust with your buyer.
            </Text>
          ) : (
            messages.map(msg => {
              const isMerchant = msg.sender === 'merchant';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    isMerchant ? styles.bubbleMerchant : styles.bubbleBuyer,
                  ]}>
                  {msg.is_voice && (
                    <Text style={styles.voiceTag}>🎤 Voice · </Text>
                  )}
                  <Text
                    style={[
                      styles.bubbleText,
                      isMerchant ? styles.bubbleTextMerchant : styles.bubbleTextBuyer,
                    ]}>
                    {msg.message}
                  </Text>
                  <Text style={styles.bubbleTime}>
                    {isMerchant ? 'You' : 'Buyer'} ·{' '}
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              );
            })
          )}

          {chatError && <Text style={styles.chatError}>{chatError}</Text>}
        </View>

        {/* Actions */}
        {detail.status === 'funded' && (
          <TouchableOpacity
            style={styles.releaseBtn}
            onPress={() =>
              Alert.alert(
                'Confirm Delivery',
                'Are you sure you want to release funds to your account?',
                [
                  {text: 'Cancel', style: 'cancel'},
                  {text: 'Release', style: 'destructive', onPress: () => {}},
                ],
              )
            }>
            <Text style={styles.releaseBtnText}>Release Funds to Merchant</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Message input — always visible */}
      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={chatText}
          onChangeText={setChatText}
          placeholder="Reply to buyer…"
          placeholderTextColor="#BBB"
          multiline
          maxLength={2000}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          blurOnSubmit
        />
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              'File Attachments',
              'You can attach photos, screenshots and documents on the SquadTrust web app at squadtrust.vercel.app. On mobile, describe the item and the AI will analyse your message for sentiment.',
              [{text: 'OK'}]
            );
          }}
          style={styles.micBtn}>
          <Text style={styles.micIcon}>📎</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              'Voice Messages',
              'Voice recording with AI tone detection is available on the SquadTrust web app. On mobile, type your message and the AI will still analyze it for sentiment.',
              [{text: 'OK'}]
            );
          }}
          style={styles.micBtn}>
          <Text style={styles.micIcon}>🎤</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSend}
          disabled={!chatText.trim() || sending}
          style={[styles.sendBtn, (!chatText.trim() || sending) && styles.sendBtnDisabled]}>
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.sendBtnText}>Send</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA'},
  scrollView: {flex: 1},
  centered: {justifyContent: 'center', alignItems: 'center'},
  content: {padding: 16, paddingBottom: 8},
  errorText: {color: '#E53E3E', fontSize: 15, textAlign: 'center', paddingHorizontal: 20},

  amountCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    borderTopWidth: 4,
    elevation: 1,
  },
  amountLabel: {fontSize: 13, color: '#999', marginBottom: 4},
  amount: {fontSize: 40, fontWeight: '800', color: '#1A1A1A', marginBottom: 8},
  statusBadge: {fontSize: 13, fontWeight: '700'},

  section: {backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, elevation: 1},
  sectionTitle: {fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginBottom: 16},
  row: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12},
  rowLabel: {fontSize: 13, color: '#999'},
  rowValue: {fontSize: 13, color: '#1A1A1A', fontWeight: '500', maxWidth: '60%', textAlign: 'right'},

  aiCard: {backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, elevation: 1},
  aiTitle: {fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginBottom: 10},
  aiVerdict: {fontSize: 15, color: '#333', marginBottom: 12, lineHeight: 22},
  confidenceRow: {flexDirection: 'row', justifyContent: 'space-between'},
  confidenceLabel: {fontSize: 13, color: '#999'},
  confidenceValue: {fontSize: 13, fontWeight: '700'},

  chatCard: {backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, elevation: 1},
  emptyChat: {fontSize: 13, color: '#BBB', textAlign: 'center', paddingVertical: 16, lineHeight: 20},

  bubble: {maxWidth: '80%', marginBottom: 12, borderRadius: 16, padding: 12},
  bubbleBuyer: {alignSelf: 'flex-start', backgroundColor: '#F0F0F0', borderBottomLeftRadius: 4},
  bubbleMerchant: {alignSelf: 'flex-end', backgroundColor: '#0B6E4F', borderBottomRightRadius: 4},
  bubbleText: {fontSize: 14, lineHeight: 20},
  bubbleTextBuyer: {color: '#1A1A1A'},
  bubbleTextMerchant: {color: '#fff'},
  bubbleTime: {fontSize: 10, color: '#999', marginTop: 4},
  voiceTag: {fontSize: 11, color: '#888', marginBottom: 2},

  chatError: {color: '#E53E3E', fontSize: 12, marginTop: 8, textAlign: 'center'},

  releaseBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  releaseBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EBEBEB',
    backgroundColor: '#fff',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1A1A1A',
    maxHeight: 100,
    backgroundColor: '#F8F9FA',
  },
  sendBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  sendBtnDisabled: {opacity: 0.4},
  sendBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  micBtn: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micIcon: {fontSize: 18},
});
