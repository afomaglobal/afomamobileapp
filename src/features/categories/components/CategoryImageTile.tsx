import {

  Image,

  Pressable,

  StyleSheet,

  View,

  type StyleProp,

  type ViewStyle,

} from 'react-native';



import { AppText } from '../../../components/ui/AppText';

import { colors, radius, shadows, spacing } from '../../../design-system';

import { useCategoryImage } from '../utils/categoryImage';



export type CategoryImageTileVariant = 'category' | 'viewAll';



export interface CategoryImageTileProps {

  label: string;

  /** Category `image` from the API (absolute URL or storefront-relative path). */

  image?: string;

  width: number;

  variant?: CategoryImageTileVariant;

  onPress: () => void;

  style?: StyleProp<ViewStyle>;

}



export function CategoryImageTile({

  label,

  image,

  width,

  variant = 'category',

  onPress,

  style,

}: CategoryImageTileProps) {

  const { source, isPlaceholder, onError } = useCategoryImage(variant === 'viewAll' ? undefined : image);



  const imageSize = width;



  return (

    <Pressable

      accessibilityRole="button"

      accessibilityLabel={variant === 'viewAll' ? `View all ${label}` : `Browse ${label}`}

      onPress={onPress}

      style={({ pressed }) => [

        styles.container,

        { width },

        pressed && styles.pressed,

        style,

      ]}

    >

      <View

        style={[

          styles.imageWrap,

          { width: imageSize, height: imageSize },

          variant === 'viewAll' && styles.viewAllImageWrap,

        ]}

      >

        {variant === 'viewAll' ? (

          <AppText variant="label" color="primary" style={styles.viewAllText}>

            View all →

          </AppText>

        ) : (

          <Image

            source={source}

            style={[styles.image, isPlaceholder && styles.placeholderImage]}

            resizeMode={isPlaceholder ? 'contain' : 'cover'}

            onError={onError}

          />

        )}

      </View>

      <AppText variant="label" style={styles.label}>

        {label}

      </AppText>

    </Pressable>

  );

}



const styles = StyleSheet.create({

  container: {

    alignItems: 'center',

    gap: spacing.sm,

  },

  pressed: {

    opacity: 0.92,

    transform: [{ scale: 0.985 }],

  },

  imageWrap: {

    borderRadius: radius.large,

    overflow: 'hidden',

    alignItems: 'center',

    justifyContent: 'center',

    backgroundColor: colors.surfaceSecondary,

    borderWidth: 1,

    borderColor: colors.border,

    ...shadows.card,

  },

  viewAllImageWrap: {

    alignItems: 'center',

    justifyContent: 'center',

    backgroundColor: colors.primarySoft,

    borderColor: colors.primary,

  },

  image: {

    width: '100%',

    height: '100%',

  },

  placeholderImage: {

    width: '70%',

    height: '70%',

  },

  viewAllText: {

    textAlign: 'center',

    fontWeight: '700',

  },

  label: {

    textAlign: 'center',

  },

});

