import * as ImageManipulator from 'expo-image-manipulator';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { useImageUploadSourceSheet } from '../../../../hooks/useImageUploadSourceSheet';
import { getErrorMessage } from '../../../../services/api/errors';
import { NO_IMAGE_CROP } from '../../../../utils/imageCropPresets';
import { resolveCategoryImageUri } from '../../../categories/utils/categoryImage';
import { uploadHomeImage } from '../api/adminHomeContentApi';
import { HOME_IMAGE_MAX_MB, HOME_IMAGE_SPECS, type HomeImageKind } from '../utils/homeMediaSpecs';

export interface HomeImageFieldProps {
  kind: HomeImageKind;
  label: string;
  value: string;
  onChange: (url: string) => void;
  imageSheet: ReturnType<typeof useImageUploadSourceSheet>;
  optional?: boolean;
  invalid?: boolean;
  disabled?: boolean;
}

/**
 * One homepage image slot, like the website's: checks the photo's size, uploads it, and shows the
 * cropped result the homepage will use (the server crops from the centre to the slot's shape).
 */
export function HomeImageField({
  kind,
  label,
  value,
  onChange,
  imageSheet,
  optional = false,
  invalid = false,
  disabled = false,
}: HomeImageFieldProps) {
  const spec = HOME_IMAGE_SPECS[kind];
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = resolveCategoryImageUri(value || undefined);

  const pick = async () => {
    setError(null);
    const { asset, error: pickError } = await imageSheet.pickImage({
      title: label,
      subtitle: `At least ${spec.minWidth} × ${spec.minHeight} px. It's cropped from the centre to ${spec.ratio}.`,
      crop: NO_IMAGE_CROP,
    });
    if (pickError) {
      setError(pickError);
      return;
    }
    if (!asset) return;

    if (asset.width && asset.height && (asset.width < spec.minWidth || asset.height < spec.minHeight)) {
      setError(
        `This image is ${asset.width} × ${asset.height} px. Use at least ${spec.minWidth} × ${spec.minHeight} px (best ${spec.width} × ${spec.height} px).`,
      );
      return;
    }

    setUploading(true);
    try {
      // Shrink big photos (to stay under 5 MB) only as far as they still cover the whole slot.
      const scale =
        asset.width && asset.height
          ? Math.max(spec.width / asset.width, spec.height / asset.height)
          : 1;
      const resize = scale < 1 ? [{ resize: { width: Math.ceil(asset.width * scale) } }] : [];
      const prepared = await ImageManipulator.manipulateAsync(asset.uri, resize, {
        compress: 0.9,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      const url = await uploadHomeImage(kind, prepared.uri, `home-${kind}-${Date.now()}.jpg`, 'image/jpeg');
      onChange(url);
    } catch (err) {
      setError(getErrorMessage(err, 'Upload failed. Please try again.'));
    } finally {
      setUploading(false);
    }
  };

  const rules = `${spec.width} × ${spec.height} px (${spec.ratio}) · min ${spec.minWidth} × ${spec.minHeight} · JPG, PNG or WebP · up to ${HOME_IMAGE_MAX_MB} MB`;

  return (
    <View style={styles.wrap}>
      <AppText variant="label">
        {label}
        {optional ? <AppText variant="bodySmall" color="textMuted"> (optional)</AppText> : null}
      </AppText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `Replace ${label}` : `Upload ${label}`}
        disabled={disabled || uploading}
        onPress={() => void pick()}
        style={[
          styles.frame,
          { aspectRatio: spec.width / spec.height },
          !value && styles.frameEmpty,
          invalid && !value && styles.frameInvalid,
        ]}
      >
        {preview ? (
          <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={styles.emptyInner}>
            <Ionicons name="cloud-upload-outline" size={24} color={colors.primary} />
            <AppText variant="label">Upload image</AppText>
          </View>
        )}
        {uploading ? (
          <View style={styles.uploading}>
            <AppText variant="label" color="textInverse">
              Uploading…
            </AppText>
          </View>
        ) : null}
      </Pressable>

      {value ? (
        <View style={styles.actions}>
          <AppButton
            label="Replace"
            variant="outline"
            onPress={() => void pick()}
            disabled={disabled || uploading}
          />
          {optional ? (
            <AppButton
              label="Remove"
              variant="ghost"
              onPress={() => onChange('')}
              disabled={disabled || uploading}
            />
          ) : null}
        </View>
      ) : null}

      <AppText variant="caption" color={error ? 'error' : 'textMuted'}>
        {error ?? rules}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  frame: {
    width: '100%',
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.surfaceGrey,
    borderWidth: 1,
    borderColor: colors.border,
  },
  frameEmpty: {
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceMuted,
  },
  frameInvalid: {
    borderColor: colors.error,
    backgroundColor: colors.errorBg,
  },
  emptyInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  uploading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
