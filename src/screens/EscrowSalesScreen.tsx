import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {DEMO_MODE} from '../config';
import {EscrowTransaction, SoftPosMerchantRow, escrowApi, softposApi} from '../services/api';
import {useMerchantStore} from '../state/merchant';
import {RootStackParamList, MainTabParamList} from '../navigation/types';

type Props = BottomTabScreenProps<MainTabParamList, 'EscrowSales'>;

const MOCK_ESCROW: EscrowTransaction[] = [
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

const MOCK_SOFTPOS: SoftPosMerchantRow[] = [
  {
    id: 'sp-1',
    transaction_ref: 'spos_demo_001',
    amount_kobo: 1500000,
    amount_naira: 15000,
    status: 'success',
    created_at: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: 'sp-2',
    transaction_ref: 'spos_demo_002',
    amount_kobo: 2000000,
    amount_naira: 20000,
    status: 'success',
    created_at: new Date(Date.now() - 5400000).toISOString(),
  },
  {
    id: 'sp-3',
    transaction_ref: 'spos_demo_003',
    amount_kobo: 1000000,
    amount_naira: 10000,
    status: 'success',
    created_at: new Date(Date.now() - 9000000).toISOString(),
  },
  {
    id: 'sp-4',
    transaction_ref: 'spos_demo_004',
    amount_kobo: 500000,
    amount_naira: 5000,
    status: 'pending',
    created_at: new Date(Date.now() - 600000).toISOString(),
  },
];

const ESCROW_STATUS_COLOR: Record<string, string> = {
  pending: '#E8A317',
  funded: '#3182CE',
  ai_verifying: '#805AD5',
  released: '#0B6E4F',
  refunded: '#E53E3E',
  disputed: '#E53E3E',
  expired: '#999',
  needs_review: '#DD6B20',
};

const SOFTPOS_STATUS_COLOR: Record<string, string> = {
  pending: '#E8A317',
  success: '#0B6E4F',
  failed: '#E53E3E',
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
  const [tab, setTab] = useState<'escrow' | 'softpos'>('escrow');

  const [escrowTxns, setEscrowTxns] = useState<EscrowTransaction[]>(DEMO_MODE ? MOCK_ESCROW : []);
  const [escrowLoading, setEscrowLoading] = useState(!DEMO_MODE);
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [escrowRefreshing, setEscrowRefreshing] = useState(false);

  const [softposTxns, setSoftposTxns] = useState<SoftPosMerchantRow[]>(DEMO_MODE ? MOCK_SOFTPOS : []);
  const [softposLoading, setSoftposLoading] = useState(!DEMO_MODE);
  const [softposError, setSoftposError] = useState<string | null>(null);
  const [softposRefreshing, setSoftposRefreshing] = useState(false);

  const fetchEscrow = useCallback(async () => {
    if (DEMO_MODE || !merchantId) {return;}
    try {
      const resp = await escrowApi.list(merchantId);
      setEscrowTxns(resp.items.map(row => ({...row, status: row.status as EscrowTransaction['status']})));
      setEscrowError(null);
    } catch (err: any) {
      setEscrowError(err.message ?? 'Failed to load escrow transactions');
    } finally {
      setEscrowLoading(false);
    }
  }, [merchantId]);

  const fetchSoftpos = useCallback(async () => {
    if (DEMO_MODE || !merchantId) {return;}
    try {
      const resp = await softposApi.list(merchantId, 1, 100);
      setSoftposTxns(resp.items);
      setSoftposError(null);
    } catch (err: any) {
      setSoftposError(err.message ?? 'Failed to load Soft POS transactions');
    } finally {
      setSoftposLoading(false);
    }
  }, [merchantId]);

  useEffect(() => { fetchEscrow(); }, [fetchEscrow]);
  useEffect(() => { fetchSoftpos(); }, [fetchSoftpos]);

  const onEscrowRefresh = useCallback(async () => {
    setEscrowRefreshing(true);
    await fetchEscrow();
    setEscrowRefreshing(false);
  }, [fetchEscrow]);

  const onSoftposRefresh = useCallback(async () => {
    setSoftposRefreshing(true);
    await fetchSoftpos();
    setSoftposRefreshing(false);
  }, [fetchSoftpos]);

  function renderEscrowItem({item}: {item: EscrowTransaction}) {
    const statusColor = ESCROW_STATUS_COLOR[item.status] ?? '#999';
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.push('TransactionDetail', {transactionId: item.transaction_ref})}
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
              <Text style={styles.confidence}>AI: {Math.round(item.ai_confidence * 100)}%</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  function renderSoftposItem({item}: {item: SoftPosMerchantRow}) {
    const statusColor = SOFTPOS_STATUS_COLOR[item.status] ?? '#999';
    return (
      <View style={styles.row}>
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
          </View>
        </View>
      </View>
    );
  }

  const isEscrowTab = tab === 'escrow';
  const loading = isEscrowTab ? escrowLoading : softposLoading;
  const error = isEscrowTab ? escrowError : softposError;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sales</Text>

      {/* Segment control */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          style={[styles.segmentBtn, isEscrowTab && styles.segmentActive]}
          onPress={() => setTab('escrow')}
          activeOpacity={0.7}>
          <Text style={[styles.segmentText, isEscrowTab && styles.segmentTextActive]}>
            Escrow
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, !isEscrowTab && styles.segmentActive]}
          onPress={() => setTab('softpos')}
          activeOpacity={0.7}>
          <Text style={[styles.segmentText, !isEscrowTab && styles.segmentTextActive]}>
            Soft POS
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color="#0B6E4F" size="large" />
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : isEscrowTab ? (
        <FlatList
          data={escrowTxns}
          keyExtractor={item => item.id}
          renderItem={renderEscrowItem}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={escrowRefreshing}
              onRefresh={onEscrowRefresh}
              tintColor="#0B6E4F"
              colors={['#0B6E4F']}
            />
          }
          ListEmptyComponent={<Text style={styles.emptyText}>No escrow transactions yet.</Text>}
        />
      ) : (
        <FlatList
          data={softposTxns}
          keyExtractor={item => item.id}
          renderItem={renderSoftposItem}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={softposRefreshing}
              onRefresh={onSoftposRefresh}
              tintColor="#0B6E4F"
              colors={['#0B6E4F']}
            />
          }
          ListEmptyComponent={<Text style={styles.emptyText}>No Soft POS transactions yet.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA', paddingTop: 52},
  title: {fontSize: 22, fontWeight: '700', color: '#1A1A1A', paddingHorizontal: 20, marginBottom: 16},
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#EBEBEB',
    borderRadius: 10,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentActive: {
    backgroundColor: '#fff',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: {width: 0, height: 1},
  },
  segmentText: {fontSize: 13, fontWeight: '600', color: '#888'},
  segmentTextActive: {color: '#0B6E4F'},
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
