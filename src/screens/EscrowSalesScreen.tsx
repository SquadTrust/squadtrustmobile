import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {DEMO_MODE} from '../config';
import {EscrowTransaction, escrowApi} from '../services/api';
import {useMerchantStore} from '../state/merchant';
import {RootStackParamList, MainTabParamList} from '../navigation/types';

type Props = BottomTabScreenProps<MainTabParamList, 'EscrowSales'>;

const MOCK_TRANSACTIONS: EscrowTransaction[] = [
  {
    id: '1',
    transaction_ref: 'escrow_aisha_001',
    amount_kobo: 2500000,
    status: 'funded',
    buyer_email: 'buyer1@example.com',
    created_at: new Date(Date.now() - 3600000).toISOString(),
    ai_confidence: 0.87,
  },
  {
    id: '2',
    transaction_ref: 'escrow_aisha_002',
    amount_kobo: 1200000,
    status: 'released',
    buyer_email: 'buyer2@example.com',
    created_at: new Date(Date.now() - 7200000).toISOString(),
    ai_confidence: 0.95,
  },
  {
    id: '3',
    transaction_ref: 'escrow_aisha_003',
    amount_kobo: 800000,
    status: 'pending',
    buyer_email: 'buyer3@example.com',
    created_at: new Date(Date.now() - 900000).toISOString(),
  },
  {
    id: '4',
    transaction_ref: 'escrow_aisha_004',
    amount_kobo: 5000000,
    status: 'disputed',
    buyer_email: 'buyer4@example.com',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    ai_confidence: 0.22,
  },
];

const EMPTY_TRANSACTIONS: EscrowTransaction[] = [];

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

function koboToNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG');
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) {return `${mins}m ago`;}
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {return `${hrs}h ago`;}
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function EscrowSalesScreen(_props: Props): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const merchantId = useMerchantStore(s => s.merchant?.id ?? '');
  const [transactions, setTransactions] = useState<EscrowTransaction[]>(
    DEMO_MODE ? MOCK_TRANSACTIONS : EMPTY_TRANSACTIONS,
  );
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [error, setError] = useState<string | null>(null);

  const fetchTransactions = useCallback(async () => {
    if (DEMO_MODE || !merchantId) {return;}
    try {
      const resp = await escrowApi.list(merchantId);
      const items = resp.items.map(row => ({
        ...row,
        status: row.status as EscrowTransaction['status'],
      }));
      setTransactions(items);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  function renderItem({item}: {item: EscrowTransaction}) {
    const statusColor = STATUS_COLOR[item.status] ?? '#999';
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() =>
          navigation.push('TransactionDetail', {transactionId: item.transaction_ref})
        }
        activeOpacity={0.7}>
        <View style={[styles.dot, {backgroundColor: statusColor}]} />
        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Text style={styles.rowAmount}>₦{koboToNaira(item.amount_kobo)}</Text>
            <Text style={styles.rowTime}>{timeAgo(item.created_at)}</Text>
          </View>
          <Text style={styles.rowRef} numberOfLines={1}>{item.transaction_ref}</Text>
          <View style={styles.rowMeta}>
            <Text style={[styles.statusBadge, {color: statusColor, borderColor: statusColor}]}>
              {item.status.toUpperCase()}
            </Text>
            {item.ai_confidence !== undefined && (
              <Text style={styles.confidence}>
                AI: {Math.round(item.ai_confidence * 100)}%
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Escrow Sales</Text>
      {loading ? (
        <ActivityIndicator style={styles.loader} color="#0B6E4F" size="large" />
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          onRefresh={fetchTransactions}
          refreshing={loading}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No escrow transactions yet.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA', paddingTop: 52},
  title: {fontSize: 22, fontWeight: '700', color: '#1A1A1A', paddingHorizontal: 20, marginBottom: 16},
  loader: {marginTop: 40},
  errorText: {color: '#E53E3E', textAlign: 'center', marginTop: 40, paddingHorizontal: 20},
  list: {paddingHorizontal: 16, paddingBottom: 40},
  row: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'flex-start',
    elevation: 1,
  },
  dot: {width: 10, height: 10, borderRadius: 5, marginTop: 6, marginRight: 12},
  rowBody: {flex: 1},
  rowTop: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4},
  rowAmount: {fontSize: 18, fontWeight: '700', color: '#1A1A1A'},
  rowTime: {fontSize: 12, color: '#999'},
  rowRef: {fontSize: 11, color: '#BBB', marginBottom: 8},
  rowMeta: {flexDirection: 'row', alignItems: 'center', gap: 8},
  statusBadge: {
    fontSize: 10,
    fontWeight: '700',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  confidence: {fontSize: 11, color: '#999'},
  separator: {height: 8},
  emptyText: {color: '#BBB', textAlign: 'center', marginTop: 60, fontSize: 14},
});
