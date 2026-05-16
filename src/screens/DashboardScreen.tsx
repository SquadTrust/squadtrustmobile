import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import React, {useCallback, useState} from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {DEMO_MODE} from '../config';
import {LoanRow, loanApi, softposApi, trustApi} from '../services/api';
import {MainTabParamList, RootStackParamList} from '../navigation/types';
import {useMerchantStore} from '../state/merchant';

type Props = BottomTabScreenProps<MainTabParamList, 'Dashboard'>;

function koboToNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', {minimumFractionDigits: 0, maximumFractionDigits: 0});
}

function trustScoreColor(score: number): string {
  if (score >= 700) {return '#0B6E4F';}
  if (score >= 400) {return '#E8A317';}
  return '#E53E3E';
}

function trustScoreLabel(score: number): string {
  if (score >= 700) {return 'Excellent';}
  if (score >= 400) {return 'Fair';}
  if (score > 0) {return 'Low';}
  return 'No history yet';
}

function rankLabel(score: number): string {
  if (score >= 950) {return 'Platinum';}
  if (score >= 850) {return 'Gold';}
  if (score >= 700) {return 'Silver';}
  if (score >= 500) {return 'Bronze';}
  return 'Unranked';
}

function loanRepayAmount(principal: number, tenorDays: number): number {
  return Math.round(principal * (1 + 0.025 * (tenorDays / 30)));
}

function loanDaysLeft(approvedAt: string, tenorDays: number): number {
  const due = new Date(approvedAt).getTime() + tenorDays * 86_400_000;
  return Math.max(0, Math.ceil((due - Date.now()) / 86_400_000));
}

function loanDueDate(approvedAt: string, tenorDays: number): string {
  const due = new Date(new Date(approvedAt).getTime() + tenorDays * 86_400_000);
  return due.toLocaleDateString('en-NG', {day: 'numeric', month: 'short', year: 'numeric'});
}

export default function DashboardScreen(_props: Props): React.JSX.Element {
  const rootNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const merchant = useMerchantStore(s => s.merchant);
  const setMerchant = useMerchantStore(s => s.setMerchant);
  const [refreshing, setRefreshing] = useState(false);
  const [activeLoan, setActiveLoan] = useState<LoanRow | null>(null);
  const [repaying, setRepaying] = useState(false);

  const fetchData = useCallback(async () => {
    if (DEMO_MODE || !merchant) {return;}

    const todayStr = new Date().toISOString().split('T')[0];
    const [trustResult, salesResult, loanResult] = await Promise.allSettled([
      trustApi.score(merchant.id),
      softposApi.list(merchant.id, 1, 500, todayStr),
      loanApi.list(merchant.id),
    ]);

    const updates: Partial<typeof merchant> = {};

    if (trustResult.status === 'fulfilled') {
      const loanLimitKobo = Math.round(trustResult.value.loan_eligibility_naira * 100);
      updates.trustScore = trustResult.value.total_score;
      updates.loanEligible = loanLimitKobo > 0;
      updates.loanLimitKobo = loanLimitKobo;
    }

    if (salesResult.status === 'fulfilled') {
      updates.todaySalesKobo = salesResult.value.items
        .filter(tx => tx.status === 'success')
        .reduce((sum, tx) => sum + tx.amount_kobo, 0);
    }

    if (loanResult.status === 'fulfilled') {
      const active = loanResult.value.find(
        l => l.status === 'approved' || l.status === 'disbursed',
      ) ?? null;
      setActiveLoan(active);
    }

    if (Object.keys(updates).length > 0) {
      setMerchant({...merchant, ...updates});
    }
  }, [merchant, setMerchant]);

  // Re-fetch every time the dashboard comes into focus so loan state
  // is always current (handles navigating back from LoanScreen after applying).
  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  async function resolveActiveLoan(): Promise<LoanRow | null> {
    if (!merchant) {return null;}
    try {
      const loans = await loanApi.list(merchant.id);
      const fresh = loans.find(l => l.status === 'approved' || l.status === 'disbursed') ?? null;
      setActiveLoan(fresh);
      return fresh;
    } catch {
      return activeLoan; // fall back to cached value
    }
  }

  async function handlePayNow() {
    if (!merchant || !activeLoan) {return;}
    const repay = loanRepayAmount(activeLoan.amount_naira, activeLoan.tenor_days);
    Alert.alert(
      'Confirm Repayment',
      `₦${repay.toLocaleString('en-NG')} will be debited from your account to repay this loan.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Pay Now',
          style: 'default',
          onPress: async () => {
            setRepaying(true);
            try {
              const loan = await resolveActiveLoan();
              if (!loan) {
                Alert.alert('No Active Loan', 'Could not find an active loan to repay.');
                return;
              }
              await loanApi.repay(merchant.id, loan.id);
              setActiveLoan(null);
              Alert.alert('Loan Repaid', `Your loan of ₦${loan.amount_naira.toLocaleString('en-NG')} has been repaid. Great job!`);
            } catch (err: any) {
              Alert.alert('Error', err.message ?? 'Repayment failed. Try again.');
            } finally {
              setRepaying(false);
            }
          },
        },
      ],
    );
  }

  function handleAutoDebit() {
    if (!activeLoan || !merchant) {return;}
    const repay = loanRepayAmount(activeLoan.amount_naira, activeLoan.tenor_days);
    const dailyDebit = Math.ceil(repay / activeLoan.tenor_days);
    Alert.alert(
      'Set Up Auto-Debit',
      `₦${dailyDebit.toLocaleString('en-NG')} will be automatically deducted from your daily sales for ${activeLoan.tenor_days} days until your loan of ₦${repay.toLocaleString('en-NG')} is fully repaid.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Enable Auto-Debit',
          onPress: async () => {
            setRepaying(true);
            try {
              const loan = await resolveActiveLoan();
              if (!loan) {
                Alert.alert('No Active Loan', 'Could not find an active loan to set up auto-debit for.');
                return;
              }
              await loanApi.repay(merchant.id, loan.id);
              setActiveLoan(null);
              Alert.alert('Auto-Debit Enabled', `Daily deductions of ₦${dailyDebit.toLocaleString('en-NG')} have been scheduled from your sales.`);
            } catch (err: any) {
              Alert.alert('Error', err.message ?? 'Could not enable auto-debit.');
            } finally {
              setRepaying(false);
            }
          },
        },
      ],
    );
  }

  if (!merchant) {return <View />;}

  const scoreColor = trustScoreColor(merchant.trustScore);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#0B6E4F"
          colors={['#0B6E4F']}
        />
      }>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good day,</Text>
          <Text style={styles.name}>{merchant.name}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{merchant.name[0]}</Text>
        </View>
      </View>

      {/* Today's sales */}
      <View style={styles.salesCard}>
        <Text style={styles.salesLabel}>Today's Sales</Text>
        <Text style={styles.salesAmount}>₦{koboToNaira(merchant.todaySalesKobo)}</Text>
        <Text style={styles.salesSub}>Total received today</Text>
      </View>

      {/* Trust score */}
      <View style={[styles.scoreCard, {borderLeftColor: scoreColor}]}>
        <View style={styles.scoreHeader}>
          <Text style={styles.scoreTitle}>Trust Score</Text>
          <Text style={[styles.scoreLabel, {color: scoreColor}]}>
            {trustScoreLabel(merchant.trustScore)}
          </Text>
        </View>
        <Text style={[styles.scoreValue, {color: scoreColor}]}>
          {merchant.trustScore}
          <Text style={styles.scoreMax}> / 1000</Text>
        </Text>
        <View style={styles.scoreBar}>
          <View
            style={[
              styles.scoreBarFill,
              {width: `${(merchant.trustScore / 1000) * 100}%` as any, backgroundColor: scoreColor},
            ]}
          />
        </View>
        {merchant.trustScore > 0 && (
          <Text style={styles.scoreRank}>Rank: {rankLabel(merchant.trustScore)}</Text>
        )}
      </View>

      {/* Working Capital — active loan OR apply */}
      {activeLoan ? (
        <ActiveLoanCard
          loan={activeLoan}
          repaying={repaying}
          onPayNow={handlePayNow}
          onAutoDebit={handleAutoDebit}
          onViewDetails={() => rootNav.navigate('Loan')}
        />
      ) : (
        <View style={styles.loanCard}>
          <Text style={styles.loanTitle}>Working Capital</Text>
          {merchant.loanEligible ? (
            <>
              <Text style={styles.loanAmount}>₦{koboToNaira(merchant.loanLimitKobo)}</Text>
              <Text style={styles.loanSub}>Available — score qualifies</Text>
              <TouchableOpacity
                style={styles.loanBtn}
                onPress={() => rootNav.navigate('Loan')}
                activeOpacity={0.85}>
                <Text style={styles.loanBtnText}>Apply for Loan</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.loanLocked}>Not yet eligible</Text>
              <Text style={styles.loanSub}>Score below 500 — keep transacting to build trust</Text>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

// ── Active Loan Card ──────────────────────────────────────────────────────────

function ActiveLoanCard({
  loan,
  repaying,
  onPayNow,
  onAutoDebit,
  onViewDetails,
}: {
  loan: LoanRow;
  repaying: boolean;
  onPayNow: () => void;
  onAutoDebit: () => void;
  onViewDetails: () => void;
}) {
  const repay = loanRepayAmount(loan.amount_naira, loan.tenor_days);
  const daysLeft = loan.approved_at ? loanDaysLeft(loan.approved_at, loan.tenor_days) : loan.tenor_days;
  const dueDate = loan.approved_at ? loanDueDate(loan.approved_at, loan.tenor_days) : '—';
  const elapsed = loan.tenor_days - daysLeft;
  const progressPct = Math.min(100, Math.round((elapsed / loan.tenor_days) * 100));
  const isOverdue = daysLeft === 0;

  return (
    <View style={styles.activeLoanCard}>
      {/* Header row */}
      <View style={styles.activeLoanHeader}>
        <Text style={styles.loanTitle}>Working Capital</Text>
        <View style={[styles.activeBadge, isOverdue && styles.activeBadgeOverdue]}>
          <Text style={[styles.activeBadgeText, isOverdue && styles.activeBadgeTextOverdue]}>
            {isOverdue ? 'OVERDUE' : 'ACTIVE LOAN'}
          </Text>
        </View>
      </View>

      {/* Amount borrowed */}
      <Text style={styles.activeLoanAmount}>
        ₦{loan.amount_naira.toLocaleString('en-NG')}
      </Text>
      <Text style={styles.activeLoanSub}>
        borrowed · repay ₦{repay.toLocaleString('en-NG')} by {dueDate}
      </Text>

      {/* Time progress bar */}
      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            {width: `${progressPct}%` as any, backgroundColor: isOverdue ? '#E53E3E' : '#E8A317'},
          ]}
        />
      </View>
      <Text style={[styles.daysLeftText, isOverdue && {color: '#E53E3E'}]}>
        {isOverdue ? 'Payment overdue — please repay immediately' : `${daysLeft} of ${loan.tenor_days} days remaining`}
      </Text>

      {/* Repayment options */}
      <TouchableOpacity
        style={[styles.payNowBtn, repaying && styles.payNowBtnDisabled]}
        onPress={onPayNow}
        disabled={repaying}
        activeOpacity={0.85}>
        <Text style={styles.payNowBtnText}>
          {repaying ? 'Processing…' : `Pay Now — ₦${repay.toLocaleString('en-NG')}`}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.autoDebitBtn}
        onPress={onAutoDebit}
        disabled={repaying}
        activeOpacity={0.7}>
        <Text style={styles.autoDebitBtnText}>Set Up Auto-Debit from Sales</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={onViewDetails} activeOpacity={0.7}>
        <Text style={styles.viewDetailsText}>View loan details →</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA'},
  content: {padding: 20, paddingTop: 56},
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 24,
  },
  greeting: {fontSize: 14, color: '#999'},
  name: {fontSize: 22, fontWeight: '700', color: '#1A1A1A'},
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#0B6E4F', alignItems: 'center', justifyContent: 'center',
  },
  avatarText: {color: '#fff', fontWeight: '700', fontSize: 18},

  salesCard: {
    backgroundColor: '#0B6E4F', borderRadius: 16, padding: 24, marginBottom: 16,
  },
  salesLabel: {fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 4},
  salesAmount: {fontSize: 36, fontWeight: '800', color: '#fff', marginBottom: 4},
  salesSub: {fontSize: 12, color: 'rgba(255,255,255,0.6)'},

  scoreCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    marginBottom: 16, borderLeftWidth: 4, elevation: 1,
  },
  scoreHeader: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8},
  scoreTitle: {fontSize: 15, fontWeight: '600', color: '#1A1A1A'},
  scoreLabel: {fontSize: 13, fontWeight: '600'},
  scoreValue: {fontSize: 32, fontWeight: '800', marginBottom: 12},
  scoreMax: {fontSize: 16, color: '#BBB', fontWeight: '400'},
  scoreBar: {height: 6, backgroundColor: '#F0F0F0', borderRadius: 3, marginBottom: 8},
  scoreBarFill: {height: 6, borderRadius: 3},
  scoreRank: {fontSize: 11, color: '#999', marginTop: 2},

  // No active loan
  loanCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20, elevation: 1,
  },
  loanTitle: {fontSize: 15, fontWeight: '600', color: '#1A1A1A', marginBottom: 8},
  loanAmount: {fontSize: 28, fontWeight: '800', color: '#0B6E4F', marginBottom: 4},
  loanLocked: {fontSize: 18, fontWeight: '600', color: '#BBB', marginBottom: 4},
  loanSub: {fontSize: 12, color: '#999', marginBottom: 12},
  loanBtn: {
    backgroundColor: '#0B6E4F', borderRadius: 10,
    paddingVertical: 12, alignItems: 'center',
  },
  loanBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},

  // Active loan card
  activeLoanCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20, elevation: 1,
  },
  activeLoanHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 12,
  },
  activeBadge: {
    backgroundColor: '#FFF3CD', borderRadius: 6,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  activeBadgeOverdue: {backgroundColor: '#FFE8E8'},
  activeBadgeText: {fontSize: 10, fontWeight: '800', color: '#7A5700', letterSpacing: 0.5},
  activeBadgeTextOverdue: {color: '#C00'},
  activeLoanAmount: {
    fontSize: 30, fontWeight: '800', color: '#1A1A1A', marginBottom: 2,
  },
  activeLoanSub: {fontSize: 12, color: '#888', marginBottom: 14},
  progressBar: {
    height: 5, backgroundColor: '#F0F0F0', borderRadius: 3, marginBottom: 6,
  },
  progressFill: {height: 5, borderRadius: 3},
  daysLeftText: {fontSize: 11, color: '#999', marginBottom: 16},
  payNowBtn: {
    backgroundColor: '#1A1A1A', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
  },
  payNowBtnDisabled: {backgroundColor: '#CCC'},
  payNowBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  autoDebitBtn: {
    borderWidth: 1.5, borderColor: '#0B6E4F', borderRadius: 12,
    paddingVertical: 13, alignItems: 'center', marginBottom: 12,
  },
  autoDebitBtnText: {color: '#0B6E4F', fontWeight: '600', fontSize: 14},
  viewDetailsText: {
    color: '#0B6E4F', fontSize: 12, fontWeight: '600', textAlign: 'center',
  },
});
