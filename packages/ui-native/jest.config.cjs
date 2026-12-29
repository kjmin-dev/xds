// The components are drawn as an app has them: compiled by React Compiler, which Metro asks Expo's
// Babel preset for where `experiments.reactCompiler` is on (apps/mobile/app.json), and which the
// published package has been through. The compiler keeps what a component made as long as it sees
// nothing it is made from change, so a component can be right as it is written and stale in the app.

/** The transforms of a platform's preset, whose Babel is told what Metro tells it. */
function compiled(platform) {
  const { transform } = require(`jest-expo/${platform}/jest-preset`);
  return Object.fromEntries(
    Object.entries(transform).map(([files, transformer]) => {
      const [path, options] = [transformer].flat();
      if (!options?.caller) return [files, transformer];
      const caller = { ...options.caller, supportsReactCompiler: true };
      return [files, [path, { ...options, caller }]];
    }),
  );
}

module.exports = {
  projects: ["ios", "android"].map((platform) => ({
    preset: `jest-expo/${platform}`,
    transform: compiled(platform),
    setupFiles: ["react-native-gesture-handler/jestSetup", "<rootDir>/test/setup.ts"],
    testMatch: ["<rootDir>/test/**/*.test.tsx"],
    fakeTimers: { enableGlobally: true },
  })),
};
