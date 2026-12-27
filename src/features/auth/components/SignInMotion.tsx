/** The moving parts of signing in, as on the website. Pictures only: every message stays in text next to them. */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { AppText } from '../../../components/ui/AppText';
import { OTP_LENGTH } from '../../../constants/auth';
import { colors, fieldFocus, radius, spacing } from '../../../design-system';
import { Text } from '../../../components/ui/nativeText';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const springy = Easing.bezier(0.34, 1.5, 0.64, 1);

interface Play {
  ms: number;
  delay?: number;
  easing?: (value: number) => number;
  /** For anything other than opacity and transforms. */
  native?: boolean;
}

/** Goes from 0 to 1 once, when the component appears. With less motion it is 1 from the start. */
function usePlayOnce({ ms, delay = 0, easing = Easing.out(Easing.quad), native = true }: Play) {
  const still = useReducedMotion();
  const value = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      return undefined;
    }
    const play = Animated.timing(value, { toValue: 1, duration: ms, delay, easing, useNativeDriver: native });
    play.start();
    return () => play.stop();
  }, []);
  return value;
}

/** Goes from 0 to 1 again and again while `on`; back to 0 after. */
function useLoop(on: boolean, ms: number, delay = 0) {
  const still = useReducedMotion();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || still) {
      return undefined;
    }
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
      value.setValue(0);
    };
  }, [delay, ms, on, still, value]);
  return value;
}

/** Springs its content in; `second` comes just after the first. */
export function PopIn({ second = false, children }: { second?: boolean; children: ReactNode }) {
  const shown = usePlayOnce({ ms: 450, delay: second ? 220 : 100, easing: springy });
  const rotate = shown.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] });
  return <Animated.View style={{ transform: [{ scale: shown }, { rotate }] }}>{children}</Animated.View>;
}

const GIFT_MS = 1800;

function Gift({ order, left, children }: { order: number; left: number; children: ReactNode }) {
  const fall = useLoop(true, GIFT_MS, order * 600);
  const still = useReducedMotion();
  const translateY = fall.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 1], outputRange: [-14, -6, 17, 56, 56] });
  const rotate = fall.interpolate({ inputRange: [0, 0.45, 1], outputRange: ['-14deg', '14deg', '14deg'] });
  const opacity = fall.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] });
  return (
    <Animated.View style={[styles.gift, { left }, still ? null : { opacity, transform: [{ translateY }, { rotate }] }]}>
      <Svg width={26} height={26} viewBox="0 0 24 24">
        {children}
      </Svg>
    </Animated.View>
  );
}

/** Gifts drop into a shopping bag. */
function GiftBag() {
  const squash = useLoop(true, 600);
  const steps = [0, 0.6, 0.8, 1];
  const scaleX = squash.interpolate({ inputRange: steps, outputRange: [1, 1, 1.04, 1] });
  const scaleY = squash.interpolate({ inputRange: steps, outputRange: [1, 1, 0.95, 1] });
  return (
    <View style={styles.bagArea}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 120 124">
        <Ellipse cx={60} cy={116} rx={38} ry={5} fill={colors.border} />
        <Path d="M43 60V46a17 17 0 0 1 34 0v14" fill="none" stroke={colors.primaryPressed} strokeWidth={5} strokeLinecap="round" />
      </Svg>
      <Gift order={0} left={32}>
        <Path d="M12 21S2.500 15 2.500 8.500C2.500 3.500 9 2 12 7c3-5 9.500-3.500 9.500 1.500C21.500 15 12 21 12 21z" fill={colors.error} />
      </Gift>
      <Gift order={1} left={53}>
        <Rect x={3} y={4} width={18} height={16} rx={2} fill={colors.accent} />
        <Path d="M12 4v16M3 11h18" stroke={colors.background} strokeWidth={2.5} />
      </Gift>
      <Gift order={2} left={74}>
        <Path d="m12 2 3 6.300 6.900.9-5 4.800 1.200 6.900-6.100-3.300-6.100 3.300 1.200-6.900-5-4.800 6.900-.9z" fill={colors.star} />
      </Gift>
      <Animated.View style={[StyleSheet.absoluteFill, styles.fromBottom, { transform: [{ scaleX }, { scaleY }] }]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 120 124">
          <Path d="M29 54h62l5 53a7 7 0 0 1-7 8H31a7 7 0 0 1-7-8z" fill={colors.primary} />
          <Path d="M29 54h62l.8 8H28.200z" fill={colors.primaryPressed} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Over a whole screen while it signs in or makes an account. It comes in only when the wait is long enough
 * to notice; the form stays underneath, so an error loses nothing they typed.
 */
export function WaitingBag({ label }: { label: string }) {
  const opacity = usePlayOnce({ ms: 250, delay: 250 });
  return (
    <Animated.View style={[styles.cover, { opacity }]} accessibilityViewIsModal accessibilityLiveRegion="polite">
      {/* Above the middle, clear of the keyboard. */}
      <View style={styles.above} />
      <GiftBag />
      <AppText variant="bodyMedium" style={styles.coverLabel}>
        {label}
      </AppText>
      <View style={styles.below} />
    </Animated.View>
  );
}

function WavingBag() {
  const arrive = usePlayOnce({ ms: 450, easing: springy });
  const sway = useLoop(true, 1200, 450);
  const wave = useLoop(true, 600, 250);
  const blink = useLoop(true, 1600, 500);
  const scale = arrive.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const lean = sway.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: ['0deg', '-4deg', '4deg', '0deg'] });
  const swing = wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-14deg', '20deg', '-14deg'] });
  const eyes = blink.interpolate({ inputRange: [0, 0.88, 0.94, 1], outputRange: [1, 1, 0.1, 1] });
  return (
    <View style={styles.wavingArea}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 144 124">
        <Ellipse cx={66} cy={117} rx={40} ry={5} fill={colors.border} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, styles.fromFeet, { transform: [{ scale }, { rotate: lean }] }]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 144 124">
          <Path d="M49 56V44a17 17 0 0 1 34 0v12" fill="none" stroke={colors.primaryPressed} strokeWidth={5} strokeLinecap="round" />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, styles.fromShoulder, { transform: [{ rotate: swing }] }]}>
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 144 124">
            <Path d="M96 84c12-2 20-10 23-24" fill="none" stroke={colors.primaryPressed} strokeWidth={6} strokeLinecap="round" />
            <Circle cx={120} cy={54} r={8} fill={colors.accent} />
          </Svg>
        </Animated.View>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 144 124">
          <Path d="M35 54h62l5 53a7 7 0 0 1-7 8H37a7 7 0 0 1-7-8z" fill={colors.primary} />
          <Path d="M35 54h62l.8 8H34.200z" fill={colors.primaryPressed} />
          <Path d="M55 91q11 10 22 0" fill="none" stroke={colors.surfaceWhite} strokeWidth={4} strokeLinecap="round" />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, styles.fromEyes, { transform: [{ scaleY: eyes }] }]}>
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 144 124">
            <Circle cx={55} cy={80} r={4} fill={colors.surfaceWhite} />
            <Circle cx={77} cy={80} r={4} fill={colors.surfaceWhite} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Over the whole app while someone logs out: the shopping bag waves. `firstName` null: nobody is leaving. */
export function Goodbye({ firstName }: { firstName: string | null }) {
  /** Kept while it fades out. */
  const name = useRef('');
  if (firstName !== null) {
    name.current = firstName;
  }
  return (
    <Modal visible={firstName !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View style={styles.goodbye} accessibilityLiveRegion="polite">
        <WavingBag />
        <AppText variant="h2" style={styles.goodbyeWords}>
          {name.current ? `See you soon, ${name.current}!` : 'See you soon!'}
        </AppText>
        <AppText variant="bodySmall" color="textSecondary">
          Signing you out…
        </AppText>
      </View>
    </Modal>
  );
}

/** Above "Verification Code": the envelope opens and the code comes out. */
export function CodeEnvelope() {
  const flap = usePlayOnce({ ms: 450, delay: 250, easing: Easing.inOut(Easing.quad) });
  const letter = usePlayOnce({ ms: 600, delay: 550, easing: Easing.bezier(0.34, 1.4, 0.64, 1) });
  const scaleY = flap.interpolate({ inputRange: [0, 1], outputRange: [1, -1] });
  const translateY = letter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  return (
    <View style={styles.envelope} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={styles.envelopeBack} />
      <Animated.View style={[styles.flap, { transform: [{ scaleY }] }]}>
        <Svg width={84} height={31} viewBox="0 0 68 25">
          <Path d="M0 0h68L34 25z" fill={colors.primaryPressed} stroke={colors.surface} strokeWidth={1.5} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.letter, { transform: [{ translateY }] }]}>
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <View key={index} style={styles.letterDot} />
        ))}
      </Animated.View>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 96 88">
        <Path d="M12 40v36a6 6 0 0 0 6 6h60a6 6 0 0 0 6-6V40L48 64z" fill={colors.primary} />
      </Svg>
    </View>
  );
}

interface CodeBoxProps {
  digit: string;
  index: number;
  active: boolean;
  error: boolean;
  checking: boolean;
  verified: boolean;
  /** From this box to the middle of the row. */
  toMiddle: number;
}

function CodeBox({ digit, index, active, error, checking, verified, toMiddle }: CodeBoxProps) {
  const still = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  const gather = useRef(new Animated.Value(0)).current;
  const spin = useLoop(checking, 1300, index * 110);
  const before = useRef(digit);

  // Turns over as its digit comes in, and back when a wrong code is emptied.
  useEffect(() => {
    const had = before.current;
    before.current = digit;
    if (still || digit === had || (!digit && !error)) {
      return undefined;
    }
    turn.setValue(digit ? -180 : 180);
    const play = Animated.timing(turn, { toValue: 0, duration: 550, easing: springy, useNativeDriver: true });
    play.start();
    return () => {
      play.stop();
      turn.setValue(0);
    };
  }, [digit, error, still, turn]);

  useEffect(() => {
    if (!verified) {
      gather.setValue(0);
      return;
    }
    Animated.timing(gather, {
      toValue: 1,
      duration: still ? 0 : 500,
      easing: Easing.bezier(0.6, 0, 0.7, 0.4),
      useNativeDriver: true,
    }).start();
  }, [gather, still, verified]);

  const degrees = { inputRange: [-180, 360], outputRange: ['-180deg', '360deg'] };
  const look = verified
    ? styles.boxVerified
    : digit
      ? styles.boxFull
      : error
        ? styles.boxError
        : active
          ? styles.boxActive
          : null;
  return (
    <Animated.View
      style={[
        styles.box,
        look,
        {
          opacity: gather.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }),
          transform: [
            { perspective: 700 },
            { translateX: gather.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0, toMiddle] }) },
            { rotateY: turn.interpolate(degrees) },
            { rotateY: spin.interpolate({ inputRange: [0, 0.14, 0.28, 0.42, 0.55, 1], outputRange: ['0deg', '45deg', '180deg', '315deg', '360deg', '360deg'] }) },
            { rotateY: gather.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] }) },
            { scale: gather.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.08, 0.5] }) },
          ],
        },
      ]}
    >
      {digit ? <Text style={styles.digit}>{digit}</Text> : active ? <Caret /> : null}
    </Animated.View>
  );
}

function Caret() {
  const blink = useLoop(true, 1100);
  const opacity = blink.interpolate({ inputRange: [0, 0.5, 0.51, 1], outputRange: [1, 1, 0, 0] });
  return <Animated.View style={[styles.caret, { opacity }]} />;
}

const CONFETTI = [colors.accent, colors.star, colors.primary, colors.error, colors.success];

function VerifiedTick() {
  const still = useReducedMotion();
  const badge = usePlayOnce({ ms: 420, delay: 400, easing: Easing.bezier(0.34, 1.7, 0.64, 1) });
  const draw = usePlayOnce({ ms: 280, delay: 650, native: false });
  const burst = usePlayOnce({ ms: 700, delay: 500, easing: Easing.bezier(0.15, 0.8, 0.4, 1) });
  const rotate = badge.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] });
  return (
    <View style={styles.tickArea}>
      {still ? null : (
        <>
          <Animated.View
            style={[
              styles.ring,
              {
                opacity: burst.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }),
                transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2] }) }],
              },
            ]}
          />
          {Array.from({ length: 14 }, (_, index) => (
            <Animated.View
              key={index}
              style={[
                styles.confetti,
                {
                  backgroundColor: CONFETTI[index % CONFETTI.length],
                  opacity: burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { rotate: `${(index * 360) / 14}deg` },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, index % 2 ? -84 : -64] }) },
                    { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '220deg'] }) },
                  ],
                },
              ]}
            />
          ))}
        </>
      )}
      <Animated.View style={{ transform: [{ scale: badge }, { rotate }] }}>
        <Svg width={84} height={84} viewBox="0 0 80 80">
          <Circle cx={40} cy={40} r={38} fill={colors.success} />
          <AnimatedPath
            d="m24 41 11 11 22-24"
            fill="none"
            stroke={colors.surfaceWhite}
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="50"
            strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [50, 0] })}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

interface CodeBoxesProps {
  code: string;
  focused: boolean;
  error: boolean;
  checking: boolean;
  verified: boolean;
}

/**
 * The boxes drawn under the real field. Each turns over as its digit comes in, all keep turning while the
 * code is checked, and a right code brings them together into a tick.
 */
export function CodeBoxes({ code, focused, error, checking, verified }: CodeBoxesProps) {
  const still = useReducedMotion();
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!error || still) {
      return;
    }
    shake.setValue(0);
    Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: true }).start();
  }, [error, shake, still]);

  const translateX = shake.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -7, 7, -7, 7, 0] });
  return (
    <View
      style={verified ? styles.stageVerified : styles.stage}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Animated.View style={[styles.row, { transform: [{ translateX }] }]}>
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <CodeBox
            key={index}
            index={index}
            digit={code[index] ?? ''}
            active={focused && !checking && !verified && index === Math.min(code.length, OTP_LENGTH - 1)}
            error={error}
            checking={checking}
            verified={verified}
            toMiddle={((OTP_LENGTH - 1) / 2 - index) * (BOX_WIDTH + spacing.sm)}
          />
        ))}
      </Animated.View>
      {verified ? <VerifiedTick /> : null}
    </View>
  );
}

const BOX_WIDTH = 46;

const styles = StyleSheet.create({
  bagArea: { width: 132, height: 136 },
  fromBottom: { transformOrigin: 'bottom' },
  gift: { position: 'absolute', top: 12 },
  wavingArea: { width: 173, height: 149 },
  /** Points of the 144 x 124 drawing, 1.2 times as large here. */
  fromFeet: { transformOrigin: [79, 138, 0] },
  fromShoulder: { transformOrigin: [115, 101, 0] },
  fromEyes: { transformOrigin: [79, 96, 0] },
  goodbye: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.background,
  },
  goodbyeWords: { marginTop: spacing.lg, textAlign: 'center' },
  cover: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  above: { flex: 2 },
  below: { flex: 5 },
  coverLabel: { marginTop: spacing.lg, textAlign: 'center' },
  envelope: { width: 118, height: 108 },
  envelopeBack: {
    position: 'absolute',
    left: 15,
    top: 42,
    width: 88,
    height: 59,
    borderRadius: 7,
    backgroundColor: colors.primaryPressed,
  },
  flap: { position: 'absolute', left: 17, top: 43, transformOrigin: 'top' },
  letter: {
    position: 'absolute',
    left: 27,
    top: 17,
    width: 64,
    height: 56,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 13,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceWhite,
  },
  letterDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  stage: {},
  stageVerified: { paddingVertical: spacing.xxl },
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  box: {
    width: BOX_WIDTH,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderForm,
    borderRadius: radius.large,
    backgroundColor: colors.inputBackground,
  },
  boxActive: fieldFocus,
  boxFull: { borderColor: colors.primary, backgroundColor: colors.primary },
  boxError: { borderWidth: 2, borderColor: colors.error, backgroundColor: colors.errorBg },
  boxVerified: { borderColor: colors.success, backgroundColor: colors.success },
  digit: { fontSize: 24, fontWeight: '600', color: colors.textInverse },
  caret: { width: 2, height: 24, borderRadius: 1, backgroundColor: colors.primary },
  tickArea: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: colors.success },
  confetti: { position: 'absolute', width: 6, height: 10, borderRadius: 2 },
});
