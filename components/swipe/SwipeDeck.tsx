import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import SwipeCard from './SwipeCard';
import ActionButtons from './ActionButtons';
import Button from '@/components/ui/Button';
import { colors, fonts, spacing } from '@/lib/theme';
import type { ProfileCompatibility } from '@/lib/matching';
import type { Listing, Profile } from '@/types/database';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_W * 0.3;
const SUPER_THRESHOLD = SCREEN_H * 0.18;

export type SwipeDirection = 'left' | 'right' | 'up';

export interface Candidate {
  listing: Listing;
  /** Profil du propriétaire (pour le match et le score), si chargé. */
  owner: Profile | null;
  /** Compatibilité 5 dimensions (null si l'un des tests manque). */
  compat: ProfileCompatibility | null;
}

interface Props {
  candidates: Candidate[];
  onSwipe: (direction: SwipeDirection, candidate: Candidate) => void;
  onRefresh: () => void;
}

export default function SwipeDeck({ candidates, onSwipe, onRefresh }: Props) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const candidatesRef = useRef(candidates);
  const onSwipeRef = useRef(onSwipe);
  const animating = useRef(false);

  candidatesRef.current = candidates;
  onSwipeRef.current = onSwipe;

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  useEffect(() => {
    indexRef.current = 0;
    setIndex(0);
    tx.value = 0;
    ty.value = 0;
  }, [candidates, tx, ty]);

  const advance = useCallback(
    (direction: SwipeDirection) => {
      const candidate = candidatesRef.current[indexRef.current];
      indexRef.current += 1;
      tx.value = 0;
      ty.value = 0;
      animating.current = false;
      setIndex(indexRef.current);
      if (candidate) onSwipeRef.current(direction, candidate);
    },
    [tx, ty]
  );

  const flyOut = useCallback(
    (direction: SwipeDirection) => {
      if (animating.current) return;
      animating.current = true;
      const toX = direction === 'left' ? -SCREEN_W * 1.5 : direction === 'right' ? SCREEN_W * 1.5 : 0;
      const toY = direction === 'up' ? -SCREEN_H : ty.value;
      tx.value = withTiming(toX, { duration: 250 });
      ty.value = withTiming(toY, { duration: 250 }, (finished) => {
        if (finished) runOnJS(advance)(direction);
      });
    },
    [advance, tx, ty]
  );

  const pan = Gesture.Pan()
    .onChange((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY;
    })
    .onEnd((e) => {
      if (e.translationX > SWIPE_THRESHOLD) {
        runOnJS(flyOut)('right');
      } else if (e.translationX < -SWIPE_THRESHOLD) {
        runOnJS(flyOut)('left');
      } else if (e.translationY < -SUPER_THRESHOLD && Math.abs(e.translationX) < SWIPE_THRESHOLD) {
        runOnJS(flyOut)('up');
      } else {
        tx.value = withSpring(0, { damping: 15 });
        ty.value = withSpring(0, { damping: 15 });
      }
    });

  const topStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      {
        rotate: `${interpolate(
          tx.value,
          [-SCREEN_W / 2, SCREEN_W / 2],
          [-12, 12],
          Extrapolation.CLAMP
        )}deg`,
      },
    ],
  }));

  const nextStyle = useAnimatedStyle(() => {
    const progress = Math.min(
      (Math.abs(tx.value) + Math.abs(ty.value)) / SWIPE_THRESHOLD,
      1
    );
    return {
      transform: [{ scale: 0.94 + 0.06 * progress }],
      opacity: 0.6 + 0.4 * progress,
    };
  });

  const likeStamp = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [20, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));
  const nopeStamp = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-SWIPE_THRESHOLD, -20], [1, 0], Extrapolation.CLAMP),
  }));
  const superStamp = useAnimatedStyle(() => ({
    opacity: interpolate(ty.value, [-SUPER_THRESHOLD, -30], [1, 0], Extrapolation.CLAMP),
  }));

  const current = candidates[index];
  const next = candidates[index + 1];

  if (!current) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>🔍</Text>
        <Text style={styles.emptyTitle}>Plus d'annonces pour le moment</Text>
        <Text style={styles.emptyText}>
          Reviens plus tard ou élargis tes critères pour découvrir de nouvelles colocations.
        </Text>
        <Button title="Actualiser" variant="ghost" onPress={onRefresh} style={styles.refresh} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.deck}>
        {next ? (
          <Animated.View style={[StyleSheet.absoluteFill, nextStyle]}>
            <SwipeCard listing={next.listing} compat={next.compat} />
          </Animated.View>
        ) : null}

        <GestureDetector gesture={pan}>
          <Animated.View style={[StyleSheet.absoluteFill, topStyle]}>
            <SwipeCard listing={current.listing} compat={current.compat} />

            <Animated.View style={[styles.stamp, styles.stampLike, likeStamp]}>
              <Text style={[styles.stampText, { color: colors.mint }]}>LIKE</Text>
            </Animated.View>
            <Animated.View style={[styles.stamp, styles.stampNope, nopeStamp]}>
              <Text style={[styles.stampText, { color: colors.danger }]}>NOPE</Text>
            </Animated.View>
            <Animated.View style={[styles.stamp, styles.stampSuper, superStamp]}>
              <Text style={[styles.stampText, { color: colors.indigo }]}>SUPER</Text>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>

      <ActionButtons
        onPass={() => flyOut('left')}
        onSuper={() => flyOut('up')}
        onLike={() => flyOut('right')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  deck: {
    flex: 1,
    margin: spacing.md,
  },
  stamp: {
    position: 'absolute',
    top: 40,
    borderWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  stampLike: {
    left: 24,
    borderColor: colors.mint,
    transform: [{ rotate: '-15deg' }],
  },
  stampNope: {
    right: 24,
    borderColor: colors.danger,
    transform: [{ rotate: '15deg' }],
  },
  stampSuper: {
    alignSelf: 'center',
    top: undefined,
    bottom: 120,
    borderColor: colors.indigo,
    transform: [{ rotate: '-8deg' }],
  },
  stampText: {
    fontFamily: fonts.bold,
    fontSize: 28,
    letterSpacing: 2,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.text,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  refresh: {
    marginTop: spacing.md,
    alignSelf: 'stretch',
  },
});
