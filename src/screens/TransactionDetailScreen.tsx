import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TransactionDetail'>;

// Mock detail — replaced by real API call in Day 2
const MOCK_DETAILS: Record<string, object> = {
  '1': {
    ref: 'escrow_aisha_001',
    amount: 25000,
    status: 'funded',
    buyerEmail: 'buyer1@example.com',
    createdAt: new Date(Date.now() - 3600000).toLocaleString(),
    aiVerdict: 'Awaiting delivery confirmation',
    aiConfidence: 0.87,
    logisticsStatus: 'Out for delivery',
    buyerMessage: 'Can you deliver by 5pm?',
  },
  '4': {
    ref: 'escrow_aisha_004',
    amount: 50000,
    status: 'disputed',
    buyerEmail: 'buyer4@example.com',
    createdAt: new Date(Date.now() - 86400000).toLocaleString(),
    aiVerdict: 'Dispute — item not as described',
    aiConfidence: 0.22,
    logisticsStatus: 'Delivered',
    buyerMessage: 'This is not what I ordered',
  },
};

const STATUS_COLOR: Record<string, string> = {
  pending: '#E8A317',
  funded: '#3182CE',
  released: '#0B6E4F',
  disputed: '#E53E3E',
};

export default function TransactionDetailScreen({route}: Props): React.JSX.Element {
  const {transactionId} = route.params;
  const detail = (MOCK_DETAILS[transactionId] ?? {
    ref: `txn_${transactionId}`,
    amount: 0,
    status: 'pending',
    buyerEmail: 'unknown',
    createdAt: new Date().toLocaleString(),
    aiVerdict: 'No AI data yet',
    aiConfidence: null,
    logisticsStatus: 'Unknown',
    buyerMessage: '',
  }) as any;

  const statusColor = STATUS_COLOR[detail.status] ?? '#999';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Amount header */}
      <View style={[styles.amountCard, {borderTopColor: statusColor}]}>
        <Text style={styles.amountLabel}>Escrow Amount</Text>
        <Text style={styles.amount}>₦{detail.amount.toLocaleString('en-NG')}</Text>
        <Text style={[styles.statusBadge, {color: statusColor}]}>
          {detail.status.toUpperCase()}
        </Text>
      </View>

      {/* Transaction info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Transaction Info</Text>
        <Row label="Reference" value={detail.ref} />
        <Row label="Buyer" value={detail.buyerEmail} />
        <Row label="Created" value={detail.createdAt} />
        <Row label="Logistics" value={detail.logisticsStatus} />
      </View>

      {/* AI verdict */}
      <View style={styles.aiCard}>
        <Text style={styles.aiTitle}>AI Delivery Verifier</Text>
        <Text style={styles.aiVerdict}>{detail.aiVerdict}</Text>
        {detail.aiConfidence !== null && (
          <View style={styles.confidenceRow}>
            <Text style={styles.confidenceLabel}>Confidence</Text>
            <Text
              style={[
                styles.confidenceValue,
                {color: detail.aiConfidence > 0.75 ? '#0B6E4F' : '#E53E3E'},
              ]}>
              {Math.round(detail.aiConfidence * 100)}%
            </Text>
          </View>
        )}
        {detail.buyerMessage ? (
          <View style={styles.chatBubble}>
            <Text style={styles.chatLabel}>Buyer said:</Text>
            <Text style={styles.chatText}>"{detail.buyerMessage}"</Text>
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
  content: {padding: 16, paddingBottom: 40},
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
