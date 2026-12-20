import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { hearthTokens } from "@/theme/tokens";

export type HearthSplashProps = {
  /** When true (fonts loaded), the splash holds briefly, fades out, then finishes. */
  ready: boolean;
  /** Called once the splash has faded out and can be unmounted. */
  onFinished?: () => void;
};

const HOLD_AFTER_INTRO_MS = 500;

/**
 * Branded Hearth — Solo OS launch splash: animated primary-blue logo tile with
 * a white "H", the Hearth wordmark, and the Solo OS tagline. Uses core
 * Animated + system fonts only (no extra packages) so it paints before Inter
 * and the icon font finish loading.
 */
export function HearthSplash({ ready, onFinished }: HearthSplashProps) {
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
      accessibilityLabel="Hearth — Solo OS"
    >
      <Animated.View style={{ opacity: logo, transform: [{ scale: logoScale }] }}>
        <View style={styles.logoTile}>
          <Text style={styles.logoLetter}>H</Text>
        </View>
      </Animated.View>
      <Animated.Text style={[styles.wordmark, { opacity: logo }]}>Hearth</Animated.Text>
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
    backgroundColor: hearthTokens.colors.primarySoft,
  },
  logoTile: {
    height: 84,
    width: 84,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: hearthTokens.colors.primary,
  },
  logoLetter: {
    color: hearthTokens.colors.surface,
    fontSize: 38,
    fontWeight: "700",
  },
  wordmark: {
    marginTop: 16,
    color: hearthTokens.colors.textPrimary,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  tagline: {
    marginTop: 2,
    color: hearthTokens.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
});
