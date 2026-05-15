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
import {DEMO_MERCHANTS} from '../state/merchant';
import {useMerchantStore} from '../state/merchant';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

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

  function handleVerify() {
    // Demo: OTP 1234 always works. Any registered demo phone logs in as that merchant.
    if (otp !== '1234') {
      Alert.alert('Wrong OTP', 'Use 1234 for the demo.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const merchant =
        DEMO_MERCHANTS[phone] ?? {
          ...DEMO_MERCHANTS['08000000001'],
          phone,
          name: 'Demo Merchant',
        };
      setMerchant(merchant);
      setLoading(false);
      navigation.replace('Main');
    }, 600);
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

        <Text style={styles.hint}>Demo: use any 11-digit number + OTP 1234{'\n'}Try 08000000001 for Aisha Mohammed</Text>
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
  hint: {
    marginTop: 48,
    fontSize: 12,
    color: '#BBB',
    textAlign: 'center',
    lineHeight: 18,
  },
});
