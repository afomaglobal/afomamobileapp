import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { useImageUploadSourceSheet } from '../../../../hooks/useImageUploadSourceSheet';
import { getErrorMessage } from '../../../../services/api/errors';
import { NO_IMAGE_CROP } from '../../../../utils/imageCropPresets';
import { resolveCategoryImageUri } from '../../../categories/utils/categoryImage';
import { uploadProductImage } from '../../../seller/products/api/sellerProductsApi';
import { prepareListingImageForUpload } from '../../../seller/products/utils/productImageUpload';

export interface AdminCategoryImageFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  imageSheet: ReturnType<typeof useImageUploadSourceSheet>;
  disabled?: boolean;
}

/**
 * Image URL field with an Upload button: the picked photo goes to POST /products/upload-image
 * (same as the web admin) and the returned URL fills the field.
 */
export function AdminCategoryImageField({
  label,
  hint,
  value,
  onChange,
  imageSheet,
  disabled,
}: AdminCategoryImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = resolveCategoryImageUri(value.trim() || undefined);

  const upload = async () => {
    setError(null);
    const { asset, error: pickError } = await imageSheet.pickImage({
      title: label,
      subtitle: 'JPEG, PNG or WebP, up to 2 MB.',
      crop: NO_IMAGE_CROP,
    });
    if (pickError) {
      setError(pickError);
      return;
    }
    if (!asset) {
      return;
    }
    setUploading(true);
    try {
      const prepared = await prepareListingImageForUpload(asset.uri);
      const { imageUrl } = await uploadProductImage(
        prepared.uri,
        prepared.fileName,
        prepared.mimeType,
      );
      if (!imageUrl) {
        throw new Error('The server did not return an image URL.');
      }
      onChange(imageUrl);
    } catch (err) {
      setError(getErrorMessage(err, 'Image upload failed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <AppInput
        label={label}
        tone="surface"
        value={value}
        onChangeText={onChange}
        placeholder="Upload, or paste https://… or /assets/…"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled && !uploading}
        error={error ?? undefined}
      />
      <View style={styles.row}>
        {preview ? (
          <Image source={{ uri: preview }} style={styles.preview} resizeMode="cover" />
        ) : null}
        <View style={styles.actions}>
          <AppButton
            label={uploading ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
            variant="outline"
            onPress={() => void upload()}
            loading={uploading}
            disabled={disabled || uploading}
          />
          {value && !uploading ? (
            <AppButton label="Remove" variant="ghost" onPress={() => onChange('')} disabled={disabled} />
          ) : null}
        </View>
      </View>
      <AppText variant="bodySmall" color="textSecondary">
        {hint}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  preview: {
    width: 64,
    height: 64,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceGrey,
  },
  actions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
