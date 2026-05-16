import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import Svg, {Circle, Path} from 'react-native-svg';

// Standard contactless/NFC payment symbol — three arcs radiating right from a dot
function ContactlessIcon() {
  return (
    <Svg width={44} height={44} viewBox="0 0 40 40" fill="none">
      {/* Source dot */}
      <Circle cx={13} cy={20} r={2.5} fill="#fff" />
      {/* Inner arc */}
      <Path
        d="M18 13.5 A9 9 0 0 1 18 26.5"
        stroke="#fff"
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      {/* Middle arc */}
      <Path
        d="M22 9.5 A14 14 0 0 1 22 30.5"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      {/* Outer arc */}
      <Path
        d="M26 5.5 A19 19 0 0 1 26 34.5"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

export default function TapAnimation(): React.JSX.Element {
  const s1 = useRef(new Animated.Value(1)).current;
  const s2 = useRef(new Animated.Value(1)).current;
  const s3 = useRef(new Animated.Value(1)).current;
  const o1 = useRef(new Animated.Value(0.55)).current;
  const o2 = useRef(new Animated.Value(0.3)).current;
  const o3 = useRef(new Animated.Value(0.12)).current;

  useEffect(() => {
    function ripple(scale: Animated.Value, opacity: Animated.Value, delay: number, baseOpacity: number) {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scale, {toValue: 1.22, duration: 1000, useNativeDriver: true}),
            Animated.timing(opacity, {toValue: 0, duration: 1000, useNativeDriver: true}),
          ]),
          Animated.parallel([
            Animated.timing(scale, {toValue: 1, duration: 0, useNativeDriver: true}),
            Animated.timing(opacity, {toValue: baseOpacity, duration: 0, useNativeDriver: true}),
          ]),
        ]),
      );
    }

    const a1 = ripple(s1, o1, 0, 0.55);
    const a2 = ripple(s2, o2, 380, 0.3);
    const a3 = ripple(s3, o3, 760, 0.12);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, [s1, s2, s3, o1, o2, o3]);

  return (
    <View style={styles.container}>
      {/* Ripple rings */}
      <Animated.View style={[styles.ring, styles.ring3, {transform: [{scale: s3}], opacity: o3}]} />
      <Animated.View style={[styles.ring, styles.ring2, {transform: [{scale: s2}], opacity: o2}]} />
      <Animated.View style={[styles.ring, styles.ring1, {transform: [{scale: s1}], opacity: o1}]} />
      {/* Center button */}
      <View style={styles.center}>
        <ContactlessIcon />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  ring1: {width: 90, height: 90},
  ring2: {width: 138, height: 138},
  ring3: {width: 186, height: 186},
  center: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
