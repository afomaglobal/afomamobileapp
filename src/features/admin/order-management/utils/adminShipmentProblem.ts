/** A parcel whose courier wasn't booked (`unbookedShipments` of GET /orders/{id}, admins only). */
export interface UnbookedShipment {
  sellerId: string;
  seller?: string;
  carrier: string;
  reason?: string;
  /** The courier may have booked it without telling us. */
  maybeBooked?: boolean;
}

/** What the admin reads. The website says the same: lib/shipmentProblem.js. */
export function shipmentProblemText({ carrier, seller, reason, maybeBooked }: UnbookedShipment) {
  return {
    title: `${carrier} Couldn't Be Booked`,
    reason: reason ? `Reason: ${reason}` : 'No reason was saved.',
    advice: maybeBooked
      ? `${carrier} may have booked it without telling us. Check your ${carrier} account first, so it isn't booked and paid for twice.`
      : 'Nobody will collect this parcel yet. Fix the reason above, then create the shipment again.',
    confirm: maybeBooked
      ? `Only continue if this parcel is NOT in your ${carrier} account. Otherwise it is booked and paid for twice.`
      : `This books ${carrier} for the items from ${seller || 'this shop'} and charges your ${carrier} account.`,
    confirmLabel: maybeBooked ? 'Not There, Book It' : 'Create Shipment',
  };
}
