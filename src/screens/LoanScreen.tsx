import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {LoanEligibilityResponse, LoanRow, loanApi} from '../services/api';
import {useMerchantStore} from '../state/merchant';
import {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Loan'>;

const TENORS = [30, 60, 90] as const;

const STATUS_COLOR: Record<string, string> = {
  approved: '#3182CE',
  disbursed: '#0B6E4F',
  repaid: '#999',
  defaulted: '#E53E3E',
};

function repaymentAmount(principal: number, tenorDays: number, monthlyRate: number): number {
  const months = tenorDays / 30;
  return Math.round(principal * (1 + (monthlyRate / 100) * months));
}

function daysLeft(approvedAt: string, tenorDays: number): number {
  const due = new Date(approvedAt).getTime() + tenorDays * 86400000;
  return Math.max(0, Math.ceil((due - Date.now()) / 86400000));
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', {day: 'numeric', month: 'short', year: 'numeric'});
}

function ActiveLoanView({loan, interestRate}: {loan: LoanRow; interestRate: number}) {
  const repay = repaymentAmount(loan.amount_naira, loan.tenor_days, interestRate);
  const remaining = loan.approved_at ? daysLeft(loan.approved_at, loan.tenor_days) : null;
  const dueDate = loan.approved_at
    ? formatDate(new Date(new Date(loan.approved_at).getTime() + loan.tenor_days * 86400000).toISOString())
    : '—';
  const statusColor = STATUS_COLOR[loan.status] ?? '#999';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.activeBanner}>
        <Text style={styles.activeBannerLabel}>Active Loan</Text>
        <Text style={styles.activeBannerAmount}>₦{loan.amount_naira.toLocaleString('en-NG')}</Text>
        <View style={[styles.statusBadge, {backgroundColor: statusColor + '22', borderColor: statusColor}]}>
          <Text style={[styles.statusBadgeText, {color: statusColor}]}>{loan.status.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.detailCard}>
        <Row label="Approved" value={loan.approved_at ? formatDate(loan.approved_at) : '—'} />
        <Row label="Tenor" value={`${loan.tenor_days} days`} />
        <Row label="Due date" value={dueDate} />
        {remaining !== null && (
          <Row
            label="Days remaining"
            value={remaining === 0 ? 'Overdue' : `${remaining} days`}
            valueColor={remaining === 0 ? '#E53E3E' : undefined}
          />
        )}
        <View style={styles.divider} />
        <Row label="Principal" value={`₦${loan.amount_naira.toLocaleString('en-NG')}`} />
        <Row
          label={`Interest (${interestRate}% × ${loan.tenor_days / 30}mo)`}
          value={`₦${(repay - loan.amount_naira).toLocaleString('en-NG')}`}
        />
        <Row
          label="Total repayment"
          value={`₦${repay.toLocaleString('en-NG')}`}
          bold
          valueColor="#0B6E4F"
        />
      </View>

      <View style={styles.noNewLoanBox}>
        <Text style={styles.noNewLoanText}>
          You cannot apply for a new loan until this one is fully repaid.
        </Text>
      </View>
    </ScrollView>
  );
}

function Row({
  label,
  value,
  bold,
  valueColor,
}: {
  label: string;
  value: string;
  bold?: boolean;
  valueColor?: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowLabelBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowValueBold, valueColor ? {color: valueColor} : null]}>
        {value}
      </Text>
    </View>
  );
}

export default function LoanScreen({navigation}: Props): React.JSX.Element {
  const merchant = useMerchantStore(s => s.merchant);
  const [eligibility, setEligibility] = useState<LoanEligibilityResponse | null>(null);
  const [activeLoan, setActiveLoan] = useState<LoanRow | null | undefined>(undefined); // undefined = loading
  const [loading, setLoading] = useState(true);
  const [amountText, setAmountText] = useState('');
  const [tenor, setTenor] = useState<30 | 60 | 90>(30);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [approvalMessage, setApprovalMessage] = useState('');

  useEffect(() => {
    if (!merchant) {return;}
    Promise.allSettled([
      loanApi.eligibility(merchant.id),
      loanApi.list(merchant.id),
    ]).then(([eligResult, loansResult]) => {
      if (eligResult.status === 'fulfilled') {
        setEligibility(eligResult.value);
        setTenor(eligResult.value.recommended_tenor_days as 30 | 60 | 90);
      } else {
        Alert.alert('Error', 'Could not load eligibility. Check your connection.');
      }
      if (loansResult.status === 'fulfilled') {
        const active = loansResult.value.find(
          l => l.status === 'approved' || l.status === 'disbursed',
        ) ?? null;
        setActiveLoan(active);
      } else {
        setActiveLoan(null);
      }
      setLoading(false);
    });
  }, [merchant]);

  async function handleApply() {
    if (!merchant || !eligibility) {return;}
    const amount = parseInt(amountText.replace(/,/g, ''), 10);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount to apply for.');
      return;
    }
    if (amount > eligibility.max_amount_naira) {
      Alert.alert(
        'Exceeds limit',
        `Your current ceiling is ₦${eligibility.max_amount_naira.toLocaleString('en-NG')}.`,
      );
      return;
    }
    setApplying(true);
    try {
      const res = await loanApi.apply(merchant.id, amount, tenor);
      const now = new Date().toISOString();
      setActiveLoan({
        id: res.loan_id,
        merchant_id: merchant.id,
        amount_naira: res.amount_naira,
        tenor_days: res.tenor_days,
        status: res.status as LoanRow['status'],
        approved_at: now,
        disbursed_at: null,
        created_at: now,
      });
      setApprovalMessage(res.message);
      setApplied(true);
    } catch (err: any) {
      Alert.alert('Application failed', err.message ?? 'Please try again.');
    } finally {
      setApplying(false);
    }
  }

  if (loading || activeLoan === undefined) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0B6E4F" />
      </View>
    );
  }

  if (applied) {
    return (
      <View style={styles.centered}>
        <View style={styles.successCircle}>
          <Text style={styles.successCheck}>✓</Text>
        </View>
        <Text style={styles.successTitle}>Loan Approved!</Text>
        <Text style={styles.successMsg}>{approvalMessage}</Text>
        <TouchableOpacity style={styles.doneBtn} onPress={() => setApplied(false)}>
          <Text style={styles.doneBtnText}>View Loan Details</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Back to Dashboard</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (activeLoan) {
    return (
      <ActiveLoanView
        loan={activeLoan}
        interestRate={eligibility?.interest_rate_monthly ?? 2.5}
      />
    );
  }

  if (!eligibility) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Could not load eligibility data.</Text>
      </View>
    );
  }

  const amount = parseInt(amountText.replace(/,/g, ''), 10) || 0;
  const repay = amount > 0 ? repaymentAmount(amount, tenor, eligibility.interest_rate_monthly) : 0;
  const canApply = amount > 0 && amount <= eligibility.max_amount_naira;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Eligibility banner */}
      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>You qualify for up to</Text>
        <Text style={styles.bannerAmount}>
          ₦{eligibility.max_amount_naira.toLocaleString('en-NG')}
        </Text>
        <Text style={styles.bannerSub}>
          Score {eligibility.trust_score}/1000 · {eligibility.interest_rate_monthly}% /month
        </Text>
      </View>

      <View style={styles.explanationBox}>
        <Text style={styles.explanationText}>{eligibility.explanation}</Text>
      </View>

      <Text style={styles.label}>Loan amount (₦)</Text>
      <View style={styles.inputRow}>
        <Text style={styles.nairaSign}>₦</Text>
        <TextInput
          style={styles.amountInput}
          value={amountText}
          onChangeText={t => setAmountText(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={`Up to ${eligibility.max_amount_naira.toLocaleString('en-NG')}`}
          placeholderTextColor="#BBB"
        />
      </View>

      <Text style={styles.label}>Repayment period</Text>
      <View style={styles.tenorRow}>
        {TENORS.map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.tenorBtn, tenor === t && styles.tenorBtnActive]}
            onPress={() => setTenor(t)}
            activeOpacity={0.7}>
            <Text style={[styles.tenorBtnText, tenor === t && styles.tenorBtnTextActive]}>
              {t} days
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {amount > 0 && (
        <View style={styles.summaryBox}>
          <Row label="Principal" value={`₦${amount.toLocaleString('en-NG')}`} />
          <Row
            label={`Interest (${eligibility.interest_rate_monthly}% × ${tenor / 30}mo)`}
            value={`₦${(repay - amount).toLocaleString('en-NG')}`}
          />
          <View style={styles.divider} />
          <Row label="Total repayment" value={`₦${repay.toLocaleString('en-NG')}`} bold valueColor="#0B6E4F" />
        </View>
      )}

      <TouchableOpacity
        style={[styles.applyBtn, (!canApply || applying) && styles.applyBtnDisabled]}
        onPress={handleApply}
        disabled={!canApply || applying}
        activeOpacity={0.8}>
        {applying ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.applyBtnText}>Apply Now</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA'},
  content: {padding: 20, paddingBottom: 48},
  centered: {flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8F9FA', padding: 24},
  errorText: {color: '#E53E3E', fontSize: 15, textAlign: 'center'},

  // Application form
  banner: {
    backgroundColor: '#0B6E4F',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  bannerLabel: {color: 'rgba(255,255,255,0.7)', fontSize: 13, marginBottom: 4},
  bannerAmount: {color: '#fff', fontSize: 40, fontWeight: '800', marginBottom: 4},
  bannerSub: {color: 'rgba(255,255,255,0.65)', fontSize: 12},
  explanationBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderLeftWidth: 3,
    borderLeftColor: '#0B6E4F',
  },
  explanationText: {fontSize: 13, color: '#555', lineHeight: 20},
  label: {fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 8},
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DDD',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  nairaSign: {fontSize: 20, color: '#555', marginRight: 4},
  amountInput: {flex: 1, fontSize: 22, fontWeight: '700', color: '#1A1A1A', paddingVertical: 14},
  tenorRow: {flexDirection: 'row', gap: 10, marginBottom: 24},
  tenorBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#DDD',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  tenorBtnActive: {borderColor: '#0B6E4F', backgroundColor: '#EAF5F0'},
  tenorBtnText: {fontSize: 13, fontWeight: '600', color: '#999'},
  tenorBtnTextActive: {color: '#0B6E4F'},
  summaryBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  divider: {height: 1, backgroundColor: '#F0F0F0', marginVertical: 10},
  applyBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
  },
  applyBtnDisabled: {backgroundColor: '#BBB'},
  applyBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},

  // Active loan view
  activeBanner: {
    backgroundColor: '#1A3C5E',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  activeBannerLabel: {color: 'rgba(255,255,255,0.6)', fontSize: 13, marginBottom: 4},
  activeBannerAmount: {color: '#fff', fontSize: 40, fontWeight: '800', marginBottom: 12},
  statusBadge: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statusBadgeText: {fontSize: 11, fontWeight: '700'},
  detailCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  row: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6},
  rowLabel: {fontSize: 13, color: '#666'},
  rowLabelBold: {fontWeight: '700', color: '#1A1A1A'},
  rowValue: {fontSize: 13, color: '#1A1A1A', fontWeight: '500'},
  rowValueBold: {fontWeight: '800', fontSize: 15},
  noNewLoanBox: {
    backgroundColor: '#FFF8E6',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#E8A317',
  },
  noNewLoanText: {fontSize: 13, color: '#7A5700', lineHeight: 20},

  // Success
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
  successTitle: {fontSize: 24, fontWeight: '800', color: '#0B6E4F', marginBottom: 12},
  successMsg: {
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  doneBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 40,
    marginBottom: 12,
  },
  doneBtnText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  backBtn: {paddingVertical: 12, paddingHorizontal: 40},
  backBtnText: {color: '#0B6E4F', fontSize: 14, fontWeight: '600'},
});
