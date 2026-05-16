import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import {Mic, Paperclip} from 'lucide-react-native';
import {ChatMessage, chatApi, escrowApi} from '../services/api';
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

  const [chatOpen, setChatOpen] = useState(false);
  const [releasing, setReleasing] = useState(false);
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

  useEffect(() => {
    fetchMessages();
    const timer = setInterval(async () => {
      await fetchMessages();
      // Re-fetch detail when AI may still be running so verdict appears automatically
      if (!DEMO_MODE) {
        setDetail((prev: any) => {
          const liveStatus = prev?.status;
          if (liveStatus === 'funded' || liveStatus === 'ai_verifying') {
            fetchDetail();
          }
          return prev;
        });
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [fetchMessages, fetchDetail]);

  // Scroll to bottom when new messages arrive (only when modal is open)
  useEffect(() => {
    if (!chatOpen) {return;}
    setTimeout(() => scrollRef.current?.scrollToEnd({animated: true}), 100);
  }, [messages.length, chatOpen]);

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

  const aiVerdictLabel =
    detail.ai_verdict?.startsWith('approve') ? 'AI Approved Release' :
    detail.ai_verdict?.startsWith('reject') ? 'AI Rejected' :
    detail.ai_verdict?.includes('review') || detail.ai_verdict?.includes('human') ? 'Needs Review' :
    detail.ai_verdict ?? '';
  const aiVerdictColor =
    detail.ai_verdict?.startsWith('approve') ? '#0B6E4F' :
    detail.ai_verdict?.startsWith('reject') ? '#E53E3E' : '#DD6B20';

  const releasedByLabel =
    detail.released_by === 'ai' ? 'AI Auto-Release' :
    detail.released_by === 'merchant' ? 'Merchant Confirmed' :
    detail.released_by === 'buyer' ? 'Buyer Confirmed' :
    detail.released_by ?? null;

  return (
    <View style={styles.container}>
      <ScrollView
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
          {releasedByLabel ? (
            <Row label="Released By" value={releasedByLabel} />
          ) : null}
        </View>

        {/* AI verdict */}
        {detail.ai_verdict && (
          <View style={[styles.aiCard, {borderLeftWidth: 4, borderLeftColor: aiVerdictColor}]}>
            <Text style={styles.aiTitle}>AI Delivery Verifier</Text>
            <Text style={[styles.aiVerdictBadge, {color: aiVerdictColor}]}>
              {aiVerdictLabel}
            </Text>
            {detail.ai_reasoning ? (
              <Text style={styles.aiReasonText}>{detail.ai_reasoning}</Text>
            ) : null}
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

        {/* Refund reason */}
        {detail.refund_reason ? (
          <View style={styles.refundCard}>
            <Text style={styles.refundTitle}>Refund Reason</Text>
            <Text style={styles.refundText}>{detail.refund_reason}</Text>
          </View>
        ) : null}

        {/* Chat button */}
        <TouchableOpacity style={styles.chatBtn} onPress={() => setChatOpen(true)}>
          <Text style={styles.chatBtnText}>
            Chat with Buyer{messages.length > 0 ? `  (${messages.length})` : ''}
          </Text>
        </TouchableOpacity>

        {/* Release funds */}
        {detail.status === 'funded' && (
          <TouchableOpacity
            style={[styles.releaseBtn, releasing && {opacity: 0.6}]}
            disabled={releasing}
            onPress={() =>
              Alert.alert(
                'Confirm Delivery',
                'Confirm that goods/services have been delivered. This will release funds to your account.',
                [
                  {text: 'Cancel', style: 'cancel'},
                  {
                    text: 'Release',
                    onPress: async () => {
                      if (!merchant) {return;}
                      setReleasing(true);
                      try {
                        await escrowApi.confirmDelivery(
                          detail.transaction_ref ?? transactionId,
                          merchant.id,
                        );
                        await fetchDetail();
                        Alert.alert('Success', 'Funds released to your account.');
                      } catch (err: any) {
                        Alert.alert('Error', err.message ?? 'Failed to release funds.');
                      } finally {
                        setReleasing(false);
                      }
                    },
                  },
                ],
              )
            }>
            {releasing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.releaseBtnText}>Release Funds to Merchant</Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Full-screen chat modal */}
      <Modal
        visible={chatOpen}
        animationType="slide"
        onRequestClose={() => setChatOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}>

          {/* Modal header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              Chat with Buyer{messages.length > 0 ? `  ·  ${messages.length}` : ''}
            </Text>
            <TouchableOpacity onPress={() => setChatOpen(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Messages */}
          <ScrollView
            ref={scrollRef}
            style={styles.messageList}
            contentContainerStyle={styles.messageContent}>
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
                      <View style={styles.voiceRow}>
                        <Mic size={12} color={isMerchant ? '#fff' : '#666'} />
                        <Text style={[styles.voiceTag, isMerchant && styles.voiceTagLight]}>
                          {' '}Voice
                        </Text>
                      </View>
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
            {chatError ? <Text style={styles.chatError}>{chatError}</Text> : null}
          </ScrollView>

          {/* Input bar */}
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
              onPress={() =>
                Alert.alert(
                  'File Attachments',
                  'You can attach photos, screenshots and documents on the SquadTrust web app at squadtrust.vercel.app.',
                  [{text: 'OK'}],
                )
              }
              style={styles.iconBtn}>
              <Paperclip size={20} color="#666" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  'Voice Messages',
                  'Voice recording with AI tone detection is available on the SquadTrust web app. On mobile, type your message and the AI will still analyze it for sentiment.',
                  [{text: 'OK'}],
                )
              }
              style={styles.iconBtn}>
              <Mic size={20} color="#666" />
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
      </Modal>
    </View>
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
  content: {padding: 16, paddingBottom: 24},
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

  aiCard: {backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, elevation: 1, overflow: 'hidden'},
  aiTitle: {fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginBottom: 8},
  aiVerdictBadge: {fontSize: 15, fontWeight: '700', marginBottom: 8},
  aiReasonText: {fontSize: 13, color: '#555', lineHeight: 20, marginBottom: 12},
  confidenceRow: {flexDirection: 'row', justifyContent: 'space-between'},
  confidenceLabel: {fontSize: 13, color: '#999'},
  confidenceValue: {fontSize: 13, fontWeight: '700'},

  refundCard: {backgroundColor: '#FFF5F5', borderRadius: 16, padding: 20, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#E53E3E', elevation: 1},
  refundTitle: {fontSize: 13, fontWeight: '700', color: '#E53E3E', marginBottom: 6},
  refundText: {fontSize: 13, color: '#555', lineHeight: 20},

  chatBtn: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(11,110,79,0.2)',
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
    elevation: 1,
  },
  chatBtnText: {color: '#0B6E4F', fontSize: 16, fontWeight: '700'},

  releaseBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  releaseBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},

  // Modal
  modalContainer: {flex: 1, backgroundColor: '#F8F9FA'},
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEB',
    elevation: 2,
  },
  modalTitle: {flex: 1, fontSize: 16, fontWeight: '700', color: '#1A1A1A'},
  closeBtn: {padding: 8},
  closeBtnText: {fontSize: 18, color: '#666'},

  messageList: {flex: 1},
  messageContent: {padding: 16, paddingBottom: 8},
  emptyChat: {fontSize: 13, color: '#BBB', textAlign: 'center', paddingVertical: 32, lineHeight: 20},

  bubble: {maxWidth: '80%', marginBottom: 12, borderRadius: 16, padding: 12},
  bubbleBuyer: {alignSelf: 'flex-start', backgroundColor: '#F0F0F0', borderBottomLeftRadius: 4},
  bubbleMerchant: {alignSelf: 'flex-end', backgroundColor: '#0B6E4F', borderBottomRightRadius: 4},
  bubbleText: {fontSize: 14, lineHeight: 20},
  bubbleTextBuyer: {color: '#1A1A1A'},
  bubbleTextMerchant: {color: '#fff'},
  bubbleTime: {fontSize: 10, color: '#999', marginTop: 4},
  voiceRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 2},
  voiceTag: {fontSize: 11, color: '#888'},
  voiceTagLight: {color: 'rgba(255,255,255,0.8)'},

  chatError: {color: '#E53E3E', fontSize: 12, marginTop: 8, textAlign: 'center'},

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
  iconBtn: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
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
});
