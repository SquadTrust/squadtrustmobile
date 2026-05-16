import {NativeStackScreenProps} from '@react-navigation/native-stack';
import React, {useState} from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {RootStackParamList} from '../navigation/types';
import {DEMO_MODE} from '../config';
import {DEMO_MERCHANTS} from '../state/merchant';
import {useMerchantStore} from '../state/merchant';
import {api, softposApi} from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

interface MerchantRead {
  id: string;
  business_name: string;
  phone: string;
  email: string;
  trust_score: number;
  created_at: string;
}

function scoreToLoanCeiling(score: number): number {
  if (score >= 950) {return 200000000;} // ₦2M in kobo
  if (score >= 850) {return 50000000;}  // ₦500k
  if (score >= 700) {return 10000000;}  // ₦100k
  if (score >= 500) {return 2500000;}   // ₦25k
  return 0;
}

export default function LoginScreen({navigation}: Props): React.JSX.Element {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);

  const setMerchant = useMerchantStore(s => s.setMerchant);

  function handleGetOtp() {
    if (phone.length < 11) {
      Alert.alert('Invalid number', 'Enter an 11-digit phone number.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep('otp');
    }, 800);
  }

  async function handleVerify() {
    if (otp !== '1234') {
      Alert.alert('Incorrect OTP', 'The OTP you entered is incorrect. Please try again.');
      return;
    }

    setLoading(true);

    if (DEMO_MODE) {
      const merchant =
        DEMO_MERCHANTS[phone] ?? {
          ...DEMO_MERCHANTS['08023456789'],
          phone,
          name: 'Demo Merchant',
        };
      setMerchant(merchant);
      setLoading(false);
      navigation.replace('Main');
      return;
    }

    // Real backend lookup
    try {
      const data = await api.get<MerchantRead>(
        `/merchants/by-phone/${encodeURIComponent(phone)}`,
      );
      const loanLimitKobo = scoreToLoanCeiling(data.trust_score);

      // Register device as a soft terminal (best-effort, non-blocking)
      let terminalId: string | undefined;
      try {
        const reg = await softposApi.register(data.id);
        terminalId = reg.terminal_id;
      } catch {
        // non-critical — proceed without terminal ID
      }

      setMerchant({
        id: data.id,
        name: data.business_name,
        phone: data.phone,
        trustScore: data.trust_score,
        todaySalesKobo: 0,
        squadMerchantId: 'SBWCKYR7RP',
        loanEligible: loanLimitKobo > 0,
        loanLimitKobo,
        terminalId,
      });
      navigation.replace('Main');
    } catch {
      Alert.alert(
        'Not Found',
        'No merchant account found for this number. Make sure the backend is running and seeded.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <Text style={styles.logo}>SquadTrust</Text>
        <Text style={styles.tagline}>Merchant Portal</Text>

        {step === 'phone' ? (
          <>
            <Text style={styles.label}>Phone number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="080XXXXXXXX"
              maxLength={11}
            />
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleGetOtp}
              disabled={loading}>
              <Text style={styles.btnText}>{loading ? 'Sending…' : 'Get OTP'}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>Enter OTP sent to {phone}</Text>
            <TextInput
              style={styles.input}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              placeholder="4-digit OTP"
              maxLength={4}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleVerify}
              disabled={loading}>
              <Text style={styles.btnText}>{loading ? 'Verifying…' : 'Verify & Login'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('phone')} style={styles.back}>
              <Text style={styles.backText}>Change number</Text>
            </TouchableOpacity>
          </>
        )}

      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff'},
  inner: {flex: 1, justifyContent: 'center', paddingHorizontal: 28},
  logo: {fontSize: 32, fontWeight: '800', color: '#0B6E4F', marginBottom: 4},
  tagline: {fontSize: 15, color: '#999', marginBottom: 48},
  label: {fontSize: 14, color: '#444', marginBottom: 8, fontWeight: '500'},
  input: {
    borderWidth: 1.5,
    borderColor: '#DDD',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    marginBottom: 16,
    color: '#1A1A1A',
  },
  btn: {
    backgroundColor: '#0B6E4F',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnDisabled: {backgroundColor: '#AAA'},
  btnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  back: {marginTop: 16, alignItems: 'center'},
  backText: {color: '#0B6E4F', fontSize: 14},
});
