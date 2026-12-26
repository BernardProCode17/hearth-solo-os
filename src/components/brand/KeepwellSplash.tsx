import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { KeepwellMark } from "@/components/brand/KeepwellMark";
import { keepwellTokens } from "@/theme/tokens";

export type KeepwellSplashProps = {
  /** When true (fonts loaded), the splash holds briefly, fades out, then finishes. */
  ready: boolean;
  /** Called once the splash has faded out and can be unmounted. */
  onFinished?: () => void;
};

const HOLD_AFTER_INTRO_MS = 500;

/**
 * Branded Keepwell OS — Solo OS launch splash (v1.5 "Linen + Sage"): Warm Linen
 * canvas with the geometric sage Keepwell OS mark, the Keepwell OS wordmark, and the
 * Solo OS tagline. Uses core Animated + system fonts only (no extra packages)
 * so it paints before Inter and the icon font finish loading.
 */
export function KeepwellSplash({ ready, onFinished }: KeepwellSplashProps) {
  const logo = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const [introDone, setIntroDone] = useState(false);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    const intro = Animated.parallel([
      Animated.timing(logo, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(140),
        Animated.timing(tagline, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);
    intro.start(({ finished }) => {
      if (finished) setIntroDone(true);
    });
    return () => intro.stop();
  }, [logo, tagline]);

  useEffect(() => {
    if (!ready || !introDone) return;
    const outro = Animated.sequence([
      Animated.delay(HOLD_AFTER_INTRO_MS),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    outro.start(({ finished }) => {
      if (finished) onFinishedRef.current?.();
    });
    return () => outro.stop();
  }, [ready, introDone, overlayOpacity]);

  const logoScale = logo.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <Animated.View
      style={[styles.overlay, { opacity: overlayOpacity }]}
      accessibilityLabel="Keepwell OS — Solo OS"
    >
      <Animated.View style={{ opacity: logo, transform: [{ scale: logoScale }] }}>
        <View style={styles.logoTile}>
          <KeepwellMark size={48} tone="sage" />
        </View>
      </Animated.View>
      <Animated.Text style={[styles.wordmark, { opacity: logo }]}>Keepwell OS</Animated.Text>
      <Animated.Text style={[styles.tagline, { opacity: tagline }]}>Solo OS</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: keepwellTokens.colors.canvas,
  },
  logoTile: {
    height: 92,
    width: 92,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 28,
    backgroundColor: keepwellTokens.colors.primarySoft,
  },
  wordmark: {
    marginTop: 16,
    color: keepwellTokens.colors.textPrimary,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  tagline: {
    marginTop: 2,
    color: keepwellTokens.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
});
