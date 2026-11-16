import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EaseView } from 'react-native-ease';

import { ThemedText } from '@/components/ThemedText';
import { BorderRadius, Fonts, Spacing, withOpacity } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { usePressAnimation } from '@/hooks/usePressAnimation';
import { useTranslation } from '@/hooks/useTranslation';
import {
  getClozeBlankToken,
  isClozeBlankCorrect,
  type ClozeSelection,
} from '@/lib/cloze';
import type { ClozeQuizQuestion } from '@shared/quiz-question';

const EMPTY_BLANK_TEXT = ' ____ ';

function padToken(token: string): string {
  return ` ${token} `;
}

interface ClozeCodeBlockProps {
  question: ClozeQuizQuestion;
  selection: ClozeSelection;
  showResult: boolean;
  onPressBlank: (blankIndex: number) => void;
}

export function ClozeCodeBlock({
  question,
  selection,
  showResult,
  onPressBlank,
}: ClozeCodeBlockProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const nextEmptyBlank = selection.indexOf(null);

  const accessibilityLabel = question.codeParts
    .map((part, index) =>
      index < question.solution.length
        ? `${part} ${getClozeBlankToken(question, selection, index) ?? t('clozeBlank')} `
        : part
    )
    .join('');

  const renderBlank = (blankIndex: number) => {
    const token = getClozeBlankToken(question, selection, blankIndex);
    const testID = `quiz-cloze-blank-${blankIndex}`;

    if (token === null) {
      return (
        <Text
          testID={testID}
          style={{
            color: theme.secondary,
            backgroundColor: withOpacity(
              theme.secondary,
              blankIndex === nextEmptyBlank ? 0.28 : 0.12
            ),
          }}
        >
          {EMPTY_BLANK_TEXT}
        </Text>
      );
    }

    if (!showResult) {
      return (
        <Text
          testID={testID}
          onPress={() => onPressBlank(blankIndex)}
          style={{ color: theme.onColor, backgroundColor: theme.secondary }}
        >
          {padToken(token)}
        </Text>
      );
    }

    if (isClozeBlankCorrect(question, selection, blankIndex)) {
      return (
        <Text
          testID={testID}
          style={{ color: theme.onColor, backgroundColor: theme.success }}
        >
          {padToken(token)}
        </Text>
      );
    }

    return (
      <>
        <Text
          testID={testID}
          style={[
            styles.wrongToken,
            { color: theme.onColor, backgroundColor: theme.error },
          ]}
        >
          {padToken(token)}
        </Text>
        <Text
          testID={`quiz-cloze-solution-${blankIndex}`}
          style={{ color: theme.onColor, backgroundColor: theme.success }}
        >
          {padToken(question.solution[blankIndex])}
        </Text>
      </>
    );
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={true}
      style={[styles.codeBlock, { backgroundColor: theme.codeBackground }]}
    >
      <ThemedText
        type="code"
        testID="quiz-cloze-code"
        accessibilityLabel={accessibilityLabel}
        style={[styles.codeText, { fontFamily: Fonts?.mono || 'monospace' }]}
      >
        {question.codeParts.map((part, index) => (
          <React.Fragment key={index}>
            {part}
            {index < question.solution.length ? renderBlank(index) : null}
          </React.Fragment>
        ))}
      </ThemedText>
    </ScrollView>
  );
}

interface ClozeTokenChipProps {
  token: string;
  used: boolean;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}

function ClozeTokenChip({
  token,
  used,
  disabled,
  onPress,
  testID,
}: ClozeTokenChipProps) {
  const { theme } = useTheme();
  const {
    animate,
    transition,
    handlePressIn: pressIn,
    handlePressOut,
  } = usePressAnimation(0.96);

  return (
    <EaseView animate={animate} transition={transition}>
      <Pressable
        accessibilityLabel={token}
        accessibilityRole="button"
        accessibilityState={{ disabled, selected: used }}
        testID={testID}
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) pressIn();
        }}
        onPressOut={handlePressOut}
        disabled={disabled}
        style={[
          styles.chip,
          {
            backgroundColor: used
              ? theme.backgroundSecondary
              : theme.backgroundDefault,
            borderColor: used ? theme.cardBorderSubtle : theme.cardBorder,
          },
        ]}
      >
        <ThemedText
          type="body"
          style={[
            styles.chipText,
            {
              fontFamily: Fonts?.mono || 'monospace',
              color: used ? theme.tabIconDefault : theme.text,
              opacity: used ? 0.55 : 1,
            },
          ]}
        >
          {token}
        </ThemedText>
      </Pressable>
    </EaseView>
  );
}

interface ClozeTokenBankProps {
  tokens: string[];
  selection: ClozeSelection;
  disabled: boolean;
  onPressToken: (tokenIndex: number) => void;
}

export function ClozeTokenBank({
  tokens,
  selection,
  disabled,
  onPressToken,
}: ClozeTokenBankProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.bank}>
      <ThemedText type="small" style={{ color: theme.tabIconDefault }}>
        {t('clozeHint')}
      </ThemedText>
      <View accessibilityLabel={t('clozeTokens')} style={styles.chips}>
        {tokens.map((token, index) => (
          <ClozeTokenChip
            key={index}
            token={token}
            used={selection.includes(index)}
            disabled={disabled}
            testID={`quiz-cloze-token-${index}`}
            onPress={() => onPressToken(index)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  codeBlock: {
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  codeText: {
    fontSize: 14,
    lineHeight: 26,
  },
  wrongToken: {
    textDecorationLine: 'line-through',
  },
  bank: {
    gap: Spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  chip: {
    minHeight: 48,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    borderWidth: 2,
  },
  chipText: {
    fontSize: 16,
  },
});
