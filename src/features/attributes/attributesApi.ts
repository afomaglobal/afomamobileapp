import { apiDelete, apiGet, apiPost, apiPut } from '../../services/api/request';

interface AttributeDocument {
  _id?: string;
  attributes?: Array<string | null>;
}

export interface AttributesApi {
  /** The saved names, blanks included: renaming goes by their place. */
  load: () => Promise<Array<string | null>>;
  add: (name: string) => Promise<void>;
  rename: (index: number, name: string) => Promise<void>;
  remove: (name: string) => Promise<void>;
}

const ADD_FAILED = 'Could not add the attribute.';
const RENAME_FAILED = 'Could not rename the attribute.';
const DELETE_FAILED = 'Could not delete the attribute.';

/** Both lists are kept in one document, which does not exist until the first name is added. */
async function firstDocument(path: string): Promise<AttributeDocument | undefined> {
  const response = await apiGet<AttributeDocument[]>(path, undefined, 'Could not load the attributes.');
  return Array.isArray(response) ? response[0] : undefined;
}

/** AFOMA's own attributes, offered to every seller. */
export function globalAttributesApi(): AttributesApi {
  const documentId = async () => (await firstDocument('/global-attribute'))?._id;
  return {
    load: async () => (await firstDocument('/global-attribute'))?.attributes ?? [],
    add: async (name) => {
      const id = await documentId();
      if (id) await apiPut(`/global-attribute/add/${id}`, { attributes: name }, undefined, ADD_FAILED);
      else await apiPost('/global-attribute/create', { attributes: [name] }, undefined, ADD_FAILED);
    },
    rename: async (index, name) => {
      await apiPut(
        `/global-attribute/${await documentId()}`,
        { updatedAttributeValue: name, indexToUpdate: index },
        undefined,
        RENAME_FAILED,
      );
    },
    remove: async (name) => {
      await apiDelete(`/global-attribute/one/${await documentId()}`, { data: { attributes: name } }, DELETE_FAILED);
    },
  };
}

/** A seller's own attributes. */
export function sellerAttributesApi(sellerId: string): AttributesApi {
  const id = encodeURIComponent(sellerId);
  return {
    load: async () => (await firstDocument(`/attributes/single/${id}`))?.attributes ?? [],
    add: async (name) => {
      if (await firstDocument(`/attributes/single/${id}`)) {
        await apiPut(`/attributes/update/${id}`, { attributes: name }, undefined, ADD_FAILED);
      } else {
        await apiPost('/attributes', { sellerID: sellerId, newAttribute: name }, undefined, ADD_FAILED);
      }
    },
    rename: async (index, name) => {
      await apiPut(
        `/attributes/updateAttributes/${id}`,
        { updatedAttributeValue: name, indexToUpdate: index },
        undefined,
        RENAME_FAILED,
      );
    },
    remove: async (name) => {
      await apiDelete(`/attributes/delete/${id}`, { data: { attributes: name } }, DELETE_FAILED);
    },
  };
}
