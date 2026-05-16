import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import React, {useState} from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {MainTabParamList, RootStackParamList} from '../navigation/types';
import {api} from '../services/api';
import {useMerchantStore} from '../state/merchant';

type Props = BottomTabScreenProps<MainTabParamList, 'Profile'>;

function koboToNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function rankLabel(score: number): string {
  if (score >= 950) {return 'Platinum';}
  if (score >= 850) {return 'Gold';}
  if (score >= 700) {return 'Silver';}
  if (score >= 500) {return 'Bronze';}
  return 'Unranked';
}

export default function ProfileScreen(_props: Props): React.JSX.Element {
  const merchant = useMerchantStore(s => s.merchant);
  const setMerchant = useMerchantStore(s => s.setMerchant);
  const clearMerchant = useMerchantStore(s => s.clearMerchant);
  const rootNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [name, setName] = useState(merchant?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [nameChanged, setNameChanged] = useState(false);

  if (!merchant) {return <View />;}

  const scoreColor =
    merchant.trustScore >= 700
      ? '#0B6E4F'
      : merchant.trustScore >= 400
      ? '#E8A317'
      : '#E53E3E';

  async function handleSave() {
    if (!name.trim() || !nameChanged) {return;}
    setSaving(true);
    try {
      await api.put(`/merchants/${merchant!.id}`, {business_name: name.trim()});
    } catch {
      // persist locally even if backend call fails
    }
    setMerchant({...merchant!, name: name.trim()});
    setNameChanged(false);
    setSaving(false);
  }

  function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          clearMerchant();
          rootNav.replace('Login');
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{merchant.name[0].toUpperCase()}</Text>
        </View>
        <Text style={styles.phoneText}>{merchant.phone}</Text>
      </View>

      {/* Business name */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Business Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={v => {
            setName(v);
            setNameChanged(true);
          }}
          placeholder="Your business name"
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />
        {nameChanged && (
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}>
            <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save changes'}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Trust score summary */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Trust Score</Text>
        <View style={styles.scoreRow}>
          <Text style={[styles.scoreValue, {color: scoreColor}]}>
            {merchant.trustScore}
            <Text style={styles.scoreMax}> / 1000</Text>
          </Text>
          {merchant.trustScore > 0 && (
            <View style={[styles.rankBadge, {backgroundColor: scoreColor + '1A'}]}>
              <Text style={[styles.rankText, {color: scoreColor}]}>
                {rankLabel(merchant.trustScore)}
              </Text>
            </View>
          )}
        </View>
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
      </View>

      {/* Loan eligibility */}
      {merchant.loanEligible && (
        <View style={[styles.card, styles.loanCard]}>
          <Text style={styles.cardLabel}>Working Capital</Text>
          <Text style={styles.loanAmount}>₦{koboToNaira(merchant.loanLimitKobo)}</Text>
          <Text style={styles.loanSub}>Available loan limit</Text>
        </View>
      )}

      {/* Sign out */}
      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8F9FA'},
  content: {padding: 20, paddingTop: 60, paddingBottom: 40},
  avatarSection: {alignItems: 'center', marginBottom: 28},
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#0B6E4F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: {color: '#fff', fontWeight: '800', fontSize: 32},
  phoneText: {fontSize: 14, color: '#666', fontWeight: '500'},
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    elevation: 1,
  },
  cardLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1A1A1A',
  },
  saveBtn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  saveBtnDisabled: {backgroundColor: '#AAA'},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  scoreValue: {fontSize: 28, fontWeight: '800'},
  scoreMax: {fontSize: 14, color: '#BBB', fontWeight: '400'},
  rankBadge: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8},
  rankText: {fontSize: 13, fontWeight: '700'},
  scoreBar: {height: 6, backgroundColor: '#F0F0F0', borderRadius: 3},
  scoreBarFill: {height: 6, borderRadius: 3},
  loanCard: {},
  loanAmount: {fontSize: 26, fontWeight: '800', color: '#0B6E4F', marginBottom: 4},
  loanSub: {fontSize: 12, color: '#999'},
  signOutBtn: {
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: '#E53E3E',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  signOutText: {color: '#E53E3E', fontWeight: '700', fontSize: 15},
});
