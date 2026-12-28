import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { AccountMenuGroup, AccountMenuTarget } from '../utils/accountMenus';
import { AccountMenuRow } from './AccountMenuRow';

export interface AccountMenuSectionProps extends AccountMenuGroup {
  onOpen: (target: AccountMenuTarget) => void;
}

/** One titled panel of the Account menu. Items with children open in place, like the website's sidebar. */
export function AccountMenuSection({ title, items, onOpen }: AccountMenuSectionProps) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="label" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
      ) : null}
      <View style={styles.panel}>
        {items.map(({ label, icon, to, children, destructive }, index) => {
          const expanded = children ? open === label : undefined;
          return (
            <Fragment key={label}>
              <AccountMenuRow
                label={label}
                icon={icon}
                destructive={destructive}
                expanded={expanded}
                first={index === 0}
                onPress={() => (to ? onOpen(to) : setOpen(expanded ? null : label))}
              />
              {expanded
                ? children?.map((child) => (
                    <AccountMenuRow key={child.label} label={child.label} onPress={() => onOpen(child.to)} />
                  ))
                : null}
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  title: {
    color: colors.textMuted,
    paddingHorizontal: spacing.xs,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
});
