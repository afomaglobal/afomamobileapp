/**
 * For tests only: import this first to load code that uses React Native or Expo. Those packages can't
 * run in Node, so each is replaced by an empty stand-in; anything a test really needs, it sets up itself.
 */
import Module from 'node:module';

type Load = (name: string, ...rest: unknown[]) => unknown;
const loader = Module as unknown as { _load: Load };
const load = loader._load;

const standIn: unknown = new Proxy(function standIn() {}, {
  get: (_, key) => {
    if (key === 'OS') return 'ios';
    if (key === '__esModule') return true;
    if (key === 'then' || typeof key === 'symbol') return undefined;
    return standIn;
  },
  apply: () => standIn,
  construct: () => standIn as object,
});

loader._load = (name, ...rest) =>
  /^(react-native|expo|@react-native|@expo|@sentry\/react-native)([-/]|$)/.test(name) ? standIn : load(name, ...rest);
