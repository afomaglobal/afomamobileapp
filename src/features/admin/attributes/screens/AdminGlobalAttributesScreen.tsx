import { useMemo } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { AttributeListView } from '../../../attributes/AttributeListView';
import { globalAttributesApi } from '../../../attributes/attributesApi';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminGlobalAttributes'>;

const RETURN_TO = authReturnTo.adminGlobalAttributes();

/** AFOMA's own attributes (Size, Colour…), offered to every seller for product variations. */
export function AdminGlobalAttributesScreen({ navigation }: Props) {
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const api = useMemo(() => (isAuthorized ? globalAttributesApi() : null), [isAuthorized]);

  return (
    <AttributeListView
      navigation={navigation}
      api={api}
      description="Options every seller can use for product variations, like Size or Colour. Sellers can also add their own."
      hint="Every seller sees this when adding product variations. Shoppers see the name as written."
      examples="Size, Colour, Material"
    />
  );
}
