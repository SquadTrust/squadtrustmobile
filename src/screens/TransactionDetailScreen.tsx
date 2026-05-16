import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {DEMO_MODE} from '../config';
import {EscrowTransaction, escrowApi} from '../services/api';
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
  buyer_message: 'Can you deliver by 5pm?',
};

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
  const {transactionId} = route.params; // transactionId is actually transaction_ref
  const [detail, setDetail] = useState<any>(DEMO_MODE ? MOCK_DETAIL : null);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    fetchDetail().finally(() => setLoading(false));
  }, [fetchDetail]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDetail();
    setRefreshing(false);
  }, [fetchDetail]);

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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0B6E4F" colors={['#0B6E4F']} />}>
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
      <View style={styles.aiCard}>
        <Text style={styles.aiTitle}>AI Delivery Verifier</Text>
        <Text style={styles.aiVerdict}>
          {detail.ai_verdict ?? 'No AI verification yet'}
        </Text>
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
        {detail.buyer_message ? (
          <View style={styles.chatBubble}>
            <Text style={styles.chatLabel}>Buyer said:</Text>
            <Text style={styles.chatText}>"{detail.buyer_message}"</Text>
          </View>
        ) : null}
      </View>

      {/* Actions */}
      {detail.status === 'funded' && (
        <TouchableOpacity style={styles.releaseBtn}>
          <Text style={styles.releaseBtnText}>Release Funds to Merchant</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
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
  centered: {justifyContent: 'center', alignItems: 'center'},
  content: {padding: 16, paddingBottom: 40},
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
  confidenceRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12},
  confidenceLabel: {fontSize: 13, color: '#999'},
  confidenceValue: {fontSize: 13, fontWeight: '700'},
  chatBubble: {backgroundColor: '#F0F4FF', borderRadius: 10, padding: 12},
  chatLabel: {fontSize: 11, color: '#999', marginBottom: 4},
  chatText: {fontSize: 14, color: '#333', fontStyle: 'italic'},
  releaseBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  releaseBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
});
