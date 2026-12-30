/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Example orders and commission records, shaped as the backend saves them. The website has the same
 * cases (web: tests/fixtures/adminMoney.js): web and app must show the same money.
 */

/** Seller typed ₦35,000. The CAD price saved on the product is a cent behind what checkout charged. */
export const product = (over: any = {}): any => ({
  _id: "p1",
  productName: "Hoodie",
  productType: "Standard",
  currency: "ngn",
  currencyPrice: 35000,
  currencyRate: 0.001,
  price: "31.27",
  finalPrice: "31.27",
  seller: { _id: "s-ng", country: "Nigeria" },
  ...over,
});

/** A checkout line. `unit` is what the buyer paid per item, in the order currency. */
export const line = ({ unit, qty = 1, lineAmount = unit * qty, discount = 0, rate, product: p, ...over }: any): any => {
  const { pricing, ...rest } = over;
  return {
    orderQuantiy: qty,
    basePrice: 31.27,
    totalAmount: Math.round(((lineAmount - discount) / rate) * 100) / 100,
    productData: product(p),
    pricing: { unitAmount: unit, lineAmount, discountAmount: discount, netAmount: lineAmount - discount, ...pricing },
    ...rest,
  };
};

/** Server-priced order (pricingVersion 2). */
export const order = (currency: string, rate: number, lines: any[], { shipping = 0, surcharge = 0, serviceFee = 0 }: any = {}): any => {
  const cart = lines.map((l) => line({ rate, ...l }));
  const items = cart.reduce((s: number, l: any) => s + l.pricing.lineAmount, 0);
  const discount = cart.reduce((s: number, l: any) => s + l.pricing.discountAmount, 0);
  return {
    pricingVersion: 2,
    currency,
    orderCurrency: currency,
    conversionRate: rate,
    rateCadToOrder: rate,
    totals: { items, discount, shipping, surcharge, serviceFee, total: items - discount + shipping + surcharge + serviceFee },
    cart,
  };
};

/** Order from before server pricing: CAD amounts and a rate. */
export const olderOrder = (cart: any[], over: any = {}): any => ({ currency: "NGN", conversionRate: 1000, serviceFees: 0, cart, ...over });

const ghana = { currency: "ghs", currencyPrice: 250, seller: { _id: "s-gh", country: "Ghana" } };
const canada = { currency: "cad", currencyPrice: undefined, price: "20", finalPrice: "20", seller: { _id: "s-ca", country: "Canada" } };
const service = { productType: "Service", currencyPrice: 10000, price: "10", finalPrice: "10" };
const sizes = {
  productType: "Customizable",
  currencyPrice: 1,
  price: undefined,
  finalPrice: undefined,
  variations: [
    { Size: "Small", price: "35", currencyPrice: "35000" },
    { Size: "Large", price: "30", currencyPrice: "30000" },
  ],
};

const titled = (seller: any, storeTitle: string) => ({ ...seller, storeTitle });
const afro = { seller: titled(product().seller, "Afrocentric Nigerian Ltd") };
const bandit = { ...canada, price: "80", finalPrice: "80", seller: titled(canada.seller, "Bandit Accessories") };

const sent = (order: any, ...parcels: [string, number][]) => ({
  ...order,
  shopShipping: parcels.map(([sellerId, amount]) => ({ sellerId, amount, carrier: "Fez Delivery", currency: order.currency })),
});

/** Orders from several shops and how the payment is split: [name, items, shipping, total, seller's price], and the fee. */
export const splitCases = [
  {
    name: "buyer paid in naira, one shop lists in naira and one in CAD (the reported order)",
    order: sent(
      order("NGN", 965.15, [{ unit: 50000, product: afro }, { unit: 77212, product: bandit }], { shipping: 24676, serviceFee: 4557 }),
      ["s-ng", 1763],
      ["s-ca", 22913],
    ),
    shops: [["Afrocentric Nigerian Ltd", 50000, 1763, 51763, ""], ["Bandit Accessories", 77212, 22913, 100125, ""]],
    fee: 4557,
  },
  {
    name: "buyer paid in USD: each shop's own price is with that shop, one ships for free and one sends nothing",
    order: sent(
      order("USD", 0.7, [{ unit: 24.5, qty: 2, product: afro }, { unit: 17.5, product: ghana }, { unit: 56, product: bandit }], { shipping: 5 }),
      ["s-ng", 5],
      ["s-gh", 0],
    ),
    shops: [["Afrocentric Nigerian Ltd", 49, 5, 54, "NGN 70,000"], ["Shop", 17.5, 0, 17.5, "GHS 250"], ["Bandit Accessories", 56, null, 56, ""]],
    fee: 0,
  },
  {
    name: "buyer paid in CAD",
    order: order("CAD", 1, [{ unit: 35, product: afro }, { unit: 80, product: bandit }]),
    shops: [["Afrocentric Nigerian Ltd", 35, null, 35, "NGN 35,000"], ["Bandit Accessories", 80, null, 80, ""]],
    fee: 0,
  },
  {
    name: "a coupon on one shop's item, two products from the other",
    order: order("NGN", 1000, [{ unit: 35000, discount: 5000, product: afro }, { unit: 80000, product: bandit }, { unit: 20000, qty: 3, product: bandit }]),
    shops: [["Afrocentric Nigerian Ltd", 30000, null, 30000, ""], ["Bandit Accessories", 140000, null, 140000, ""]],
    fee: 0,
  },
  {
    name: "older order",
    order: olderOrder([
      { orderQuantiy: 1, basePrice: 35, totalAmount: 35, productData: product(afro) },
      { orderQuantiy: 2, basePrice: 80, totalAmount: 160, productData: product(bandit) },
    ]),
    shops: [["Afrocentric Nigerian Ltd", 35000, null, 35000, ""], ["Bandit Accessories", 160000, null, 160000, ""]],
    fee: 0,
  },
  { name: "one shop", order: order("NGN", 1000, [{ unit: 35000 }, { unit: 20000 }]), shops: null },
  {
    name: "shipping that no shop accounts for: no split that doesn't add up",
    order: order("NGN", 1000, [{ unit: 35000, product: afro }, { unit: 80000, product: bandit }], { shipping: 5000 }),
    shops: null,
  },
];

/** lines: CAD [price, total]; seller: each line's total; sellerItems: text in the summary. */
export const orderCases = [
  {
    name: "two products, where the saved CAD price is a cent lower (the reported bug)",
    order: order("NGN", 1118.75, [{ unit: 35000 }, { unit: 35000 }]),
    lines: [[31.28, 31.28], [31.28, 31.28]],
    items: 62.56,
    sellerItems: "NGN 70,000",
  },
  {
    name: "quantity 2 counts both",
    order: order("NGN", 1118.75, [{ unit: 35000, qty: 2 }]),
    lines: [[31.28, 62.56]],
    items: 62.56,
    sellerItems: "NGN 70,000",
  },
  {
    name: "quantity 3: the total is the price shown x 3",
    order: order("NGN", 1118.9, [{ unit: 10000, qty: 3, product: { currencyPrice: 10000 } }]),
    lines: [[8.94, 26.82]],
    items: 26.82,
    sellerItems: "NGN 30,000",
  },
  {
    name: "fixed coupon",
    order: order("NGN", 1000, [{ unit: 35000, discount: 7000 }]),
    lines: [[35, 28]],
    items: 28,
    sellerItems: "NGN 28,000",
  },
  {
    name: "shipping, international surcharge and service fee",
    order: order("NGN", 1000, [{ unit: 35000 }], { shipping: 5000, surcharge: 2000, serviceFee: 1560 }),
    lines: [[35, 35]],
    items: 35,
    shipping: 7,
    fees: 1.56,
    sellerItems: "NGN 35,000",
  },
  {
    name: "buyer paid in CAD",
    order: order("CAD", 1, [{ unit: 31.28, qty: 2 }], { shipping: 12.5, serviceFee: 2.55 }),
    lines: [[31.28, 62.56]],
    items: 62.56,
    shipping: 12.5,
    fees: 2.55,
    sellerItems: "NGN 70,000",
  },
  {
    name: "buyer paid in CAD: an average price never changes the amount charged",
    order: order("CAD", 1, [{ unit: 33.34, qty: 3, lineAmount: 100.01, product: canada }]),
    lines: [[33.34, 100.01]],
    items: 100.01,
    sellerItems: "",
  },
  {
    name: "buyer paid in USD with a 10% coupon",
    order: order("USD", 0.7, [{ unit: 24.5, discount: 2.45 }, { unit: 24.5, discount: 2.45 }]),
    lines: [[35, 31.5], [35, 31.5]],
    items: 63,
    sellerItems: "NGN 63,000",
  },
  {
    name: "sellers from three countries",
    order: order("USD", 0.7, [{ unit: 24.5 }, { unit: 17.5, product: ghana }, { unit: 14, product: canada }]),
    lines: [[35, 35], [25, 25], [20, 20]],
    items: 80,
    sellerItems: "", // one lists in CAD: the other two alone would look like the whole order
  },
  {
    name: "product with options uses the chosen option's price",
    order: order("USD", 0.7, [
      { unit: 21, qty: 2, product: sizes, selectedVariations: [{ attributeName: "Size", attributeValue: "Large" }] },
    ]),
    lines: [[30, 60]],
    items: 60,
    sellerItems: "NGN 60,000",
  },
  {
    name: "20% product discount",
    order: order("USD", 0.7, [{ unit: 19.6, qty: 2, product: { discountCode: "20" } }]),
    lines: [[28, 56]],
    items: 56,
    sellerItems: "NGN 56,000",
  },
  {
    name: "two-hour service with an add-on",
    order: order("USD", 0.7, [
      { unit: 17.5, product: service, pricing: { hours: 2, addOns: { items: [{ sellerAmount: 5000 }] } } },
    ]),
    lines: [[25, 25]],
    items: 25,
    sellerItems: "NGN 25,000",
  },
  {
    name: "service with 2 early bird seats (20% off) and 1 full price",
    order: order("USD", 0.7, [
      { unit: 6.07, qty: 3, lineAmount: 18.2, product: service, pricing: { earlyBird: { seats: 2, factor: 0.8 } } },
    ]),
    lines: [[8.67, 26.01]],
    items: 26.01,
    sellerItems: "NGN 26,000",
  },
  {
    name: "older order, quantity 2, with shipping",
    order: olderOrder([{ orderQuantiy: 2, basePrice: 35, totalAmount: 70, shippingRate: 5000, productData: product() }], {
      serviceFees: 2.55,
      subTotal: 70,
      order_price: 77.55,
    }),
    lines: [[35, 70]],
    items: 70,
    shipping: 5,
    fees: 2.55,
    sellerItems: "NGN 70,000",
  },
  {
    name: "older order with the surcharge in the price",
    order: olderOrder([
      { orderQuantiy: 1, basePrice: 35, totalAmount: 35, shippingOptions: [{ deductedAmount: 3 }], productData: product() },
    ]),
    lines: [[38, 38]],
    items: 38,
    sellerItems: "NGN 35,000",
  },
  { name: "order without products", order: order("NGN", 1000, []), lines: [], items: 0, sellerItems: "" },
];

/** ₦35,000 sold at 10% commission, CAD 1 = ₦1,000. */
export const commission = (over: any = {}): any => ({
  payoutAmount: 31.5,
  payoutAmountLocal: 31500,
  payoutCurrency: "NGN",
  commissionAmount: 3.5,
  orderCurrency: "NGN",
  payoutAmountOrder: 31500,
  commissionAmountOrder: 3500,
  deliveryFeeOrder: 0,
  orderId: { _id: "o1", rateCadToOrder: 1000 },
  ...over,
});
const usd = { orderCurrency: "USD", payoutAmountOrder: 22.05, commissionAmountOrder: 2.45, orderId: { _id: "o1", rateCadToOrder: 0.7 } };
const older = { orderCurrency: undefined, payoutAmountOrder: undefined, commissionAmountOrder: undefined, orderId: { _id: "o1" } };

/** `sale` is only shown on the website. */
export const commissionCases = [
  { name: "buyer paid in naira", records: [commission()], expected: { currency: "NGN", payout: 31500, commission: 3500, sale: 35000 } },
  {
    name: "two items from one seller are added up",
    records: [commission(), commission()],
    expected: { currency: "NGN", payout: 63000, commission: 7000, sale: 70000 },
  },
  { name: "buyer paid in USD", records: [commission(usd)], expected: { currency: "NGN", payout: 31500, commission: 3500, sale: 35000 } },
  {
    name: "the seller paid an affiliate CAD 1",
    records: [commission({ payoutAmount: 30.5, payoutAmountLocal: 30500, payoutAmountOrder: 30500, affiliateFee: 1, affiliateFeeOrder: 1000, affiliateFeeLocal: 1000 })],
    expected: { currency: "NGN", payout: 30500, commission: 3500, sale: 35000 },
  },
  {
    name: "commission left after affiliate or referral pay of CAD 1",
    records: [commission({ commissionAmount: 2.5 })],
    expected: { currency: "NGN", payout: 31500, commission: 2500, sale: 35000 },
  },
  {
    name: "partner pay took the whole commission",
    records: [commission({ commissionAmount: 0 })],
    expected: { currency: "NGN", payout: 31500, commission: 0, sale: 35000 },
  },
  {
    name: "the seller's delivery fee is in the payout, not the sale",
    records: [commission({ payoutAmount: 33.5, payoutAmountLocal: 33500, payoutAmountOrder: 33500, deliveryFeeOrder: 2000 })],
    expected: { currency: "NGN", payout: 33500, commission: 3500, sale: 35000 },
  },
  {
    name: "pay at venue: nothing to pay out, commission still owed",
    records: [commission({ payAtVenue: true, payoutAmount: 0, payoutAmountLocal: 0, payoutAmountOrder: 0 })],
    expected: { currency: "NGN", payout: 0, commission: 3500, sale: null },
  },
  {
    name: "pay at venue in another currency: no naira commission is guessed",
    records: [commission({ ...usd, payAtVenue: true, payoutAmount: 0, payoutAmountLocal: 0, payoutAmountOrder: 0 })],
    expected: { currency: "NGN", payout: 0, commission: null, sale: null },
  },
  { name: "older record", records: [commission(older)], expected: { currency: "NGN", payout: 31500, commission: 3500, sale: null } },
  { name: "no naira amount saved", records: [commission({ payoutAmountLocal: undefined })], expected: null },
  { name: "one of two records has no naira amount", records: [commission(), commission({ payoutAmountLocal: undefined })], expected: null },
  { name: "seller paid in CAD", records: [commission({ payoutAmountLocal: 31.5, payoutCurrency: "CAD" })], expected: null },
  { name: "no records", records: [], expected: null },
];
