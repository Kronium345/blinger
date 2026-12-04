import { router, type Href } from 'expo-router';
import { CalendarHeart, ChevronRight, MessageCircleHeart, NotebookPen, PenLine, type LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';

import { AllowanceCard } from './allowance-card';

type Tool = { title: string; body: string; icon: LucideIcon; href?: Href; badge?: string };

const TOOLS: Tool[] = [
  {
    title: 'Profile Studio',
    body: 'Polish your bio in your own voice. You choose what to keep.',
    icon: PenLine,
    href: '/coach/profile-studio',
  },
  {
    title: 'Conversation Coach',
    body: 'Ideas for an opener or a reply, from what you both share.',
    icon: MessageCircleHeart,
    href: '/coach/conversation',
  },
  {
    title: 'Date Studio',
    body: 'Plan a first date: a manual planner for everyone, AI ideas with Plus.',
    icon: CalendarHeart,
    href: '/coach/date-studio',
  },
  { title: 'Date Reflection', body: 'A private space to note how a date went.', icon: NotebookPen, badge: 'Later' },
];

/** Spark Coach: optional helpers that suggest, never send. One shared monthly allowance. */
export function CoachHomeScreen() {
  const clearance = useTabBarClearance();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="title">Spark Coach</AppText>
        <AppText variant="body" color="textMuted">
          Suggestions you can edit, copy or ignore. Spark Coach never messages anyone for you and never invents people.
        </AppText>
        <AllowanceCard />
        {TOOLS.map((tool) => (
          <ToolRow key={tool.title} tool={tool} />
        ))}
      </ScrollView>
    </Screen>
  );
}

function ToolRow({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  const disabled = !tool.href;
  return (
    <Pressable
      onPress={() => tool.href && router.push(tool.href)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${tool.title}${tool.badge ? `, ${tool.badge}` : ''}. ${tool.body}`}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Icon size={iconSize.lg} color={colors.primary} />
      </View>
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong">{tool.title}</AppText>
          {tool.badge ? (
            <View style={styles.badge}>
              <AppText variant="overline" color="text">
                {tool.badge.toUpperCase()}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" color="textMuted">
          {tool.body}
        </AppText>
      </View>
      {disabled ? null : <ChevronRight size={iconSize.md} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingTop: spacing.md },
  flex: { flex: 1, gap: 2 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget + spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { paddingHorizontal: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted },
});
