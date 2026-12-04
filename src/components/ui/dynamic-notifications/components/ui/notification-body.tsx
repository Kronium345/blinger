import { Image } from "expo-image";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { BrandMark } from "@/components/brand/brand-mark";
import { AppText } from "@/components/ui/text";
import { colors, iconSize, radius, spacing } from "@/theme";

import { useDynamicNotifications } from "../../hooks/use-dynamic-notifications";
import type { INotificationBody } from "../../interfaces/notification-content.interface";

// The card's contents: avatar (or the Blinger mark), title, one-line message, optional icon.
// Upstream used raw Text sizes and SF Symbols; here it's AppText variants and lucide.
const NotificationBody: React.FC<INotificationBody> = memo<INotificationBody>(({ notification }: INotificationBody) => {
  const context = useDynamicNotifications();
  const accent = notification.accent ?? context.accent;
  const TrailingIcon = notification.icon;

  return (
    <View style={styles.row} accessible accessibilityRole="alert" accessibilityLabel={[notification.title, notification.message].filter(Boolean).join(". ")}>
      {notification.avatar ? (
        <Image source={{ uri: notification.avatar }} style={styles.avatar} contentFit="cover" transition={180} cachePolicy="memory-disk" />
      ) : (
        <View style={[styles.avatar, styles.markAvatar]}>
          <BrandMark size={28} heartColor={colors.onPrimary} sparkColor={colors.surfaceMuted} />
        </View>
      )}

      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1} style={{ color: accent }}>
          {notification.title}
        </AppText>
        {notification.message ? (
          <AppText variant="caption" numberOfLines={1} color="textInverse">
            {notification.message}
          </AppText>
        ) : null}
      </View>

      {TrailingIcon ? <TrailingIcon size={iconSize.lg} color={accent} strokeWidth={2} /> : null}
    </View>
  );
});

NotificationBody.displayName = "DynamicNotifications.Body";

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingLeft: spacing.md, paddingRight: spacing.xl },
  avatar: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.primary },
  markAvatar: { alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
});

export { NotificationBody };
