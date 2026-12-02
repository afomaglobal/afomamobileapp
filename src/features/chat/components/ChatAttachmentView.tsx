import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { ChatAttachment } from '../types/chat';

/** WhatsApp-style photo bubble: fixed width, real shape, very tall/wide photos are cropped. */
const IMAGE_MAX_WIDTH = 260;
const IMAGE_WIDTH_SHARE = 0.68;
/** Tallest shape shown (3:4); taller photos are centre-cropped like WhatsApp. */
const MIN_IMAGE_RATIO = 0.75;
/** Widest shape shown (~16:9). */
const MAX_IMAGE_RATIO = 1.78;
/** Gap between the photo and the bubble edge. */
export const IMAGE_BUBBLE_PADDING = 3;

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageAttachment(attachment: ChatAttachment): boolean {
  return Boolean(attachment.fileType?.startsWith('image/'));
}

export interface ChatAttachmentViewProps {
  attachment: ChatAttachment;
  isOwn: boolean;
  uploading?: boolean;
  /** Known size of a local photo, for the right aspect ratio before upload finishes. */
  localSize?: { width?: number; height?: number };
  onOpen?: (attachment: ChatAttachment) => void;
  onLongPress?: () => void;
  /** Drawn over the photo's bottom-right corner (time and ticks, when there is no caption). */
  overlay?: ReactNode;
}

export function ChatAttachmentView({
  attachment,
  isOwn,
  uploading = false,
  localSize,
  onOpen,
  onLongPress,
  overlay,
}: ChatAttachmentViewProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // Real shape of the photo: known up front for one picked on this phone, otherwise read when
  // it loads. (Before, every received photo was squeezed into 4:3.)
  const [naturalRatio, setNaturalRatio] = useState<number | null>(
    localSize?.width && localSize?.height ? localSize.width / localSize.height : null,
  );
  const { width: screenWidth } = useWindowDimensions();
  const isImage = isImageAttachment(attachment);
  const isVideo = attachment.fileType?.startsWith('video/');

  if (isImage && !failed) {
    const width = Math.min(IMAGE_MAX_WIDTH, Math.round(screenWidth * IMAGE_WIDTH_SHARE));
    const ratio = Math.min(Math.max(naturalRatio ?? 1, MIN_IMAGE_RATIO), MAX_IMAGE_RATIO);
    const height = Math.round(width / ratio);

    return (
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Photo ${attachment.fileName ?? ''}`.trim()}
        accessibilityHint="Opens the photo full screen"
        disabled={uploading}
        onPress={() => onOpen?.(attachment)}
        onLongPress={onLongPress}
        delayLongPress={300}
        style={({ pressed }) => [styles.imageFrame, { width, height }, pressed && styles.pressed]}
      >
        <Image
          source={{ uri: attachment.url }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onLoad={(event) => {
            const source = event.nativeEvent?.source;
            if (source?.width && source?.height) {
              setNaturalRatio(source.width / source.height);
            }
            setLoaded(true);
          }}
          onError={() => setFailed(true)}
        />
        {!loaded && !uploading ? (
          <View style={styles.imageLoading}>
            <ActivityIndicator color={colors.textMuted} />
          </View>
        ) : null}
        {uploading ? (
          <View style={styles.imageOverlay}>
            <ActivityIndicator color={colors.textInverse} />
          </View>
        ) : null}
        {overlay ? <View style={styles.imageMeta}>{overlay}</View> : null}
      </Pressable>
    );
  }

  const size = formatSize(attachment.size);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${attachment.fileName || 'file'}`}
      disabled={uploading}
      onPress={() => onOpen?.(attachment)}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.file,
        isOwn ? styles.fileOwn : styles.fileOther,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.fileIcon}>
        {uploading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons
            name={isVideo ? 'play-circle-outline' : 'document-text-outline'}
            size={24}
            color={colors.primary}
          />
        )}
      </View>
      <View style={styles.fileText}>
        <AppText
          variant="bodySmall"
          numberOfLines={2}
          style={[styles.fileName, isOwn ? styles.textOwn : styles.textOther]}
        >
          {attachment.fileName || (isVideo ? 'Video' : 'File')}
        </AppText>
        <AppText variant="caption" style={isOwn ? styles.metaOwn : styles.metaOther}>
          {uploading ? 'Uploading…' : [isVideo ? 'Video' : 'Tap to open', size].filter(Boolean).join(' · ')}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  imageFrame: {
    overflow: 'hidden',
    borderRadius: radius.large - IMAGE_BUBBLE_PADDING,
    backgroundColor: colors.surfaceMuted,
  },
  imageLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageMeta: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.medium,
    minWidth: 200,
    maxWidth: 240,
  },
  fileOwn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  fileOther: {
    backgroundColor: colors.surface,
  },
  fileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  fileName: {
    fontWeight: '600',
  },
  textOwn: {
    color: colors.background,
  },
  textOther: {
    color: colors.textPrimary,
  },
  metaOwn: {
    color: 'rgba(255,255,255,0.78)',
  },
  metaOther: {
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.8,
  },
});
