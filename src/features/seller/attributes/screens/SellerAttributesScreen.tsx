import { useMemo } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { AttributeListView } from '../../../attributes/AttributeListView';
import { globalAttributesApi, sellerAttributesApi } from '../../../attributes/attributesApi';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireSeller } from '../../hooks/useRequireSeller';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerAttributes'>;

const RETURN_TO = authReturnTo.sellerAttributes();
const loadGlobal = globalAttributesApi().load;

/** The seller's own attributes for product variations, on top of AFOMA's. */
export function SellerAttributesScreen({ navigation }: Props) {
  const { isAuthorized, sellerId } = useRequireSeller(RETURN_TO);
  const api = useMemo(
    () => (isAuthorized && sellerId ? sellerAttributesApi(sellerId) : null),
    [isAuthorized, sellerId],
  );

  return (
    <AttributeListView
      navigation={navigation}
      api={api}
      description="Your own attributes for product variations, on top of the ones AFOMA provides."
      hint="Only you see this when adding product variations. Shoppers see the name as written."
      examples="Scent, Finish, Pattern"
      loadReserved={loadGlobal}
    />
  );
}
