import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, Text, View} from 'react-native';

interface Props {
  amountNaira: number;
  label?: string;
}

function formatNaira(koboAmount: number): string {
  return `₦${koboAmount.toLocaleString('en-NG')}`;
}

export default function TapAnimation({amountNaira, label = 'Hold your phone near the buyer'}: Props): React.JSX.Element {
  const pulse1 = useRef(new Animated.Value(0.6)).current;
  const pulse2 = useRef(new Animated.Value(0.4)).current;
  const pulse3 = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    function createPulse(value: Animated.Value, delay: number) {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: delay === 0 ? 0.6 : delay === 300 ? 0.4 : 0.2,
            duration: 900,
            useNativeDriver: true,
          }),
        ]),
      );
    }

    const a1 = createPulse(pulse1, 0);
    const a2 = createPulse(pulse2, 300);
    const a3 = createPulse(pulse3, 600);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [pulse1, pulse2, pulse3]);

  return (
    <View style={styles.container}>
      <View style={styles.rings}>
        <Animated.View style={[styles.ring, styles.ring3, {opacity: pulse3}]} />
        <Animated.View style={[styles.ring, styles.ring2, {opacity: pulse2}]} />
        <Animated.View style={[styles.ring, styles.ring1, {opacity: pulse1}]} />
        <View style={styles.center}>
          <Text style={styles.nfcIcon}>NFC</Text>
        </View>
      </View>
      <Text style={styles.amount}>{formatNaira(amountNaira)}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  rings: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#0B6E4F',
  },
  ring1: {width: 80, height: 80},
  ring2: {width: 120, height: 120},
  ring3: {width: 160, height: 160},
  center: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#0B6E4F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nfcIcon: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  amount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#0B6E4F',
    marginBottom: 8,
  },
  label: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});
