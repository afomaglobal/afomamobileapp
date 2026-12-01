const { withPodfile } = require('expo/config-plugins');

const DEPLOYMENT_TARGET = '15.1';
const TAG = 'afoma-ios-podfile-post-install';

/**
 * EAS/Xcode 26+ build fixes injected at the start of Podfile post_install:
 * 1) Bump all Pods deployment targets (Stripe/Sentry resource bundles).
 * 2) Patch StripeSwiftInterop.h (Expo pins stripe-react-native 0.50.3; fixed upstream in 0.61+).
 */
function withIosPodsDeploymentTarget(config) {
  return withPodfile(config, (cfg) => {
    let { contents } = cfg.modResults;
    if (contents.includes(TAG)) {
      return cfg;
    }

    const snippet = `
    # @generated begin ${TAG}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |bc|
        bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${DEPLOYMENT_TARGET}'
      end
    end
    stripe_interop = File.join(__dir__, '..', 'node_modules', '@stripe', 'stripe-react-native', 'ios', 'StripeSwiftInterop.h')
    if File.exist?(stripe_interop)
      interop = File.read(stripe_interop)
      unless interop.include?('typedef NS_ENUM(NSInteger, STPPaymentStatus)')
        interop = interop.gsub(
          'typedef NS_ENUM(NSUInteger, STPPaymentStatus);',
          'typedef NS_ENUM(NSInteger, STPPaymentStatus);'
        )
        File.write(stripe_interop, interop)
      end
    end
    # @generated end ${TAG}
`;

    if (!/post_install do \|installer\|/.test(contents)) {
      throw new Error(
        'withIosPodsDeploymentTarget: Podfile is missing a post_install hook.',
      );
    }

    contents = contents.replace(
      /post_install do \|installer\|/,
      `post_install do |installer|${snippet}`,
    );
    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = withIosPodsDeploymentTarget;