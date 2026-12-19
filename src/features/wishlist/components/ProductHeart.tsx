import { WishlistButton } from '../../../components/ecommerce/WishlistButton';
import { useWishlist } from '../useWishlist';

/** Heart on a product card: saves the product, or removes it. */
export function ProductHeart({ productId }: { productId: string }) {
  const { isSaved, toggle } = useWishlist();
  return <WishlistButton isActive={isSaved(productId)} onPress={() => void toggle(productId)} size="sm" />;
}
