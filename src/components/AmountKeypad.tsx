import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View, Platform} from 'react-native';

interface Props {
  amountNaira: number;
  onChange: (amountNaira: number) => void;
}

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', '⌫'],
];

function formatDisplay(amount: number): string {
  if (amount === 0) {return '';}
  const [int, dec] = String(amount).split('.');
  const formatted = Number(int).toLocaleString('en-NG');
  return dec !== undefined ? `${formatted}.${dec}` : formatted;
}

export default function AmountKeypad({amountNaira, onChange}: Props): React.JSX.Element {
  function handleKey(key: string) {
    const current = amountNaira === 0 ? '' : String(amountNaira);
    if (key === '⌫') {
      const next = current.slice(0, -1);
      onChange(next === '' || next === '.' ? 0 : parseFloat(next));
      return;
    }
    if (key === '.' && current.includes('.')) {return;}
    const next = current + key;
    const parsed = parseFloat(next);
    if (!isNaN(parsed) && parsed <= 9_999_999) {onChange(parsed);}
  }

  const display = formatDisplay(amountNaira);

  return (
    <View style={styles.wrapper}>
      {/* Amount display */}
      <View style={styles.display}>
        <Text style={styles.currency}>₦</Text>
        <Text style={[styles.amount, !display && styles.placeholder]}>
          {display || '0'}
        </Text>
      </View>

      {/* Key grid */}
      <View style={styles.grid}>
        {ROWS.map((row, ri) => (
          <View key={ri} style={styles.row}>
            {row.map(key => (
              <TouchableOpacity
                key={key}
                style={[styles.keyWrap]}
                onPress={() => handleKey(key)}
                activeOpacity={0.6}>
                <View style={[styles.key, key === '⌫' && styles.keyDelete]}>
                  <Text style={[styles.keyText, key === '⌫' && styles.keyDeleteText]}>
                    {key}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    width: '100%',
  },
  display: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingBottom: 28,
  },
  currency: {
    fontSize: 32,
    fontWeight: '300',
    color: '#888',
    marginRight: 4,
    marginBottom: 4,
  },
  amount: {
    fontSize: 56,
    fontWeight: '700',
    color: '#1A1A1A',
    letterSpacing: -2,
    includeFontPadding: false,
  },
  placeholder: {
    color: '#CCC',
  },
  grid: {
    flex: 1,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  keyWrap: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  key: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyDelete: {
    backgroundColor: '#FFE8E8',
  },
  keyText: {
    fontSize: 26,
    fontWeight: '500',
    color: '#1C1C1E',
    textAlign: 'center',
    includeFontPadding: false,
    ...Platform.select({android: {textAlignVertical: 'center'}}),
  },
  keyDeleteText: {
    fontSize: 22,
    color: '#D00',
  },
});
