import { registerHooks } from 'node:module';

// Packages import each other by name, which plain Node can't resolve here.
registerHooks({
  resolve(specifier, context, next) {
    const [, name] = /^@kyberstation\/([\w-]+)$/.exec(specifier) ?? [];
    return next(name ? new URL(`../../packages/${name}/dist/index.js`, import.meta.url).href : specifier, context);
  },
});
