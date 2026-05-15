import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';

interface Props {
  amountNaira: number;
  onChange: (amountNaira: number) => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

function formatNaira(amount: number): string {
  if (amount === 0) {return '0';}
  return amount.toLocaleString('en-NG', {minimumFractionDigits: 0, maximumFractionDigits: 2});
}

export default function AmountKeypad({amountNaira, onChange}: Props): React.JSX.Element {
  function handleKey(key: string) {
    const current = amountNaira === 0 ? '' : String(amountNaira);

    if (key === '⌫') {
      const next = current.slice(0, -1);
      onChange(next === '' ? 0 : parseFloat(next));
      return;
    }

    if (key === '.' && current.includes('.')) {return;}

    const next = current + key;
    const parsed = parseFloat(next);

    if (!isNaN(parsed) && parsed <= 9999999) {
      onChange(parsed);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.display}>
        <Text style={styles.currency}>NGN</Text>
        <Text style={styles.amount}>{formatNaira(amountNaira)}</Text>
      </View>
      <View style={styles.grid}>
        {KEYS.map(key => (
          <TouchableOpacity
            key={key}
            style={[styles.key, key === '⌫' && styles.keyDelete]}
            onPress={() => handleKey(key)}
            activeOpacity={0.7}>
            <Text style={[styles.keyText, key === '⌫' && styles.keyDeleteText]}>
              {key}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  display: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
    marginBottom: 16,
  },
  currency: {
    fontSize: 18,
    color: '#999',
    marginRight: 8,
    fontWeight: '500',
  },
  amount: {
    fontSize: 48,
    fontWeight: '700',
    color: '#0B6E4F',
    letterSpacing: -1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
  },
  key: {
    width: '33.33%',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyDelete: {
    backgroundColor: '#FFF5F5',
    borderRadius: 12,
  },
  keyText: {
    fontSize: 24,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  keyDeleteText: {
    color: '#E53E3E',
  },
});
