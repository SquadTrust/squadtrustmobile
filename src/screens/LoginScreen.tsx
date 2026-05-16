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
import {softposApi, merchantsApi} from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

function scoreToLoanCeiling(score: number): number {
  if (score >= 950) {return 200000000;} // ₦2M in kobo
  if (score >= 850) {return 50000000;}  // ₦500k
  if (score >= 700) {return 10000000;}  // ₦100k
  if (score >= 500) {return 2500000;}   // ₦25k
  return 0;
}

export default function LoginScreen({navigation}: Props): React.JSX.Element {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'phone' | 'password'>('phone');
  const [loading, setLoading] = useState(false);

  const setMerchant = useMerchantStore(s => s.setMerchant);

  function handleNext() {
    if (phone.length < 11) {
      Alert.alert('Invalid number', 'Enter an 11-digit phone number.');
      return;
    }
    setStep('password');
  }

  async function handleLogin() {
    if (!password) {
      Alert.alert('Password required', 'Please enter your password.');
      return;
    }
    setLoading(true);

    if (DEMO_MODE) {
      // Demo: any password accepted for seeded merchants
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

    try {
      const data = await merchantsApi.login(phone, password);
      const loanLimitKobo = scoreToLoanCeiling(data.trust_score);

      let terminalId: string | undefined;
      try {
        const reg = await softposApi.register(data.id);
        terminalId = reg.terminal_id;
      } catch {
        // non-critical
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
      Alert.alert('Login failed', 'Invalid phone number or password.');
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
              style={styles.btn}
              onPress={handleNext}>
              <Text style={styles.btnText}>Continue</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>Password for {phone}</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              secureTextEntry
              autoFocus
            />
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleLogin}
              disabled={loading}>
              <Text style={styles.btnText}>{loading ? 'Signing in…' : 'Sign In'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setStep('phone'); setPassword(''); }} style={styles.back}>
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
