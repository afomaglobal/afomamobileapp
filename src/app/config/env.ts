export const env = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  socketUrl: process.env.EXPO_PUBLIC_SOCKET_URL ?? process.env.EXPO_PUBLIC_API_URL ?? '',
  storefrontUrl: process.env.EXPO_PUBLIC_STOREFRONT_URL ?? '',
  webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? '',
  googlePlacesIosKey: process.env.EXPO_PUBLIC_GOOGLE_PLACES_IOS_KEY ?? '',
  googlePlacesAndroidKey: process.env.EXPO_PUBLIC_GOOGLE_PLACES_ANDROID_KEY ?? '',
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  appleSignIn: process.env.EXPO_PUBLIC_APPLE_SIGN_IN === 'true',
  paypalClientId: process.env.EXPO_PUBLIC_PAYPAL_CLIENT_ID ?? '',
  stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
  stripeMerchantIdentifier: process.env.EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER ?? '',
};
