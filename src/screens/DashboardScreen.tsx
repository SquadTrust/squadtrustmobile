import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import React, {useEffect, useRef} from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {DEMO_MODE} from '../config';
import {trustApi} from '../services/api';
import {MainTabParamList} from '../navigation/types';
import {useMerchantStore} from '../state/merchant';

type Props = BottomTabScreenProps<MainTabParamList, 'Dashboard'>;

function koboToNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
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

export default function DashboardScreen({navigation}: Props): React.JSX.Element {
  const merchant = useMerchantStore(s => s.merchant);
  const setMerchant = useMerchantStore(s => s.setMerchant);
  const hasFetched = useRef(false);

  useEffect(() => {
    if (DEMO_MODE || !merchant || hasFetched.current) {return;}
    hasFetched.current = true;

    trustApi.score(merchant.id).then(data => {
      const loanLimitKobo = Math.round(data.loan_eligibility_naira * 100);
      setMerchant({
        ...merchant,
        trustScore: data.total_score,
        loanEligible: loanLimitKobo > 0,
        loanLimitKobo,
      });
    }).catch(() => {
      // keep stale login-time data on error
    });
  }, [merchant, setMerchant]);

  if (!merchant) {return <View />;}

  const scoreColor = trustScoreColor(merchant.trustScore);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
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

      {/* Today's sales card */}
      <View style={styles.salesCard}>
        <Text style={styles.salesLabel}>Today's Sales</Text>
        <Text style={styles.salesAmount}>₦{koboToNaira(merchant.todaySalesKobo)}</Text>
        <Text style={styles.salesSub}>Total received today</Text>
      </View>

      {/* Trust score card */}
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
              {
                width: `${(merchant.trustScore / 1000) * 100}%` as any,
                backgroundColor: scoreColor,
              },
            ]}
          />
        </View>
        {merchant.trustScore > 0 && (
          <Text style={styles.scoreRank}>Rank: {rankLabel(merchant.trustScore)}</Text>
        )}
      </View>

      {/* Loan eligibility */}
      <View style={styles.loanCard}>
        <Text style={styles.loanTitle}>Working Capital</Text>
        {merchant.loanEligible ? (
          <>
            <Text style={styles.loanAmount}>₦{koboToNaira(merchant.loanLimitKobo)}</Text>
            <Text style={styles.loanSub}>Available — score qualifies</Text>
            <TouchableOpacity
              style={styles.loanBtn}
              onPress={() => navigation.navigate('Dashboard')}>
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
    </ScrollView>
  );
}

function rankLabel(score: number): string {
  if (score >= 950) {return 'Platinum';}
  if (score >= 850) {return 'Gold';}
  if (score >= 700) {return 'Silver';}
  if (score >= 500) {return 'Bronze';}
  return 'Unranked';
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA'},
  content: {padding: 20, paddingTop: 56},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {fontSize: 14, color: '#999'},
  name: {fontSize: 22, fontWeight: '700', color: '#1A1A1A'},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0B6E4F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {color: '#fff', fontWeight: '700', fontSize: 18},
  salesCard: {
    backgroundColor: '#0B6E4F',
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
  },
  salesLabel: {fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 4},
  salesAmount: {fontSize: 36, fontWeight: '800', color: '#fff', marginBottom: 4},
  salesSub: {fontSize: 12, color: 'rgba(255,255,255,0.6)'},
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderLeftWidth: 4,
    elevation: 1,
  },
  scoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  scoreTitle: {fontSize: 15, fontWeight: '600', color: '#1A1A1A'},
  scoreLabel: {fontSize: 13, fontWeight: '600'},
  scoreValue: {fontSize: 32, fontWeight: '800', marginBottom: 12},
  scoreMax: {fontSize: 16, color: '#BBB', fontWeight: '400'},
  scoreBar: {height: 6, backgroundColor: '#F0F0F0', borderRadius: 3, marginBottom: 8},
  scoreBarFill: {height: 6, borderRadius: 3},
  scoreRank: {fontSize: 11, color: '#999', marginTop: 2},
  loanCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    elevation: 1,
  },
  loanTitle: {fontSize: 15, fontWeight: '600', color: '#1A1A1A', marginBottom: 8},
  loanAmount: {fontSize: 28, fontWeight: '800', color: '#0B6E4F', marginBottom: 4},
  loanLocked: {fontSize: 18, fontWeight: '600', color: '#BBB', marginBottom: 4},
  loanSub: {fontSize: 12, color: '#999', marginBottom: 12},
  loanBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  loanBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
});
