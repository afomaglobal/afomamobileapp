import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../design-system';
import { OrderButton } from '../../orders/components/OrderCards';
import type { AccountSection } from '../utils/accountSections';

const PHOTO = 64;

function Photo({ url, name }: { url?: string; name: string }) {
  const [brokenUrl, setBrokenUrl] = useState<string>();
  if (url && url !== brokenUrl) {
    return <Image source={{ uri: url }} style={styles.photo} accessibilityIgnoresInvertColors onError={() => setBrokenUrl(url)} />;
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <View style={[styles.photo, styles.initials]}>
      <AppText variant="h3" color="textInverse">
        {initials}
      </AppText>
    </View>
  );
}

export interface AccountHeaderProps {
  /** A shop's banner; null: none yet. Leave out for a person. */
  banner?: string | null;
  image?: string;
  title: string;
  subtitle: string;
  link?: { label: string; onPress: () => void };
  /** How much of the setup is done. Leave out where nothing needs setting up. */
  setup?: { sections: AccountSection[]; doneText: string; onNext: (section: AccountSection) => void };
}

/** The top of My Account: who it is, and how much is filled in. */
export function AccountHeader({ banner, image, title, subtitle, link, setup }: AccountHeaderProps) {
  const next = setup?.sections.find((section) => !section.done);
  const total = setup?.sections.length ?? 0;
  const doneCount = setup?.sections.filter((section) => section.done).length ?? 0;
  return (
    <View style={[styles.card, styles.header]}>
      {banner ? <Image source={{ uri: banner }} style={styles.banner} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      {banner === null ? <View style={[styles.banner, styles.noBanner]} /> : null}
      <View style={styles.headerBody}>
        <View style={styles.who}>
          <Photo url={image} name={title} />
          <View style={styles.grow}>
            <AppText variant="h3" accessibilityRole="header">
              {title}
            </AppText>
            <AppText variant="bodySmall" color="textSecondary">
              {subtitle}
            </AppText>
            {link ? (
              <Pressable accessibilityRole="button" onPress={link.onPress} hitSlop={spacing.sm}>
                <AppText variant="bodySmall" color="textLink" style={styles.strong}>
                  {link.label}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
        {setup ? (
          <View style={styles.setup}>
            <View style={styles.setupWords}>
              <AppText variant="bodySmall" color="textPrimary" style={styles.strong}>
                {next ? 'Account setup' : 'Setup complete'}
              </AppText>
              <AppText variant="bodySmall" color="textSecondary">
                {`${doneCount} of ${total} done`}
              </AppText>
            </View>
            <View
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityLabel="Account setup"
              accessibilityValue={{ min: 0, max: total, now: doneCount }}
            >
              <View style={[styles.bar, !next && styles.barDone, { width: `${(doneCount / total) * 100}%` }]} />
            </View>
            {next ? (
              <Pressable accessibilityRole="button" onPress={() => setup.onNext(next)} hitSlop={spacing.sm}>
                <AppText variant="bodySmall" color="textLink" style={styles.strong}>
                  {`Next: ${next.title.toLowerCase()} →`}
                </AppText>
              </Pressable>
            ) : (
              <AppText variant="bodySmall" color="textSecondary">
                {setup.doneText}
              </AppText>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Badge({ done, label }: { done: boolean; label: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: done ? colors.successBg : colors.warningBg }]}>
      <AppText variant="caption" color={done ? 'success' : 'warning'} style={styles.strong}>
        {label}
      </AppText>
    </View>
  );
}

export interface AccountCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  blurb: string;
  badge?: ReactNode;
  /** The next one to fill in. */
  highlight?: boolean;
  children: ReactNode;
}

export function AccountCard({ icon, title, blurb, badge, highlight = false, children }: AccountCardProps) {
  return (
    <View style={[styles.card, styles.section, highlight && styles.highlight]}>
      <View style={styles.sectionTop}>
        <View style={styles.iconBox}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <View style={styles.grow}>
          <AppText variant="bodyMedium" style={styles.strong} accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {blurb}
          </AppText>
        </View>
        {badge}
      </View>
      {children}
    </View>
  );
}

export interface AccountSectionCardProps {
  section: AccountSection;
  onEdit: () => void;
  highlight?: boolean;
  /** Buyers and admins see "Added", and nothing while a section is empty: none of it is needed. */
  optional?: boolean;
}

/** One section with what is filled in, and its Edit button. */
export function AccountSectionCard({ section, onEdit, highlight, optional = false }: AccountSectionCardProps) {
  const { icon, title, blurb, done, lines, add } = section;
  const badge = done ? <Badge done label={optional ? 'Added' : 'Done'} /> : optional ? null : <Badge done={false} label="Needs info" />;
  const button = done ? 'Edit' : add;
  return (
    <AccountCard icon={icon} title={title} blurb={blurb} badge={badge} highlight={highlight}>
      <View>
        {(lines.length ? lines : ['Nothing added yet.']).map((line, index) => (
          <AppText
            key={index}
            variant="bodySmall"
            color={index === 0 && done ? 'textPrimary' : 'textSecondary'}
            style={index === 0 && done && styles.strong}
          >
            {line}
          </AppText>
        ))}
      </View>
      <OrderButton label={button} kind={done ? 'quiet' : 'main'} accessibilityLabel={`${button}: ${title}`} onPress={onEdit} />
    </AccountCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  header: { overflow: 'hidden' },
  banner: { width: '100%', height: 96 },
  noBanner: { height: 64, backgroundColor: colors.primarySoft },
  headerBody: { padding: spacing.lg, gap: spacing.lg },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, minWidth: 0 },
  photo: { width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2, backgroundColor: colors.surfaceMuted },
  initials: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  strong: { fontWeight: '600' },
  setup: { gap: spacing.sm },
  setupWords: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  barDone: { backgroundColor: colors.success },
  section: { padding: spacing.lg, gap: spacing.md },
  highlight: { borderWidth: 2, borderColor: colors.primary },
  sectionTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
});
