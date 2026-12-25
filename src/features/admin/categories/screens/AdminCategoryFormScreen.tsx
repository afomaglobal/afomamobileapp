import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { ImageUploadSourceSheet } from '../../../../components/ui/ImageUploadSourceSheet';
import { colors, radius, spacing } from '../../../../design-system';
import { useImageUploadSourceSheet } from '../../../../hooks/useImageUploadSourceSheet';
import { getErrorMessage } from '../../../../services/api/errors';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import {
  createAdminCategory,
  getAdminCategoryLists,
  updateAdminCategory,
} from '../api/adminCategoriesApi';
import { AdminCategoryImageField } from '../components/AdminCategoryImageField';
import { AdminCategoryPickerField } from '../components/AdminCategoryPickerField';
import type {
  AdminCategoryFormValues,
  AdminCategoryTreeParent,
} from '../types/adminCategories';
import {
  buildCategoryPayload,
  buildCategoryTree,
  categoryFormValues,
  LEVEL_LABEL,
  normalizeCategorySlug,
  parentOptions,
  subOptions,
  validateCategoryForm,
} from '../utils/adminCategoryContent';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminCategoryForm'>;

function Section({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.sectionHeader}
      >
        <View style={styles.sectionHeaderText}>
          <AppText variant="bodyMedium" style={styles.sectionTitle}>
            {title}
          </AppText>
          {description ? (
            <AppText variant="bodySmall" color="textSecondary">
              {description}
            </AppText>
          ) : null}
        </View>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.textSecondary}
        />
      </Pressable>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <AppText variant="bodySmall" color="textSecondary" style={styles.hint}>
      {children}
    </AppText>
  );
}

export function AdminCategoryFormScreen({ navigation, route }: Props) {
  const { mode, level, vertical, record, parentId, subCategoryId } = route.params;
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const imageSheet = useImageUploadSourceSheet();
  const { isAuthorized } = useRequireAdmin(authReturnTo.adminCategories());

  const needsParent = level === 'sub' && mode === 'add';
  const needsSub = level === 'child' && mode === 'add';

  const [values, setValues] = useState<AdminCategoryFormValues>(() => categoryFormValues(record));
  const [targetParentId, setTargetParentId] = useState(parentId ?? '');
  const [targetSubId, setTargetSubId] = useState(subCategoryId ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tree, setTree] = useState<AdminCategoryTreeParent[]>([]);
  const [treeError, setTreeError] = useState<string | null>(null);

  const title =
    mode === 'edit'
      ? `Edit ${LEVEL_LABEL[level]}`
      : level === 'parent'
        ? vertical === 'service'
          ? 'Add service category'
          : 'Add product category'
        : level === 'sub'
          ? 'Add subcategory'
          : 'Add child category';

  useEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  const loadTree = useCallback(async () => {
    setTreeError(null);
    try {
      const lists = await getAdminCategoryLists();
      setTree(buildCategoryTree(lists, vertical));
    } catch (err) {
      setTreeError(getErrorMessage(err, 'Failed to load categories'));
    }
  }, [vertical]);

  useEffect(() => {
    if (isAuthorized && (needsParent || needsSub)) {
      void loadTree();
    }
  }, [isAuthorized, needsParent, needsSub, loadTree]);

  const parentChoices = useMemo(() => parentOptions(tree), [tree]);
  const subChoices = useMemo(() => subOptions(tree), [tree]);

  const set = <K extends keyof AdminCategoryFormValues>(key: K, value: AdminCategoryFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
    setSaveError(null);
  };

  const field = (
    key: Exclude<keyof AdminCategoryFormValues, 'faqs'>,
    label: string,
    options: { multiline?: boolean; placeholder?: string; hint?: string } = {},
  ) => (
    <View>
      <AppInput
        label={label}
        tone="surface"
        value={values[key]}
        onChangeText={(text) => set(key, text)}
        placeholder={options.placeholder}
        multiline={options.multiline}
        style={options.multiline ? styles.multiline : undefined}
        textAlignVertical={options.multiline ? 'top' : undefined}
        editable={!saving}
        error={errors[key]}
      />
      {options.hint ? <Hint>{options.hint}</Hint> : null}
    </View>
  );

  const submit = async () => {
    const nextErrors = validateCategoryForm(values);
    if (needsParent && !targetParentId) {
      nextErrors.parentId = 'Parent category is required';
    }
    if (needsSub && !targetSubId) {
      nextErrors.subCategoryId = 'Subcategory is required';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setSaveError('Check the highlighted fields.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const payload = buildCategoryPayload(values, mode);
      let notice = 'Updated';
      if (mode === 'add') {
        if (level === 'parent') {
          await createAdminCategory('parent', { ...payload, vertical });
          notice = vertical === 'service' ? 'Service category created' : 'Product category created';
        } else if (level === 'sub') {
          await createAdminCategory('sub', { ...payload, parent: targetParentId });
          notice = 'Subcategory created';
        } else {
          await createAdminCategory('child', { ...payload, SubCategory: targetSubId });
          notice = 'Child category created';
        }
      } else if (record?._id) {
        await updateAdminCategory(level, record._id, payload);
      }
      // Back to the list it was opened from, on the same level.
      navigation.popTo('AdminCategories', { vertical, notice }, { merge: true });
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthorized) {
    return <View style={styles.screen} />;
  }

  const previousSlugs = record?.previousSlugs ?? [];

  return (
    <>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          {treeError ? (
            <AppText variant="bodySmall" color="error">
              {treeError}
            </AppText>
          ) : null}

          {needsParent ? (
            <AdminCategoryPickerField
              label="Parent category"
              placeholder="Select parent"
              options={parentChoices}
              value={targetParentId}
              onChange={(v) => {
                setTargetParentId(v);
                setErrors(({ parentId: _omit, ...rest }) => rest);
              }}
              error={errors.parentId}
              disabled={saving}
              emptyMessage="Add a category first."
            />
          ) : null}

          {needsSub ? (
            <AdminCategoryPickerField
              label="Subcategory"
              placeholder="Select subcategory"
              options={subChoices}
              value={targetSubId}
              onChange={(v) => {
                setTargetSubId(v);
                setErrors(({ subCategoryId: _omit, ...rest }) => rest);
              }}
              error={errors.subCategoryId}
              disabled={saving}
              emptyMessage="Add a subcategory first."
            />
          ) : null}

          {field('name', 'Name', { placeholder: 'Display name' })}

          <Section title="URL" defaultOpen={mode === 'edit'}>
            <View>
              <AppInput
                label="Slug"
                tone="surface"
                value={values.slug}
                onChangeText={(text) => set('slug', normalizeCategorySlug(text, false))}
                onBlur={() => set('slug', normalizeCategorySlug(values.slug))}
                placeholder={mode === 'add' ? 'Made from the name if left empty' : undefined}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!saving}
              />
              <Hint>
                {mode === 'add'
                  ? 'Lowercase letters, numbers and hyphens. Left empty, it is made from the name.'
                  : 'Changing this changes the page URL; old links redirect automatically.'}
              </Hint>
            </View>
            {previousSlugs.length ? (
              <View style={styles.redirects}>
                <AppText variant="bodySmall" style={styles.redirectsTitle}>
                  Old URLs that redirect here
                </AppText>
                {previousSlugs.map((s) => (
                  <AppText key={s} variant="bodySmall" color="textSecondary">
                    {s}
                  </AppText>
                ))}
              </View>
            ) : null}
          </Section>

          <Section
            title="SEO & social sharing"
            description="Empty fields fall back to the category name and default site text."
          >
            {field('seoTitle', 'SEO title')}
            {field('seoDescription', 'SEO description', {
              multiline: true,
              hint: 'Meta description for search results.',
            })}
            {field('metaTitle', 'Social share title (og:title)')}
            {field('metaDescription', 'Social share description (og:description)', {
              multiline: true,
            })}
            <AdminCategoryImageField
              label="Social share image (og:image)"
              hint="Optional. If empty, the category image is used. JPEG, PNG or WebP, up to 2 MB."
              value={values.ogImage}
              onChange={(v) => set('ogImage', v)}
              imageSheet={imageSheet}
              disabled={saving}
            />
            {field('ogImageAlt', 'Social share image alt text')}
          </Section>

          <Section title="Page content" description="Text shown on this category's page.">
            {field('h1', 'Page heading (H1)', { placeholder: 'Defaults to the category name' })}
            {field('intro', 'Intro', { multiline: true })}
            {field('h2', 'Product grid heading (H2)')}
            <AppText variant="bodyMedium" style={styles.subTitle}>
              FAQs
            </AppText>
            {values.faqs.length === 0 ? <Hint>No FAQs yet.</Hint> : null}
            {values.faqs.map((faq, index) => (
              <View key={index} style={styles.faq}>
                <AppInput
                  label={`Question ${index + 1}`}
                  tone="surface"
                  value={faq.question}
                  editable={!saving}
                  onChangeText={(text) =>
                    set(
                      'faqs',
                      values.faqs.map((f, i) => (i === index ? { ...f, question: text } : f)),
                    )
                  }
                />
                <AppInput
                  label="Answer"
                  tone="surface"
                  value={faq.answer}
                  multiline
                  style={styles.multiline}
                  textAlignVertical="top"
                  editable={!saving}
                  onChangeText={(text) =>
                    set(
                      'faqs',
                      values.faqs.map((f, i) => (i === index ? { ...f, answer: text } : f)),
                    )
                  }
                />
                <AppButton
                  label="Remove FAQ"
                  variant="ghost"
                  disabled={saving}
                  onPress={() => set('faqs', values.faqs.filter((_, i) => i !== index))}
                />
              </View>
            ))}
            <AppButton
              label="+ Add FAQ"
              variant="outline"
              disabled={saving}
              onPress={() => set('faqs', [...values.faqs, { question: '', answer: '' }])}
            />
          </Section>

          <Section
            title="Menu & overview"
            description="Picture, text and order used in menus and on the categories overview page."
            defaultOpen
          >
            <AdminCategoryImageField
              label="Image"
              hint="Shown in the categories overview and the mobile app. JPEG, PNG or WebP, up to 2 MB."
              value={values.image}
              onChange={(v) => set('image', v)}
              imageSheet={imageSheet}
              disabled={saving}
            />
            {field('imageAlt', 'Image alt text')}
            {field('overviewTitle', 'Overview title')}
            {field('overviewText', 'Overview text', {
              multiline: true,
              hint: 'Separate paragraphs with a blank line.',
            })}
            {field('sortOrder', 'Sort order', {
              placeholder: 'Empty = after ordered ones, alphabetical',
              hint: 'Lower numbers show first in menus and the overview.',
            })}
          </Section>

          {saveError ? (
            <AppText variant="bodySmall" color="error">
              {saveError}
            </AppText>
          ) : null}

          <View style={styles.actions}>
            <AppButton
              label="Cancel"
              variant="ghost"
              onPress={() => navigation.goBack()}
              disabled={saving}
            />
            <AppButton
              label={saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create'}
              onPress={() => void submit()}
              loading={saving}
              disabled={saving}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <ImageUploadSourceSheet {...imageSheet.sheetProps} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  section: {
    borderRadius: radius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  sectionBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  hint: {
    marginTop: spacing.xs,
  },
  multiline: {
    minHeight: 96,
  },
  subTitle: {
    fontWeight: '700',
  },
  faq: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceMuted,
  },
  redirects: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
  },
  redirectsTitle: {
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
});
